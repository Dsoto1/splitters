import type { LookHitbox } from '../sim/hitbox.ts';
import { HIGH_GROUND } from './height.ts';
import { botBand, fireReach, ttkEdge } from './weaponBands.ts';
import { angleDelta, clamp, createRng, distance, horizontalDistance, lookAngles, pathLength, type Vec3, hypot } from '../math.ts';
import { bodyCrosses, crossable } from '../nav/crossable.ts';
import type { Disc } from '../nav/clearWay.ts';
import { TALL_SIZE, type NavWorld } from '../nav/index.ts';
import type { Corridor } from '../nav/corridors.ts';
import { parkourAlong, parkourInput, stillOver, type ParkourKind, type ParkourLink } from '../nav/parkour.ts';
import { LIFT_FLAG, PLAYER, SPRINT, STANCES, TICK_DT, TICK_RATE, stanceFor, type Locomotion, type Stance } from '../sim/constants.ts';
import { PICKUP_RADIUS, type ItemDefinition, type ItemEffect } from '../sim/items.ts';
import { MATCH_PLAY } from '../content/matchPlay.generated.ts';
import { BUTTON_ALT, BUTTON_CROUCH, BUTTON_FIRE, BUTTON_MELEE, BUTTON_JUMP, BUTTON_PRONE, BUTTON_RELOAD, BUTTON_SPRINT, BUTTON_THROW, BUTTON_USE, BUTTON_USE_HOLD, BUTTON_ZOOM, BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT, PAD_RADIUS, ladderAt, type PlayerInput } from '../sim/movement.ts';
import { MANTLE, SLIDE, eyePoint, eyeScaleOf } from '../sim/moves.ts';
import type { Ladder } from '../sim/movement.ts';
import { AMMO_BOX_REACH } from '../sim/resupply.ts';
import { botFireMode } from './fireModePick.ts';
import { THROWABLE_DEFS, getWeapon, inHand, smokeBlocks, weaponCode, type AltFire, type ProjectileSpec, type SmokeCloud, type ThrowableKind, type WeaponDefinition } from '../sim/weapons.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import { DOOR_USE_REACH, segmentHitsAabb, type Aabb, type GiveWayFloor, type OBox } from '../sim/scenarioDefs.ts';
import { shoveOutcome } from './shove.ts';
import { EmpUse, quitsDeadGun, vehicleAhead } from './empUse.ts';
import { AimModel, SHOVE_REACH, type AimContext, type AimSolution, type AimTarget } from './aim.ts';
import { assessSpot, findCover, stillCovered, type CoverSpot } from './cover.ts';
import type { SightCache } from './sight.ts';
import type { ViewGrid } from './grid.ts';
import { MapMemory, laneWaypoint, pickExploreGoal } from './explore.ts';
import { EnemyMemory, type EnemySpot } from './memory.ts';
import { chokesNear } from './hints.ts';
import { HULL_TOUCH, hullDetour, hullDiscs, insideHull, type HullPass } from './hulls.ts';
import type { BotPlan, BotRole, ClusterView } from './director.ts';
import { CLAIMS_PER_PICKUP } from './pickupClaims.ts';
import type { PricedTrip } from './teamBrain.ts';
import { entranceRisk } from './entrances.ts';
import { BACKOFF_WEIGHT, FIGHT_WEIGHT, GUN_WEIGHT, HURT_WEIGHT, KEEP_AWAY_WEIGHT, KEPT_WEIGHT, LAUNCHER_WEIGHT, MOUNT_WEIGHT, MARGIN, OPT_AMBUSH, OPT_BACKOFF, OPT_CHASE, OPT_COVER, OPT_FIGHT, OPT_FLANK, OPT_MOUNT, OPT_NOISE, OPT_PICKUP, OPT_POST, OPT_PRESS, OPT_REGROUP, OPT_RETREAT, OPTIONS, PRESS_WEAK, REGROUP_WEIGHT, pressScore, POST_WEIGHT, SCOPE_WEIGHT, bestChoice, scoreChoices, type ChoiceInput, type PressInput } from './choices.ts';
import { goodShot, relocatePrefer, shotsPerSpot } from './sniper.ts';
import { NPC_ID_BASE } from '../sim/npc.ts';
import { JobClock, carriedJob, classJob, flavoured, roleForJob, type ArmsJob } from './weaponRole.ts';
import type { VantageBoard, VantageKind } from './vantage.ts';
import { simProfile } from '../sim/profile.ts';
import { hasTag, type BotDifficulty, type BotProfile } from './profile.ts';
import { fanPoints, isDoorway, solveThrow, turnAngle } from './tactics.ts';
import { raisableShield } from '../sim/offhand.ts';
import {
  ANTI_VEHICLE_SPLASH,
  ROADKILL_SPEED,
  RIDER_MIN_PROGRESS,
  RIDER_STUCK_TICKS,
  BOARD_CHECK_TICKS,
  MAX_BOARD_FAILS,
  aboutToBlow,
  antiVehicle,
  avoidSeconds,
  boardingSpot,
  freshDrive,
  inBoardingReach,
  inArc,
  inVehiclePath,
  mountOf,
  noHeadway,
  rideFor,
  aimAlong,
  bumpedInto,
  circlesRound,
  nextPoint,
  onFootprint,
  openWay,
  roomTo,
  steer,
  turretFor,
  vehicleFor,
  FitCheck,
  type DriveState,
  type Headway,
  type MountView,
  type SeatView,
} from './vehicles.ts';
import { followGuide, type Guide } from './guides.ts';
import { LOUD, NOTICE, NoticeMeter, STEPS, THROUGH_GLASS, noticeRate, type NoticeSighting } from './notice.ts';
import type { LightField } from './light.ts';
import { TurnController, turnSkillFrom } from './turn.ts';

export type { MountView, SeatView } from './vehicles.ts';

export interface CombatantView {
  slot: number;
  pos: Vec3;
  yaw: number;
  pitch: number;
  health: number;
  armor: number;
  alive: boolean;
  /** Crouching (1) or prone (2); absent when standing. */
  stance?: Stance;
  /** How its body gets about (its look's `locomotion`): floaters never crouch or go prone, gliders never crouch (stanceFor). */
  locomotion?: Locomotion | undefined;
  /** A human player (bots leave vehicles to them). */
  human?: boolean;
  /** Sitting in a turret or vehicle. */
  mounted?: boolean;
  /** Shut inside a sealed vehicle (the Tank): bullets can't reach them; only what hurts the vehicle does. */
  sheltered?: boolean;
  /** The hull of the open vehicle they ride in: no wall to their eyes or to eyes on them, as it is none to rounds (Match.openHull). */
  hull?: Parameters<PhysicsWorld['lineOfSight']>[2];
  /** Under spawn protection (Match.shielded; it drops when they fire): a target only when there's no one else near. */
  shielded?: boolean;
  /** Held in a freeze blast's ice: can't move, dodge or shoot back, so bots go for them first (FROZEN_TARGET_SCALE). */
  frozen?: boolean;
  /** Air used up under water, in ticks (sim/liquids.ts stepBreath). */
  breath?: number;
  /** In Overdrive (sim/powerups.ts): nothing hurts them and touching them knocks you flying; bots keep away. */
  overdrive?: boolean;
  /** The tick the spawn protection runs out (with `shielded`). */
  shieldUntil?: number;
  /** On the ground (not jumping or falling). */
  grounded?: boolean;
  /** A machine (a sentry gun), not a person: its own body would block a sight line to its middle. */
  object?: boolean;
  /** Hidden in a bush (and quiet): only spotted up close. */
  concealed?: boolean;
  /** Riding a zipline (the line carries them; they can't steer). */
  riding?: boolean;
  /** On a ladder (off the navmesh: no route starts there). */
  climbing?: boolean;
  /** Under an open canopy (a parachute or glider): no route starts in the air, but it steers. */
  chute?: boolean;
  /** Out of breath (ran its stamina dry): no sprinting until it is back (sim/movement.ts SPRINT.restart). */
  winded?: boolean;
  /** Leaning (peek), in steps (sim/moves.ts): its eye and head are out to that side. */
  lean?: number;
  /** Stamina 0..1 (a slide costs SLIDE.cost of it) and whether it sprinted this tick. */
  stamina?: number;
  sprinting?: boolean;
  /** Holding Use or the Medkit's trigger (sim/holdUse.ts): resupplying or healing. */
  holding?: 'resupply' | 'heal';
  /** Body size (BODY_SIZES scale: small 0.78, large 1.18; absent = 1): eye, aim point and hit body scale with it. */
  size?: number;
  /** Its measured hit shapes and their scale before `size` (sim/hitbox.ts): bots aim at the real head and chest. */
  box?: LookHitbox | null;
  hitScale?: number;
}

export interface PickupView {
  id: string;
  item: ItemDefinition;
  pos: Vec3;
  available: boolean;
  /** Seconds until a taken pickup comes back (arena bots time items). */
  respawnIn?: number;
  /** Taken up only this near the feet (m, height counted): a thrown spear or disc, which may be stuck high in a wall. */
  reach?: number;
}

export interface InventoryView {
  def: WeaponDefinition;
  mag: number;
  reserve: number;
  /** Rounds of a second trigger with its own ammo (the Battle Axe's barrel). */
  alt?: number;
  /** Its second trigger is off its own cooldown (AltFire.cooldownTicks) and the gun isn't overheated. Absent: ready. */
  altReady?: boolean;
}

/** A footstep heard (notice.ts STEPS): where, when, whose, and how far it carries (m). */
export interface StepView {
  pos: Vec3;
  tick: number;
  by: number;
  range: number;
}

/** Something heard: gunfire or an explosion, and who made it (actor ID, -1 for nobody). */
export interface NoiseView {
  pos: Vec3;
  tick: number;
  by: number;
  /** Loudness: how far away it can be heard (m). */
  range: number;
  /** Gunfire (not a blast, an engine or a ping): where `by` fired from (noticing's remembered firing spots). */
  shot?: boolean;
  /** Gunfire: the shot's loudness (notice.ts LOUD; 1 a rifle's; absent 1): a quiet one gives the shooter away at once only close. */
  loud?: number;
  /** Gunfire from a mount's seat: the height of what the mount stands on (its gun may be 4 m over it: where a bot goes to look is down there). */
  floor?: number;
  /** And the mount's own hull, no wall between its gun and an ear. */
  hull?: Parameters<PhysicsWorld['lineOfSight']>[2];
}

/**
 * An enemy winding up a blast of force (the Repulsion Cannon's rising wail), as one bot hears it (Match.wailsFor): who,
 * from where, the way they face, when it began, and the cone it will throw (reach m, half-angle rad).
 */
export interface WailView {
  by: number;
  pos: Vec3;
  yaw: number;
  tick: number;
  reach: number;
  half: number;
}

/** How a fall ends on this map (what bots weigh before shoving someone): below `killY` is out of the world; gravity's scale; fall damage on or off. */
export interface FallView {
  killY: number;
  gravity: number;
  damage: boolean;
}

/** A planted mine, as one bot sees it (Match.minesFor). */
export interface MineView {
  id: number;
  pos: Vec3;
  /** How near (m) sets it off. */
  reach: number;
  armed: boolean;
  /** Its own or a teammate's. */
  ours: boolean;
  /** One shot pops it (the Gravity Inverter, the Proximity Mine). */
  shootable: boolean;
  /** A Gravity Inverter (it lifts whoever steps on it, its layer too). */
  lifts: boolean;
  /** A Rewind Mine (it sends back whoever steps on it, its layer too): gone round and shot by proxWay's rule. */
  rewinds?: boolean;
  /** It laid it itself. */
  own?: boolean;
}

/** A body's own eye, where its rounds and throws start (Match.eyeOf): it scales with its size, and leans out with it. */
function ownEye(me: CombatantView): Vec3 {
  const stance = me.stance ?? 0;
  return me.lean ? eyePoint(me.pos, me.yaw ?? 0, stance, me.lean, me.size ?? 1) : { x: me.pos.x, y: me.pos.y + STANCES[stance].eye * eyeScaleOf(me.size ?? 1, !!me.mounted), z: me.pos.z };
}

/** An armed Proximity Mine: the reach that sets it off and its blast's (m). Or a Rewind Mine it knows of (knownRewinds). */
export interface ProxMine {
  /** Its own side's: shot only after it has waited there a while (OWN_MINE_WAIT). */
  ours?: boolean;
  /** A Rewind Mine (mineAhead looks out for it, not hazardAhead's look at the others). */
  rewinds?: boolean;
  id: number;
  pos: Vec3;
  reach: number;
  blast: number;
}
/** Clear of a mine's blast by this much, going round it (m). */
const BLAST_MARGIN = 0.6;
/** Route searches a bot makes a tick at most, looking for a place off to the side of a mine (proxVia). */
const PROX_SEARCHES = 4;
/** Stepping back out of a mine's blast: straight away from it, else turned this far from that (rad), either way. */
const STEP_BACK = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2];

/** Everything a bot may read. Bots get no more information than this. */
export interface BotWorldView {
  tick: number;
  self: CombatantView;
  others: readonly CombatantView[];
  /**
   * Has this player died (or left)? `others` holds only the living a bot may notice, so someone missing from it may be
   * alive and out of its reckoning (in the drop plane, past a mode's awareness). Unset: missing counts as dead.
   */
  fallen?: (slot: number) => boolean;
  physics: PhysicsWorld;
  nav: NavWorld;
  spawnPoints: readonly Vec3[];
  pickups: readonly PickupView[];
  /** The bot's own weapons and the slot it is holding. */
  inventory: readonly InventoryView[];
  /** Grenades or mines carried, and which. */
  throwables?: number;
  throwable?: ThrowableKind | null;
  held: number;
  /** Reloading right now. */
  reloading?: boolean;
  /** Closed doors bots can't open and intact breakable walls: paths through them are treated as unreachable. */
  blockers?: readonly Aabb[];
  /** Freeze blasts' blocks of ice standing (solid for a few seconds): bots step round them (separate). */
  ice?: readonly { slot: number; pos: Vec3; half: Vec3 }[];
  /** The same as navmesh flags (NavWorld.markOpenings): a route asked for with them keeps out of those openings. */
  shut?: number;
  /** Traps that are dangerous right now: bots wait at the edge instead of walking in. */
  hazards?: readonly Aabb[];
  /**
   * Floors that give way when stood on (crumbling floors, trapdoors with a step trigger) that stand now, and when each
   * goes once stepped on (Scenario.giveWayFloors). A bot crosses one without stopping, and steps off one it would stand
   * on (BotBrain.offGiveWay).
   */
  giveWay?: readonly GiveWayFloor[];
  /**
   * The floors that give way that are gone now (Scenario.holeFloors): holes till they come back. A bot doesn't step
   * into one (BotBrain.holeAhead).
   */
  holes?: readonly OBox[];
  /** Enemies close by winding up a blast of force: it steps out of the cone (docs/BOTS.md, "The Repulsion Cannon"). */
  wails?: readonly WailView[];
  /** How a fall ends here (a shove's worth: shoveOutcome). */
  fall?: FallView;
  /** The map's jump pads (none: absent): a bot one throws lets it carry it (docs/BOTS.md, "Jump pads"). */
  pads?: readonly { pos: Vec3 }[];
  /**
   * Gravity Inverters planted (Match.minesFor; docs/BOTS.md, "Mines"): it steps round its own side's armed ones, and an
   * enemy's once it has seen it (noteMines); an enemy's in its way, it pops. (Proximity Mines stay in `hazards`, every
   * armed one for every bot, as before: lane B's lead, 2026-12-17.)
   */
  mines?: readonly MineView[];
  /** Holding Rewind Mines: the tick it last hurt that player (-Infinity: not lately). */
  struck?: (slot: number) => number;
  /** Armed Proximity Mines that go off for it (an enemy's), to go round or shoot (proxWay); think() adds the Rewind Mines it knows of. */
  prox?: readonly ProxMine[];
  /**
   * Buttons that open closed doors (the door's box is one of `blockers`):
   * where to stand and the button face to aim at. A bot whose path a door
   * blocks goes and presses one first.
   */
  doorButtons?: readonly { door: Aabb; stand: Vec3; face: Vec3 }[];
  /**
   * Doors by hand that stand shut and it may open (Scenario.handDoors; none: absent): the door's plane and where a
   * hand goes. They stop no route; one on the next metres of its way it opens as it comes (BotBrain.handDoorAhead).
   */
  handDoors?: readonly { door: Aabb; at: Vec3 }[];
  /** Lifts (movers going up and down): the ride's two ends (a navmesh link) and where the platform's top is now. */
  lifts?: readonly { start: Vec3; end: Vec3; top: Vec3; half: number }[];
  /**
   * Portal pairs (a navmesh link each way): where to step in, where you come
   * out, the portal's surface to walk into, and whether the pair works now
   * (logic can switch portals off: then the shortcut is shut).
   */
  portals?: readonly { start: Vec3; end: Vec3; face: Vec3; on: boolean }[];
  /**
   * Ziplines (a navmesh link each, one way, or each way on a two-way line):
   * where to stand and press E to grab it, where it drops you, and whether
   * this bot may ride it (team lines are shut to the other teams).
   */
  ziplines?: readonly { start: Vec3; end: Vec3; on: boolean }[];
  /** The map's ladders (a navmesh link up and down each): where their rungs are, which the link's ends don't say (its foot is as near them as the navmesh gets). */
  ladders?: readonly Ladder[];
  /**
   * Squad order (NPCs) or co-op goal (Player Bots): when not fighting, go here
   * instead of roaming, and wait within `radius` of it. Objective goals (CTF)
   * say more: see OrderGoal.
   */
  orderGoal?: OrderGoal | null;
  /**
   * One life to lose (Last Man Standing: ModeLogic.lastLife): it counts as hurt sooner, breaks off a fight it is losing
   * without a teammate to go to, berserkers at last too, and an aggressive bot stays on whom it wounded.
   */
  lastLife?: boolean;
  /** Living friendly actors (teammates, squadmates); may include the bot itself. */
  allies?: readonly CombatantView[];
  /**
   * Friendly fire is on for it (the match's rules; canHurt): its rounds stop in a teammate on the line and its blasts
   * hurt teammates, so it holds fire with one in the way (clearShot) and throws no grenade where one stands. Unset:
   * off, and nothing of that is checked.
   */
  friendlyFire?: boolean;
  /** Recent gunfire and explosions. */
  noises?: readonly NoiseView[];
  /** How dark spots are (bots/light.ts): noticing someone in the dark is slower (absent: all lit). */
  light?: LightField;
  /** Recent footsteps (notice.ts STEPS): they fill a bot's meter on whoever made them, and turn it to look. */
  steps?: readonly StepView[];
  /** A shot passed close by (or hit): when, and from where. */
  shotAt?: { tick: number; from: Vec3 } | null;
  /** Turrets and vehicles on the map. */
  mounts?: readonly MountView[];
  /** Every mount's hull (turrets, vehicles, wrecks), on foot only, also for a focused bot whose `mounts` is left out: the ones
   * standing still are walked round (hulls.ts). */
  hulls?: readonly MountView[] | undefined;
  /** Whether a body standing at `p` would be out of its depth (water, lava); left out on a map without liquids. */
  deepAt?: ((p: Vec3) => boolean) | undefined;
  /** Whether feet at `p` would stand in lava; left out on a map without any. */
  burnsAt?: ((p: Vec3) => boolean) | undefined;
  /** Routes and roads a bot driving a vehicle follows when one runs its way (guides.ts). */
  guides?: readonly Guide[];
  /** The seat the bot is in, if any. */
  seat?: SeatView | null;
  /** Squad tactics (NPCs): advance now (bounding) or hold and cover the one that is. */
  squad?: { advance: boolean } | null;
  /** Line of sight between actors shared by all bots in the match (perception uses it when given). */
  sight?: SightCache | undefined;
  /** A big match (past BOT_FULL_RATE bots): perception casts a bounded number of sight lines. */
  crowded?: boolean;
  /** Smoke clouds up now (smoke grenades, SMOKE): a sight line through one is blocked; shots still go through. */
  smoke?: readonly SmokeCloud[];
  /** `allies` on a grid (big matches): keeping apart reads the cells around the bot. */
  alliesGrid?: ViewGrid | undefined;
  /** The match's planning for this bot (role, squad, side knowledge: director.ts); undefined without one. */
  plan?: BotPlan | undefined;
}

/** What aiming reads (BotBrain.steer reads the whole view, like think). */
type SteerView = Pick<BotWorldView, 'tick' | 'self' | 'others' | 'inventory' | 'held'>;

/** A goal's middle further (m) than this from the nearest floor has something solid on it (BotBrain.watchSpot). */
const SOLID_MIDDLE = 0.3;

/** Where a bot was sent (BotWorldView.orderGoal; the modes' BotGoal). */
export interface OrderGoal {
  pos: Vec3;
  radius: number;
  /**
   * Keep to it (CTF attackers, flag carriers, escorts, bots answering a flag in trouble): an enemy who slipped
   * away or a noise doesn't draw the bot off its way unless close or on the way (`detour`), it leaves cover as
   * soon as nobody is in sight, and it fights on the move rather than stopping to trade shots at range.
   */
  push?: boolean;
  /** How far (m) it goes out of its way for something (a noise, an enemy that slipped away, a gun); default by personality. */
  detour?: number;
  /** Sprint to it from this far off (m; with `push`; 15 when absent): for a place that moves with a runner (CTF's escort). */
  hurry?: number;
  /** Run for it (a flag carrier): sprint there and never stop, not for cover, a retreat or a fight (it shoots only at enemies right on it). */
  run?: boolean;
  /**
   * Stand on it (King of the Hill's hill keepers, with `push`): in a fight it makes for the goal whatever the range and,
   * once on it, fights from it (no closing in or backing off past its edge, no cover off it), so it is there to count.
   */
  stand?: boolean;
  /**
   * The lane to take to a far goal (-1 left, +1 right of the straight way; CTF's run groups, all of a group the same),
   * instead of one picked by the bot's own route stream; kept to with `detour: 0` too.
   */
  lane?: -1 | 1;
  /** Holding it (CTF defenders): where the enemy comes from, to watch while it moves between spots round it. */
  watch?: Vec3 | null;
  /** A person's order ("Follow me!", "Hold here!", a Fireteams order): it wins over pickups, noises and chases (bots still fight what they see). */
  order?: boolean;
  /**
   * Fireteams (sim/fireteams.ts): a member of a bot-led squad keeping with its leader (or holding while it is down):
   * above any objective of its own, below a chase or a noise close by (SQUAD_NOTICE).
   */
  squad?: boolean;
  /**
   * Fireteams (Part 2): its squad's bounding half while the squad is on the move (the leader 0, its members 1, 0, ...):
   * in a fight at range on the way, the halves take turns covering and moving (`boundPhase`), whatever the bot's style
   * but Arena's, rather than by slot.
   */
  half?: 0 | 1;
}

export type BotState = 'roam' | 'advance' | 'engage' | 'cover' | 'chase' | 'investigate' | 'retreat' | 'hold' | 'mount' | 'mounted' | 'dead';

/**
 * What a bot did on its last think, and so why it stood still when it did
 * (measuring only: tools/bot-report.ts and the bot tests read it; nothing
 * decides on it). Set once per think, a string assignment.
 * - goal / station: going to its mode or order goal / within it (holding on purpose); stage: gathering with its group
 *   for a push (teamBrain.ts);
 * - squad, squadWait, regroup, singleFile: squad moves (director.ts);
 * - roam, pickup: its own goals; post, postTravel: a camper's or sniper's vantage spot;
 * - fight, cover, retreat, chase, chaseHold (a tactical bot holding the angle where an enemy vanished), investigate;
 * - noPath: wanted to go somewhere and had no route (or was backing off asking again); escape: getting off a patch of
 *   navmesh cut off from where it is going (planEscape);
 * - lift, zip, press (a door button), corner (pausing to check a corner), hazard (waiting at a trap), scan (looking
 *   round where an enemy was), throw (lining up a grenade), dodge (out of a vehicle's way);
 * - mount, mounted, dead.
 */
export type BotDoing =
  | 'goal'
  | 'station'
  | 'stage'
  | 'squad'
  | 'squadWait'
  | 'regroup'
  | 'singleFile'
  | 'roam'
  | 'pickup'
  | 'post'
  | 'postTravel'
  | 'perch'
  | 'fight'
  | 'cover'
  | 'retreat'
  | 'chase'
  | 'chaseHold'
  | 'ambush'
  | 'flank'
  | 'closeIn'
  | 'investigate'
  | 'noPath'
  | 'escape'
  | 'unwedge'
  | 'stepOff'
  | 'parkour'
  | 'lift'
  | 'zip'
  | 'press'
  | 'corner'
  | 'hazard'
  | 'scan'
  | 'throw'
  | 'dodge'
  | 'mount'
  | 'mounted'
  | 'dead';

const SIGHT_RANGE = 60;
/**
 * A sniper on its spot with the scope up sees further (Phase B item 5): out to its gun's reach, SCOPE_SIGHT at most, but
 * past SIGHT_RANGE only within SCOPE_COS of where it looks (its scope's narrower view).
 */
const SCOPE_SIGHT = 120;
const SCOPE_COS = Math.cos((30 * Math.PI) / 180);
const HEARING_RANGE = 6;
/** How close a bot must be to spot someone hiding in a bush, and to keep tracking them once seen (m). */
const CONCEAL_SPOT = 4;
const CONCEAL_TRACK = 9;
const FOV_COS = Math.cos((110 / 2) * (Math.PI / 180));
const STUCK_WINDOW_TICKS = TICK_RATE;
/** Moved less than this (m) over that window while going somewhere: stuck. */
const STUCK_M = 0.6;
/**
 * Lying down or crouched it goes slower than that on purpose (a sniper crawls back to its post at 0.57 m/s): stuck only
 * under this share of the pace it means to go (the rest is room for a slope, or a wall it brushes along).
 */
const STUCK_LOW_SHARE = 0.25;
/** Further than this (m) off the post it holds (a fight, a grenade), it walks back by its route; nearer it creeps straight back. */
const POST_CREEP_M = 4;
/** How long a place where a bot jammed again and again is closed to it (s), and how wide when nothing it knows of stands there (m). */
const JAM_SHUT = 30;
const JAM_R = 1.1;
/** Moved less than this (m) over a stuck check's window while pushing: held where it stands, not only slow (planUnwedge). */
const UNWEDGE_STILL_M = 0.05;
/** Stuck checks in a row (a second each) held like that before it backs off the way it can move. */
const UNWEDGE_WINDOWS = 2;
/** How long (ticks) each way it tries is given to move it before the next. */
const UNWEDGE_TRY_TICKS = Math.round(TICK_RATE / 3);
/** Off it once this far (m) from where it was held, or 0.6 m above or below: its route is planned again from there. */
const UNWEDGE_CLEAR_M = 1.2;
/**
 * A bot crosses a floor that gives way (on along its route) for at most this long (ticks), and only while the floor has
 * longer than this left: then it steps off by the nearest way (offGiveWay). A 3.2 m slab takes 0.62 s at a run.
 */
const GIVE_WAY_CROSS_TICKS = Math.round(TICK_RATE * 0.45);
/** How far ahead (m) a run clear (a dodge, at a sprint) looks for an edge, and the turns (rad) it tries at one (BotBrain.runClear). */
const RUN_AHEAD = [0.6, 1.4, 2.4] as const;
const RUN_TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2] as const;
/** A drop (m, at standard gravity) past this hurts, with fall damage on (Match.trackFall). */
const FALL_HURTS = 5;
/** How far ahead (m) a step is looked along for a hole where a floor has given way (BotBrain.holeAhead). */
const HOLE_AHEAD = [0.6, 1.1] as const;
/** How far down (m) from half a metre over the feet lava's floor is looked for (BotBrain.offLiquid). */
const LAVA_LOOK = 20;
/** Seconds of air used up at which a bot swims up for more: drowning starts at BREATH_SECONDS, and from a deep bed the way up takes a few. */
const UP_FOR_AIR = 8;
/** It stays up till no more than this many are still missing: air comes back over a moment, and a bot that dived again after one gulp drowned on its second dive. */
const AIR_ENOUGH = 2;
/** Eyes less than this far (m) over the water are still at the surface: it goes on treading water. */
const AIR_OVER = 0.3;
/**
 * A bot in a fight that comes this near its depth (m) makes out of the water, for a place with next to none (ASHORE_DRY),
 * until it stands in no more than ASHORE_DEPTH of it; and from there it takes no step back in. (At the very edge of its
 * depth it went in and out several times a second.)
 */
const DEPTH_SPARE = 0.15;
const ASHORE_DEPTH = 0.5;
const ASHORE_DRY = 0.25;
/** Within this share of its gun's good range (botRange) a foe over the water is fought from the bank. */
const OVER_WATER = 1.3;
/** How near (m) a hole's edge counts as over it (holeAt): about a body's radius, so a corner isn't stepped round into. */
const HOLE_MARGIN = 0.3;
const PATH_REFRESH_TICKS = TICK_RATE / 2;
/**
 * ...each bot on a clock of its own: a fresh draw of PATH_REFRESH_TICKS ± PATH_REFRESH_JITTER after every search (the
 * same half second on average, so the same searches). One shared period kept bots that started together (a director
 * tick, a shot everyone heard) re-planning together twice a second for the rest of the walk (bot review 2026-12-11,
 * cause 5).
 */
const PATH_REFRESH_JITTER = 6;
/**
 * A squad member's read of its leader (bot review 2026-12-11, fix 2): where the leader is, taken on its own clock
 * (every FOLLOW_TICKS ± a third, drawn per read) rather than the director's once-a-second update every member saw at
 * once, and only kept when the leader has moved FOLLOW_MOVED m plus FOLLOW_MOVED_K of the way between them: a member
 * 40 m back doesn't re-plan for the leader's every few steps, one close by follows closely.
 */
const FOLLOW_TICKS = TICK_RATE;
const FOLLOW_MOVED = 3;
const FOLLOW_MOVED_K = 0.15;
/**
 * Shared news (bot review 2026-12-11, fix 3): a squad's new goal, the director's alert, a gunshot heard, a teammate's
 * callout reach each bot after a delay of its own, NEWS_MIN_S to NEWS_MAX_S, by its tier, its personality, its own
 * bias and a draw: quicker on edge (a fight, shot at or hurt in the last NEWS_EDGE_S) and for something close. Before,
 * all of it reached everyone in range on one tick, and they turned together. Its own fights are not news: being shot
 * at, hurt, or an enemy it sees itself are taken at once (reaction times as before).
 */
const NEWS_MIN_S = 0.15;
const NEWS_MAX_S = 1;
const NEWS_EDGE_S = 3;
/** An enemy just seen this close (m) changes its plans at once, reacted or not (fix 3). */
const NOTICE_CLOSE = 12;
/** A shot heard this close (m) is taken at once, as being shot at is. */
const NEWS_NOW_RANGE = 10;
/** ...and from NEWS_NEAR_RANGE m in, the delay shrinks with the distance. */
const NEWS_NEAR_RANGE = 30;
/** Desirability of a pistol: a bot carrying nothing better goes for a gun first. */
const SIDEARM = 0.4;
/** Shortest trip (m) worth taking a vehicle for (vehicles.ts uses the same). */
const VEHICLE_TRIP = 55;
/** How far (m, plus height) a bot with only a sidearm detours for a gun. */
const GUN_DETOUR = 30;
/** Bounding (boundPhase): fights this far off or more (m); Mixed-style bots only from BOUND_MIXED. */
const BOUND_FROM = 12;
const BOUND_MIXED = 18;
/** Covering fire (a fireteam's covering half): at most this long (s) after its turn to cover, at an enemy seen this lately. */
const COVER_FIRE_SECONDS = 2.5;
/**
 * Hold/engage hysteresis (review fix 9): a bot with an objective (a CTF defender's flag, an attacker's way to the enemy
 * flag; not a carrier's run) that loses sight of its target stays in the fight this long (s, more for tactical bots: up
 * to ENGAGE_KEEP + ENGAGE_KEEP_TACTICAL): a defender holds the angle where they were, an attacker carries on toward its
 * goal looking that way. Before, a target slipping in and out of view flipped it hold → engage → hold within a second
 * 761 times in 5 minutes on St. Jasper's CTF (most of them attackers on their way), each flip a fresh decision and route.
 */
const ENGAGE_KEEP = 1.1;
const ENGAGE_KEEP_TACTICAL = 0.6;
/**
 * An attacker on its way (a push goal) keeps it shorter, half as long, and only out in the open (not in cover), at its
 * full pace: kept as long as a defender, St. Jasper's and Diamond Park CTF (32 bots, 3 seeds) captured 2 flags in 6
 * matches against 6 with fix 9 off.
 */
const ENGAGE_KEEP_PUSH = 0.5;
/** How far a sniper-role bot goes for a scoped gun (m, plus height). */
const SCOPE_DETOUR = 70;
/** A sniper whose target looks straight at it (this or more: within about 25°) a moment is spotted: it moves on. */
const SPOTTED_FACING = 0.9;
/** Riding along: a vehicle standing still this long (s), with nothing to shoot for 4 s, is parked; riders get out. */
const RIDE_PARKED_SECONDS = 8;
/** A bot getting out of a vehicle that isn't burning or about to blow slows it under this first (m/s). */
export const BAIL_SPEED = 3;
/** A bot at the wheel gives up (gets out) when the route left hasn't shrunk this much (m) in this long (s). */
const DRIVE_PROGRESS_SECONDS = 12;
const DRIVE_MIN_PROGRESS = 10;
/** A tank (a sealed vehicle) in a fight closes to this far (m), then holds, turning its gun onto the target; closer than TANK_TOO_CLOSE it backs off. */
const TANK_STANDOFF = 28;
const TANK_TOO_CLOSE = 10;
/** Shells (limited mounted ammunition): nobody on foot nearer than this (m: the blast would hurt the tank), and on foot alone only while over this share of the load is left. */
const SHELL_MIN_RANGE = 10;
const SHELL_RESERVE = 0.3;
/** A tank out of shells drives to an ammo pickup up to this far away (m) to refill. */
const AMMO_DETOUR = 120;
/**
 * Running low (this share of the load or less, out of a fight) it goes to one up to AMMO_LOW_DETOUR away, and keeps
 * going till it is full (a shell trickling back on the way doesn't turn it round). Waiting for the last shell sent
 * almost no tank to a box: the 15 s trickle keeps one in the gun.
 */
const AMMO_LOW_SHARE = 0.3;
const AMMO_LOW_DETOUR = 70;
/** Someone shut in a sealed vehicle (the Tank) is this much less of a target (as if this many times further) to a bot with nothing that hurts vehicles. */
const SHELTERED_TARGET_SCALE = 3;
/** Someone under spawn protection is this much less of a target (as if this many times further): shots at them do nothing until they fire. */
const SHIELDED_TARGET_SCALE = 6;
/** A target frozen in ice counts as this much nearer (owner, 2026-11-24: bots "shoot frozen ones"). */
const FROZEN_TARGET_SCALE = 0.45;
/** Bots fire the Freeze Ray's freeze blast at targets this close (m) (owner, 2026-11-24: "aim the alt at close targets"). */
export const FREEZE_BLAST_REACH = 9;
/** Bots back away from an enemy in Overdrive within this many metres (sim/powerups.ts). */
export const OVERDRIVE_KEEP_AWAY = 16;
/** A bot under spawn protection holds its fire until this long before the shield runs out (s; content/match-play.json botFireBefore), unless an unshielded enemy is within SHIELD_HOLD_INSIDE m. */
const SHIELD_FIRE_BEFORE: number = MATCH_PLAY.botFireBefore;
const SHIELD_HOLD_INSIDE = 2;
/** A bot riding in a standing place ducks this long (ticks) after a round comes in or hits it, and stays up this long after its own shot. */
const RIDE_DUCK = TICK_RATE * 1.5;
const RIDE_DUCK_UP = TICK_RATE * 0.4;
/** A vehicle whose route to the goal doesn't fit it (routeFits) is left alone this long (s) before it is looked at again. */
const NO_FIT_SECONDS = 20;
/** A route search between ends this far apart (m) is a long one: the tick has only a few of those (fix 8; NavWorld.takeLongSearch). */
const LONG_SEARCH = 150;
/** The ledges a bot off the navmesh climbs onto it by (m over its feet): higher than a step, and within the mantle's reach with a little to spare. */
const CLIMB_FROM = 0.6;
const CLIMB_ONTO = MANTLE.reachGround - 0.1;
/** A vehicle fit check not done in this long (s; the tick's budget kept going to others) is dropped (fix 8). */
const FIT_CHECK_SECONDS = 3;
/** At the wheel, the route ahead is checked for fit (routeFits) this far (m) on each new route. */
const FIT_AHEAD = 80;
/**
 * Round this many things in its way a driver looks for a way at a time (roundNarrow; NARROW_TRIES_ON: on a way it has),
 * each kept off by the vehicle's half width and this much more (m); it remembers the last NARROW_KEPT of them.
 */
const NARROW_TRIES = 5;
const NARROW_TRIES_ON = 2;
const NARROW_CLEAR = 1;
/** How long (s) a driver leaves the roads alone after one led it into something. */
const OFF_ROAD_SECONDS = 10;
const NARROW_KEPT = 12;
/** A goal the vehicle can't get all the way to (in a building) is driven to the narrow place of, if at most this far (m) is left on foot from there. */
const WALK_ON = 30;
/** A driver gets out this near its goal (m), and this near where its way ends short of it (driveShort: that place has its room already). */
const GOAL_NEAR = 14;
const SHORT_NEAR = 5;
/** At the wheel, a new route is taken only if it is this much (m) shorter than what is left of the one it is on. */
const KEEP_WAY = 4;
/** A drive worth it is at most this many times the straight line long. */
const DRIVE_DETOUR = 1.5;
/** At the wheel, a refreshed route's check (mountedFit) is dropped, and the route planned again, once the vehicle is this far (m) from where it was planned. */
const MOUNTED_FIT_DRIFT = 12;
/** A bot gets out of a vehicle (not burning or about to blow) on or over water (MountView.overWater) only once it has wanted out this long (s). */
const EXIT_GROUND_WAIT = 8;
/** Round something in the way on water (roundOnWater): this far (m) on an open heading, for this long at most (s). */
const WATER_ROUND = 14;
const WATER_ROUND_SECONDS = 5;
/** A pickup a bot got stuck going for is left alone this long (s). */
const PICKUP_GIVE_UP_SECONDS = 90;
/** High ground (fix 6): a taste for it from which a bot claims its perch and holds it on arrival, and how long (s, before its aggression). */
const PERCH_TASTE = 0.5;
const PERCH_HOLD: readonly [number, number] = [6, 14];
/** The chance (times its taste) that a roaming bot's next goal is the best free high ground over the fight (RegionMap.pickPerch). */
const PERCH_CHANCE = 0.4;
/** On the way up to a perch, a pickup further than this (m) doesn't turn it aside. */
const PERCH_PICKUP_REACH = 20;
/**
 * Pickups' reach (fix 4; m, height counted double as bestPickup counts it): a roaming bot goes this far for what it
 * merely wants, a squad's leader PICKUP_REACH_LEADER, a squad member PICKUP_REACH_SQUAD (it keeps with its squad); what
 * it really needs (pickupUrgent: health at half or less, a real gun with only a sidearm, rounds for an empty gun) at
 * any distance. Before, the roam check every 2 s had no limit: a third to half of bot time was walking to pickups.
 */
const PICKUP_REACH = 55;
const PICKUP_REACH_LEADER = 30;
const PICKUP_REACH_SQUAD = 18;
/**
 * With no enemy in its sights for this long (s) in this life, the reach lapses: it roams for items at any distance again
 * (claims still apply). With the reach always on, St. Jasper's 32 bots in 15 minutes: the sides passed each other, sat in
 * each other's spawn half and fought 2 kills a minute from minute 6 on (the items had kept them crossing the map).
 */
const PICKUP_REACH_QUIET = 30;
/** A pickup teammates already go for (pickupClaims.ts) that a bot in real need still takes when this close (m). */
const CLAIMED_CLOSE = 12;
/** Each teammate already going for a pickup makes it worth this much less to the next (claims under the cap). */
const CLAIMED_WORTH = 0.55;
/** A ladder with this many teammates ahead at its end or on it is busy (ladderBusy); looked for this far from its end (m). */
const LADDER_BUSY = 2;
const LADDER_LOOK = 6;
/** A pickup left for a busy ladder: left alone this long (s), then worth a look again. */
const LADDER_BUSY_PICKUP_SECONDS = 20;
/** How far (m) a bot goes to hop into a teammate's vehicle. */
const RIDE_REACH = 25;
/** Enemy vehicles: how far (m, plus height) a bot goes for a rocket or grenade launcher once one has been seen lately (VEHICLE_MEMORY s). */
const LAUNCHER_DETOUR = 30;
/**
 * An enemy tank (or other armoured vehicle, MountView.armoured) about (owner, 2026-11-08: bots grab launchers when a
 * tank is around): crewed by an enemy within ARMOUR_ALERT_RANGE (m: its engine and tracks are heard that far), a bot
 * with nothing that hurts vehicles goes this far (m) for a launcher (ARMOUR_LAUNCHER_DETOUR), values launcher pickups
 * (and ammo for an empty one) this many times more (ARMOUR_PICKUP_BOOST), and draws a launcher it carries. Remembered
 * for VEHICLE_MEMORY s.
 */
const ARMOUR_ALERT_RANGE = 60;
const ARMOUR_LAUNCHER_DETOUR = 60;
const ARMOUR_PICKUP_BOOST = 3;
/** An objective at least this far off is gone to by a lane of the bot's own (orderTarget). */
const LANE_FROM = 50;
/**
 * Route variety (teamBrain.ts): a goal further than this (m) is gone to by a corridor (by its via, viaRoute); a bot
 * gathering for a group push keeps watch within STAGE_RADIUS of the spot.
 */
const ROUTE_FROM = 25;
const STAGE_RADIUS = 6;
/**
 * How far (m) from the platform's middle the bots' map may have put an end of a lift's ride: the link's reach
 * (movers.ts liftLinks: 2.5 m each way) and a cell more. 2.6 missed the landings of Neon Spire's three lifts, which lie
 * 2.60 m off: their bots stepped on, walked off the other side and stood under the landing.
 */
const LIFT_ENDS = 3;
/** Seconds a bot waits at a lift for the platform before it looks for another way (liftWait). */
const LIFT_PATIENCE = 6;
const VEHICLE_MEMORY = 12;
/** Score bonus (weaponScore) for an anti-vehicle weapon against a target in a vehicle; melee is worse than useless. */
const ANTI_VEHICLE_BONUS = 1.2;
/** Stepping out of a vehicle's path: committed for this long (s); sprinting when it is this close (s away). */
const DODGE_SECONDS = 0.8;
const DODGE_SPRINT_ETA = 1.2;
/**
 * How far (m) past the navmesh's edge a bot steps straight for a goal no route reaches (a pickup on a crate, a flag
 * on a prop): the navmesh keeps 0.8 m clear of things a body walks up to (its radius 0.4 + 0.4), and pickups and
 * flags are picked up from about a metre away.
 */
const STEP_OFF = 2.2;
/**
 * Jump pads (docs/BOTS.md, "Jump pads"). Off the ground this soon (s) after standing this close to a pad's middle (m,
 * past its PAD_RADIUS: the step that put it on the pad), the pad threw it: no steering until it lands (air control
 * moves a pad's landing about 6 m, and its route's corner behind it pulled Void Yard's bots back into the void).
 */
const PAD_TAKEOFF_S = 0.5;
const PAD_TAKEOFF_REACH = PAD_RADIUS + 0.6;
/** A flight this long (s) is over, landed or not (knocked about, a long way down under a canopy). */
const PAD_FLIGHT_MAX_S = 6;
/** Come down this close (m, and on its level) to a corner of its route still ahead: on from there; else it plans again. */
const PAD_ROUTE_REACH = 3;
/** Under the edge of the floor above on a ladder: this long down the rungs, then at most this long a push off them (ticks). */
const SLAB_DOWN = 12;
const SLAB_PUSH = 8;
/** From the push on held towards the ladder whatever it looks at, till it is up or this long (ticks): it hangs at the end of the rungs' reach. */
const SLAB_HOLD = 120;
/** How far a push off the rungs still carries a body once let go of (m). */
const SLAB_DRIFT = 0.35;
/** A ladder's ledge (NavWorld.ledges) counts as reached this near its middle (m). */
const LEDGE_RADIUS = 0.2;
/** How far ahead (m) a rail before a ladder's head is looked for (railAtHead): a body stands 0.4 m off what holds it up. */
const RAIL_AHEAD = 0.9;
/** Where over that rail it comes down (m before the ladder's rungs): clear of the rail, and within what they catch (sim/movement.ts ladderAt: 0.75). */
const RUNGS_CATCH = 0.55;
/** A path corner counts as reached this close (m), or once passed and within PASS_RADIUS. */
const CORNER_RADIUS = 0.45;
/** In front of a ladder's rungs (at least this far out from them, m) and within their width and this much (movement.ts ladderAt takes hold up to 0.2 beside them): from there the way in is the way up. */
const RUNGS_OUT = 0.3;
const RUNGS_SIDE = 0.15;
/** Where a bot heads that isn't: this far out from the middle of the rungs (m), and from this near the foot of its route on. */
const RUNGS_FRONT = 0.55;
const RUNGS_NEAR = 1;
/** How strongly teammates close by push a bot going somewhere out of a fight aside, at most (the way itself is 1). */
const SEPARATE_MAX = 0.8;
/** Ticks between looks for a still hull in the way (pastHulls). */
const HULL_LOOK_TICKS = 6;
/** A teammate coming the other way this close ahead (m) is passed on the right (separate). */
const ONCOMING = 4;
const PASS_RADIUS = 1.4;
/** Corner rounding (BotBrain.roundCorner): how far ahead along the route it heads (m), the shares of that tried, how often it looks again (ticks), the turns rounded (rad). */
const LOOKAHEAD = 1.5;
const ROUND_SHARE = [1, 0.5] as const;
const ROUND_RECHECK = 8;
/** ...and kept this far out from the next leg (m), on the outside of the turn. */
const ROUND_OUT = 0.6;
const ROUND_MIN_TURN = 0.2;
const ROUND_MAX_TURN = 2.4;
/** Within this of a corner (m), its look turns on round it (lookAlongPath). */
const LOOK_ROUND = 3;
const SIDES = [-1, 1] as const;
/** The scan where a chase found nobody: the angles it dwells on (rad off where it looked), in turn from its own start. */
const SCAN_OFFS = [0, -1.1, 1.1, -0.5, 0.6] as const;
const SCAN_DWELL_TICKS = Math.round(TICK_RATE * 0.35);
/** Between glances: the eyes' small shifts, up to this far either way (rad). */
const MICRO_RAD = 0.16;
/**
 * On stairs and steep slopes (lookAlongPath): the look stays within this of the way it goes (rad), glances and
 * pre-aims included, since the body turns with the look; climbing or going down is judged from its own height
 * change (this much per tick, grounded, at least this steep) or the next corner's slope (within STAIR_AHEAD m), and
 * kept this many ticks after.
 */
const STAIR_LOOK_RAD = 0.5;
const STAIR_DY_TICK = 0.012;
const STAIR_SLOPE = 0.4;
const STAIR_AHEAD = 5;
const STAIR_HOLD_TICKS = Math.round(TICK_RATE * 0.6);
/** The longest gap between two looks along the path (ticks) its height change is judged over. */
const MAX_THINK_GAP = 8;
/** Sprint: started facing within this of its way, kept through turns up to this (rad). */
const SPRINT_START_RAD = 0.5;
const SPRINT_KEEP_RAD = 0.9;
/**
 * Running between fights (docs/BOTS.md, "Running between fights"): on its way with nobody about (roaming, to its
 * squad's goal, to a pickup, catching up), a long open leg is run, not walked.
 * - `start` / `keep`: a nearly straight leg of its way this long (m) starts a run; with less than `keep` left it walks
 *   on (into the corner, the doorway or its goal, where it looks before it goes).
 * - `bend`: corners of its way up to this turn (rad) count as the same leg.
 * - `known`: no run within this (m) of a spot it remembers an enemy at, or where it last saw one.
 * - `quiet`: seconds since it last had a target, was shot at or hurt before it runs again: [the keenest, the wariest].
 * - `from` / `reserve`: the stamina it starts a run with [keenest, wariest], and what it keeps back (above the most a
 *   slide or a fresh sprint needs: sim SPRINT.restart, SLIDE.cost) [keenest, wariest]: a dash to cover is still there.
 * - `noise`: a noise this fresh (s) is walked to, and on from.
 * - `behind`: a teammate this close (m) ahead on its way: it walks behind them.
 * - `bumped`: seconds it walks after running into something.
 */
const RUN = { start: 8, keep: 3, bend: 0.45, known: 30, quiet: [2.5, 7], from: [0.75, 0.95], reserve: [0.03, 0.25], noise: 6, behind: 8, bumped: 3 } as const;
/** Pace easing per tick: up (out of a stop or a slow walk) and down (into one). */
const PACE_UP_K = 1 - Math.exp(-TICK_DT / 0.3);
const PACE_DOWN_K = 1 - Math.exp(-TICK_DT / 0.12);
/** Easing in out of a stop, per tick. */
const EASE_IN_K = 1 - Math.exp(-TICK_DT / 0.12);
/** Backing off in a fight: this far off straight back (rad); ground looked for again this often (ticks), this near. */
const BACK_ANGLE = 0.45;
const BACK_CHECK_TICKS = 12;
const GROUND_REACH = { x: 0.5, y: 1.2, z: 0.5 };

/** In front of a ladder's rungs and within their width: a body there goes up as it walks in facing them (sim/movement.ts ladderAt). */
function beforeRungs(l: Ladder, p: Vec3): boolean {
  const dx = p.x - l.pos.x;
  const dz = p.z - l.pos.z;
  const fx = Math.sin(l.yaw);
  const fz = Math.cos(l.yaw);
  return dx * fx + dz * fz > RUNGS_OUT && Math.abs(dx * fz - dz * fx) < l.width / 2 + RUNGS_SIDE;
}

/** Just enough of the forward or back key to climb with (movement.ts: over 0.3; the pace is the same), so that the other key can hold the middle. */
const RUNG_KEY = 0.35;
/**
 * The keys (forward, right) that take a body up a ladder's rungs (`up`: looking towards them) or down them, looking `yaw`, and keep it in their
 * middle: the sideways part of both keys moves it along them (movement.ts), and out of their width it falls.
 */
function rungKeys(l: Ladder, p: Vec3, yaw: number, up: boolean): [number, number] {
  const sin = Math.sin(yaw - l.yaw);
  const cos = Math.cos(yaw - l.yaw);
  const beside = (p.x - l.pos.x) * Math.cos(l.yaw) - (p.z - l.pos.z) * Math.sin(l.yaw);
  // (Looking away from the rungs, walking on climbs down as backing off does.)
  const forward = up || cos > 0.25 ? RUNG_KEY : -RUNG_KEY;
  // (Looking along the wall, neither key sideways: the look's own turning brings it back.)
  return [forward, Math.abs(cos) < 0.1 ? 0 : clamp((clamp(-2 * beside, -0.5, 0.5) - forward * sin) / cos, -1, 1)];
}

/** Easing into a stop: full pace until ARRIVE_EASE m out, down to 0.6 at the spot. */
const ARRIVE_EASE = 1;
function arrivePace(d: number): number {
  return d >= ARRIVE_EASE ? 1 : 0.6 + 0.4 * (d / ARRIVE_EASE);
}

/** Tactical decisions (cover, grenades, mounts) run at about 10 Hz, staggered. */
const DECIDE_TICKS = 6;
/** Pressing a fight (OPT_PRESS): how near it closes in (m), when its gun's own range isn't nearer. */
const PRESS_RANGE = 7;
/** The gun to hold is weighed in full this often (ticks) while nothing it depends on but the distance changes (chooseWeapon). */
const GUN_WEIGH_TICKS = 4;
/** Visibility of crouched and prone targets at range (they are harder to spot). */
const STANCE_SIGHT = [1, 0.8, 0.55] as const;
/**
 * Perception's sight lines: up to SIGHT_SEARCH (nearest first) while looking
 * for a target, SIGHT_TRACK in all once one is found (the rest keep tracking
 * other enemies' reaction times). A clump of 40 enemies in view costs a
 * handful of rays instead of 40.
 */
const SIGHT_SEARCH = 16;
const SIGHT_TRACK = 6;
/** Noticing (notice.ts): the body heights (share of the eye's) its share shown is cast to, besides the eye. */
const BODY_SHARES = [0.7, 0.42] as const;
/** A noise or a round of an enemy's this recent (ticks) gives them away (noticed at once). */
const GAVE_AWAY_TICKS = TICK_RATE / 2;
/** gaveAway's answers: not given away, heard firing quietly (the meter fills fast), given away (noticed at once). */
const GAVE_NONE = 0;
const GAVE_HEARD = 1;
const GAVE_AWAY = 2;
/** A glance at a partly noticed enemy only this far (rad) off the way it goes (or watches). */
const GLIMPSE_LOOK_RAD = (100 * Math.PI) / 180;
/** Mines (docs/BOTS.md, "Mines"): how near (m) an enemy's is seen, and how long (s) it waits at its own side's before shooting it. */
const MINE_SPOT = 15;
/** How likely it is to step out of the cone on hearing an enemy's wail in front of it (hearWails), by difficulty. */
const WAIL_REACT = { easy: 0.3, normal: 0.6, hard: 0.9 } as const;
/** Its reaction to a wail, at most (ticks): the wind-up is only 15. */
const WAIL_DELAY_MAX = 6;
/** Which way out of the cone (rad off the blast's line): sideways, a little away. */
const WAIL_ESCAPE = (65 * Math.PI) / 180;
/** How long it runs out of the cone (s). */
const WAIL_DODGE = 0.7;
/** How often (ticks) it works out again where a shove would leave its target (shoveKills). */
const SHOVE_EVERY = 4;
/** In a fight (someone to shoot at), an enemy's mine in sight takes this long (s) to notice, by difficulty: eyes on the target. */
const MINE_NOTICE = { easy: 1.2, normal: 0.8, hard: 0.5 } as const;
const OWN_MINE_WAIT = 4;
/** A projectile gun pops a mine only from further off than its blast reaches, by this much more (m). */
const POP_SPLASH_MARGIN = 0.5;
/**
 * Gravity Inverters: an enemy closing in this near (m) gets one dropped in its way, INVERTER_DROP m out (it flies about
 * half a second and arms 1.2 s after it lands: a runner 7 m off is about there by then); holding a spot, one laid this far
 * out on the way they'd come.
 */
const INVERTER_CHASED: readonly [number, number] = [7, 14];
const INVERTER_LAY: readonly [number, number] = [4, 6.5];
const INVERTER_DROP = 2.6;
/** A Rewind Mine's: a little further, its reach being 1.5 m. It arms 1 s after it lands. */
const REWIND_DROP = 2.7;
/** Somebody hurt this lately (ticks) isn't laid a Rewind Mine: it would give them back the health they had 3 s ago. */
const REWIND_HURT = TICK_RATE * 3;
/** Rewind Mines a bot has down at most: a third would take up its oldest (Match.takeUpOldest). */
const REWIND_EACH = 2;
/** How far a slide carries it at most (m): SLIDE.boost × its sprint, slowing, for SLIDE.maxSeconds. */
const SLIDE_FAR = 6;

/** A remembered firing spot this fresh (ticks) is worth a grenade (considerGrenade). */
const FIRED_GRENADE_TICKS = TICK_RATE * 10;
/** A remembered firing spot this far off (m) or more is gone round (flankVia), by up to FLANK_SIDE m to one side. */
const FLANK_MIN = 15;
const FLANK_SIDE = 12;
/**
 * Clear shot (BotBrain.clearShot): a round that would strike the world this
 * close to the aim point (m) is a miss at the target (the ground at their
 * feet, the cover they're crouched against), not a shot into something in
 * between; suppression fire may land this close to the spot.
 */
const CLEAR_MARGIN = 1.5;
const SUPPRESS_MARGIN = 3;
/** The check's ray runs this far (rad) under the aim, for the rounds' spread (a rifle's settled cone is about this). */
const CLEAR_UNDER = 0.012;
/** A clear verdict holds this many ticks while the aim and the bot barely move (sustained fire: a ray every few ticks). */
const CLEAR_TTL = 3;
/** After a blocked verdict the bot holds fire this many ticks before asking again (no ray meanwhile). */
const BLOCKED_HOLD = 3;
/**
 * Friendly fire on: a teammate's body counts this far (m) round its middle on the shot line (shoulders and arms), wider
 * by this much per metre out (the rounds' spread and recoil), and this far past a blast's edge.
 */
const ALLY_LINE_RADIUS = 0.7;
const ALLY_LINE_SPREAD = 0.02;
const ALLY_BLAST_PAD = 0.8;
/** How far off a bot marks an airstrike at most (m): about as far as the flare carries on the level (considerAirstrike). */
const STRIKE_THROW = 14;
/** Suppression: fire at the spot an enemy went out of sight for this long (s), only while the rounds reach it. */
const SUPPRESS_SECONDS = 1.5;
/** Support (weaponRole.ts): keeps firing on where an enemy went out of sight this long (s), its lane held. */
const SUPPORT_SUPPRESS_SECONDS = 2.5;
/** Support out of a squad: the chance it takes a covered spot when it could (else it looks again in 10 s), its hold there and its rest after (s). */
const SUPPORT_POST_CHANCE = 0.5;
/**
 * A roaming bot's chance of heading straight for the enemy's side, times this by job: recon half as often (it looks for
 * high ground; never, as first built, cut fighting), assault a little more.
 */
const JOB_PUSH: Record<'recon' | 'support' | 'assault', number> = { recon: 0.5, support: 1, assault: 1.15 };
const SUPPORT_HOLD: readonly [number, number] = [8, 16];
const SUPPORT_REST: readonly [number, number] = [30, 50];
/** Recon by its gun, not a sniper by nature: its hold on a sniper's spot (s). */
const RECON_HOLD: readonly [number, number] = [15, 30];
/**
 * A sniper stays on its spot while it pays (review fix 5): its hold (the 25-50 s drawn, recon by its gun's 15-30 s) is
 * how long it waits with nothing seen, times 0.6 to 1 by how well the spot looks down the enemy's ways (its lanes share),
 * and every enemy it sees from there (in sight, or a fresh sighting or callout in its view) starts that wait again, up to
 * SNIPER_STAY_MAX s on the spot (recon by its gun RECON_STAY_MAX). Shots and kills still move it on (sniper.ts). Before,
 * it left when a fixed 25-50 s ran out, whatever it saw: 27 of 42 holds in the long St. Jasper's match.
 */
const SNIPER_STAY_MAX = 90;
const RECON_STAY_MAX = 50;
/** What counts as an enemy in a sniper spot's view (fix 5): within this angle (rad) of the way it faces, this fresh (s). */
const SNIPER_VIEW = 0.7;
const SNIPER_SEEN_FRESH = 3;
/**
 * The fight read (review fix 10; docs/bots/2026-12-11-fixes3.md section 1): a bot in a fight (a target now or in the
 * last FIGHT_READ_AFTER s) counts, at its own decisions, the enemies it has in sight, teammates within FIGHT_NEAR m,
 * teammates lost (within FIGHT_LOST_NEAR m at one read, dead at a later one, in the last FIGHT_LOST_SECONDS), and
 * whether its gun is nearly dry. Its odds: (teammates near + 1) / (enemies + half the lost + a half when dry).
 * - Backs off to teammates at odds of FIGHT_BACK_ODDS or worse with 2+ enemies, if its caution (selfPreservation × 0.6 +
 *   tacticalAwareness × 0.4 − aggression × 0.3, each 0..1) is FIGHT_CAUTION or more, it has been hurt or lost someone,
 *   and a teammate stands 8 to FIGHT_REFUGE m away on its side of the fight; for FIGHT_BACK_SECONDS at least.
 * - Stands with backup: hurt, at odds of FIGHT_STAND_ODDS or better, it fights on instead of retreating (not a coward,
 *   not under FIGHT_STAND_HEALTH of its health).
 * - Peels off to flank: a squad member with the flanker's traits (tacticalAwareness 55+ and teamLoyalty 55 or less, or
 *   LONE_WOLF), told where its leader's enemy is, goes by a side lane (laneWaypoint) FIGHT_PEEL_CHANCE of the time.
 */
const FIGHT_READ_AFTER = 3;
const FIGHT_NEAR = 20;
const FIGHT_LOST_NEAR = 25;
const FIGHT_LOST_SECONDS = 8;
const FIGHT_BACK_ODDS = 0.5;
const FIGHT_CAUTION = 0.3;
const FIGHT_REFUGE = 40;
const FIGHT_BACK_SECONDS = 2;
const FIGHT_STAND_ODDS = 2;
const FIGHT_STAND_HEALTH = 0.3;
/** One life (BotWorldView.lastLife): hurt from this many times the health it otherwise is, but never above LAST_LIFE_HURT_MOST; a berserker under LAST_LIFE_BERSERK. */
const LAST_LIFE_HURT = 1.5;
const LAST_LIFE_HURT_MOST = 70;
const LAST_LIFE_BERSERK = 25;
/** Doors by hand (BotBrain.handDoorAhead): how far along its way it looks for one, how near its hand must be (m), how much of its body counts, and how soon it presses again. */
export const HAND_AHEAD = 3;
const HAND_REACH = DOOR_USE_REACH - 0.1;
const HAND_BODY = 0.2;
/** Slower than this (m/s) for this long (ticks) with a shut door in reach on its way, the door holds it. */
const HAND_HELD_SPEED = 1;
const HAND_HELD_TICKS = Math.round(TICK_RATE * 0.15);
const HAND_AGAIN_TICKS = Math.round(TICK_RATE / 3);
/** The ways out it looks at (BotBrain.wayOut): how far off (m), and how far round from straight away. */
const WAY_OUT_AT = [10, 18] as const;
const WAY_OUT_TURNS = [0, 0.8, -0.8, 1.4, -1.4] as const;
const WAY_OUT_RAYS = 4;
const WAY_OUT_ASK_TICKS = 60;
const FIGHT_PEEL_CHANCE = 0.5;
/** A tracked enemy perception had no ray to spare for stays tracked this long after it was last confirmed. */
const TRACK_UNCHECKED_TICKS = TICK_RATE / 2;
/**
 * Holding a target through a moment out of sight (docs/BOTS.md, "Holding a target"): how long (s) an enemy it was
 * tracking stays its contact (its target, its state, its reaction) after the last look that saw them: [the shortest,
 * the longest], by the bot's own draw. And the height (share of the eye's) of the second sight line, to the chest,
 * cast only at an enemy it is already tracking whose eye is hidden.
 */
const HOLD_SECONDS = [0.5, 0.8] as const;
/** Long shots (weaponBands.ts fireReach): shot at or hit this lately (ticks), it answers fire past its gun's far end. */
const LONG_PRESSED_TICKS = TICK_RATE * 2;
const CHEST_SHARE = 0.7;
/**
 * A contact back in sight after a look or more without them (held, not lost): the share of its reaction it takes
 * before it fires again (0: at once; 1: as a new sighting of someone it knows, which is what a break cost before).
 * Its reaction to the first sighting is not shortened by this.
 */
const RESIGHT = 0.75;

/** A route a vehicle fits along only part of the way (BotBrain.driveShort): that part, and what the trip costs, the rest on foot. */
interface DriveShort {
  way: Vec3[];
  cost: number;
}

interface Candidate {
  o: CombatantView;
  dx: number;
  dz: number;
  /** Distance (m). */
  d: number;
  score: number;
  checked: boolean;
}
const byScore = (a: Candidate, b: Candidate): number => a.score - b.score || a.o.slot - b.o.slot;

/** The actor IDs in a list of views, worked out once per list (a side's enemies are one list a tick, shared by its bots). */
const slotSets = new WeakMap<readonly CombatantView[], Set<number>>();
function slotsOf(list: readonly CombatantView[]): Set<number> {
  let set = slotSets.get(list);
  if (!set) slotSets.set(list, (set = new Set(list.map((o) => o.slot))));
  return set;
}

interface CornerCheck {
  start: number;
  until: number;
  points: Vec3[];
  /** The corner or doorway being checked. */
  corner: Vec3;
}

interface ThrowPlan {
  yaw: number;
  pitch: number;
  until: number;
  /**
   * Where it comes down, for a grenade whose blast reaches back to the thrower (the holy bomb's 9 m from a 9 m
   * throw): once it's thrown, get clear of it before its fuse (`fuse` s) runs out.
   */
  clear?: Vec3;
  fuse?: number;
}

/**
 * Player Bot brain. Produces a PlayerInput every tick, exactly like a human
 * client, so bots obey the same movement/weapon rules. Layers: perception
 * (staggered, sight and hearing), tactical decisions (~10 Hz: cover, peeking,
 * retreating, grenades, turrets and vehicles), navigation (routes through
 * the map, checking corners and clearing rooms on the way), and human-like
 * aim (aim.ts) with reaction time and trigger discipline.
 */
/** The scored choices' names (choices.ts OPT_*), for the debug view. */
export const OPTION_NAMES = ['goal', 'roam', 'cover', 'retreat', 'pickup', 'chase', 'noise', 'fight', 'post', 'backOff', 'mount', 'regroup', 'press', 'ambush', 'flank'] as const;

/** A bot as the debug view shows it (BotBrain.debugInfo). */
export interface BotDebugInfo {
  state: BotState;
  doing: BotDoing;
  moving: boolean;
  option: string | null;
  scores: Record<string, number>;
  goal: Vec3 | null;
  standIn: Vec3 | null;
  path: Vec3[];
  target: number | null;
  memory: { slot: number; pos: Vec3; tick: number; source: EnemySpot['source'] }[];
  watch: { spot: Vec3; looks: number[]; peek: Vec3 | null } | null;
  vantage: { kind: VantageKind; pos: Vec3; arrived: boolean; parkour: boolean } | null;
  noRoute: { from: Vec3; goal: Vec3 } | null;
  failures: number;
  stuck: number;
  skill: BotDifficulty['id'];
  /** Enemies it is noticing (notice.ts): their meters partly filled (0..1), fullest first. */
  notice: { slot: number; level: number }[];
}

/**
 * Keeping watch on station (keepWatch): the place it stands, until when, the way it faces, and its scan (Phase D item
 * 2): the angles it looks at in turn, since when, how long on each (ticks), and a peek past cover (null: none).
 */
interface WatchPlan {
  spot: Vec3;
  until: number;
  yaw: number;
  looks: number[];
  since: number;
  dwell: number;
  peek: Vec3 | null;
}

/** A bot raises its shield (docs/GUNPLAY_SPEC.md "Shields that block") at a target this close (m); further off it runs. */
export const SHIELD_RAISE_REACH = 25;
/** A bot plants its shield as cover only against a threat further than this (m): closer, it fights with it. */
const PLANT_MIN_RANGE = 8;
/** How long a bot tries to plant its shield (ticks): bringing it up, then pressing Reload. */
const PLANT_TICKS = Math.round(TICK_RATE * 1.5);

export class BotBrain {
  state: BotState = 'roam';
  /** Current path corners, exposed for the debug overlay. */
  path: Vec3[] = [];
  /** Destination of the current path. */
  goal: Vec3 | null = null;
  stuckCount = 0;
  /** What it did on its last think (measuring: BotDoing), and whether it meant to move then. */
  doing: BotDoing = 'roam';
  meantToMove = false;
  /** Route searches that found no way there (measuring). */
  pathFailures = 0;
  /** Route searches for where it was going (followPathNow; measuring), found or not. */
  pathSearches = 0;
  /** Getting out from under a floor's edge on a ladder since this tick (underSlab). */
  private slabAt: number | null = null;
  /** The way to the ladder's wall then, the height of its top, and the last tick it pushed. */
  private slabYaw = 0;
  private slabTop = 0;
  private slabPush = 0;
  /** How high it has got on a ladder's rungs, and since when (underSlab). */
  private rungY = 0;
  private rungTick = 0;
  /** Re-plans held back while on a ladder's rungs (finished the climb first: onLadderLeg). */
  ladderHolds = 0;
  /** Pickups left because a ladder on the way was busy with teammates (ladderBusy; measuring). */
  ladderDetours = 0;
  /** The last search that found no way (measuring: the scorecard's failed-search spots): from where, to where. */
  lastNoRoute: { goal: Vec3; from: Vec3 } | null = null;
  /** Route requests for a goal no route reaches, answered with a stand-in as near it as a route gets (measuring). */
  standIns = 0;
  /**
   * The goal it last asked for can't be reached from where it is (NavWorld.standIn): where it heads instead, as
   * near the goal as a route gets. Null when the route is to the goal itself.
   */
  private standIn: Vec3 | null = null;
  /** The last followPathTo found no route (or was backing off asking again) rather than arriving. */
  private pathMiss = false;
  /** The pickup it last set out for (the same object as roamGoal while it still goes for it). */
  private pickupAt: Vec3 | null = null;
  /** Its side's claim on the pickup it goes for (fix 4): the pickup's id and the goal object it was made for. */
  private claimed: { id: string; at: Vec3 } | null = null;
  /** The tick it was first alive in this life (-1: dead); with lastTargetTick, how long it has been quiet (PICKUP_REACH_QUIET). */
  private lifeTick = -1;
  /** Keeping watch on station (keepWatch): the place it stands, until when, and the way it faces. */
  private watch: WatchPlan | null = null;
  /** In a seat at the last think (the transport plane, a flyer), and out of one in the air with no canopy yet. */
  private seated = false;
  private bailedOut = false;
  /** Where its order goal was at the last think (does it move?). */
  private readonly lastOrder: Vec3 = { x: 1e9, y: 0, z: 1e9 };
  /** Getting off a cut-off patch of navmesh (planEscape), or up a ledge onto it (`up`): the place across, the goal it is for, until when it tries. */
  private escape: { across: Vec3; goal: Vec3; until: number; up?: boolean } | null = null;
  /** Places across it tried and couldn't get to, left alone for a while. */
  private readonly failedCrossings: { at: Vec3; until: number }[] = [];
  /**
   * On a parkour link of its route (nav/parkour.ts: a drop, a gap jump, a jump up): the link, the route and corner it
   * was found at, when it started on it, whether it has been at it, and when it jumped (-1: not yet) or went over the edge
   * (a drop).
   */
  private link: { l: ParkourLink; path: Vec3[]; index: number; since: number; on: boolean; jumped: number; left: number; back?: boolean } | null = null;
  /** Going round a still hull (hulls.ts): the corner, till when it stands before a fresh look, and the side kept for that hull. */
  private hullPass: (HullPass & { until: number }) | null = null;
  private hullSide: { index: number; side: number; until: number } | null = null;
  /** No still hull in the way: not looked for again till this tick. */
  private hullFreeUntil = 0;
  /** Hulls walked round (bot-report). */
  hullDetours = 0;
  /** Steps held back from a hole where a floor had given way (holeAhead), this match. */
  holeStops = 0;
  /** Parkour moves it made, by kind, and gave up on (measuring: bot-report). */
  readonly parkourDone: Record<ParkourKind, number> = { drop: 0, gap: 0, up: 0 };
  parkourGaveUp = 0;
  /** The link it is held up at: for how many ticks in all, and when last (parkourMove; kept between routes until it goes). */
  private linkClock: { l: ParkourLink; held: number; at: number } | null = null;
  /** The navmesh's goneVersion its route was planned against. */
  private goneSeen = 0;
  parkourMissed = 0;
  /** On a parkour link (the match has it think every tick until it lands: the jump is timed to the tick). */
  get parkouring(): boolean {
    return this.link !== null;
  }
  /** Last hop on a crossing. */
  private hopAt = -Infinity;
  /** Where and when it last stood on the ground (a jump pad's takeoff: watchPadFlight). */
  private lastGround: { pos: Vec3; tick: number } | null = null;
  /** Off the ground, out of a pad's flight: where it was at the last decision, and whether it was coming down (watchPadFlight). */
  private lastAir: { pos: Vec3; falling: boolean } | null = null;
  /** Thrown by a jump pad, since this tick: no steering till it lands. */
  private padFlight: { tick: number } | null = null;
  /** Pad flights, and landings off its route that it planned again from (bot-report). */
  padFlights = 0;
  padReplans = 0;
  /** The hop across (planEscape) is up a ledge higher than a jump clears: the legs tuck up in the air till it lands. */
  private tuckHop = false;
  /** The ladder it hops onto over the rail at its head (railAtHead), until its rungs have it or it stands again. */
  private headHop: Ladder | null = null;
  /** The way it takes to a far objective (orderTarget): the goal it was picked for and the waypoint (null: straight). */
  private lane: { goal: Vec3; via: Vec3 | null; c?: Corridor; side?: number } | null = null;
  /** Side-lane trips that took a corridor of the side's trip by its vias (orderTarget; bot-report). */
  laneCorridors = 0;
  /**
   * Route variety: the corridor it goes by to a far goal (its group's, its squad's, or the cheapest of its side's trip:
   * teamBrain.ts), the goal it is for, whether it has been by the corridor's via yet, and when it last went by it.
   */
  private route: { c: Corridor; goal: Vec3; next: number; used: number } | null = null;
  /** A corridor picked with its roaming goal (toward the enemy's side), for that goal only. */
  private roamRoute: { c: Corridor; goal: Vec3 } | null = null;
  /** A few steps aside after getting stuck on the same spot again and again (planSidestep). */
  private sidestep: { pos: Vec3; until: number; mine?: boolean; down?: boolean } | null = null;
  /** Places where it jammed again and again, closed to it alone for JAM_SHUT s (closePlace). */
  private jams: (Disc & { until: number })[] = [];
  /** Waiting for a lift since (-1: not waiting), and until when routes keep off lifts after waiting too long. */
  private liftWaitSince = -1;
  private offLiftsUntil = -Infinity;

  private seq = 0;
  private readonly rng: () => number;
  /**
   * Moving like people (docs/BOTS.md): its own stream for the turn controller, glances and pacing, so the other
   * streams' draws stay as they were.
   */
  private readonly moveRng: () => number;
  /** How it turns its view (bots/turn.ts): a spring-damper with this tier's peak speed and acceleration. */
  private readonly turner: TurnController;
  /** Corners taken with a lookahead (roundCorner; measuring), and the last one counted. */
  cornersRounded = 0;
  private roundCounted: Vec3 | null = null;
  /** Corner rounding (roundCorner): the corner the lookahead was checked for, until when, and its share that fits (0: none). */
  private roundAt: Vec3 | null = null;
  private roundUntil = 0;
  private roundR = 0;
  /** This tick's pace along its route (followPathNow): easing into a stop, slowing for a sharp turn (1: full). */
  private pathPace = 1;
  /** Its pace, eased (a continuous moveScale), its own walking pace, and its speed envelope out of a stop (0..1). */
  private pace = 1;
  private readonly ownPace: number;
  private ease = 0;
  /** Out of any fight this tick (no target, not under fire, not in cover or retreating): pace and speed are eased. */
  private calm = true;
  /**
   * Glances (glanceAt): where it is glancing now (absolute yaw, or an offset from the way it looks when `glanceAbs` is
   * false), its pitch offset, until when, and when the next comes. Its own beat for periodic things (`phase`, ticks;
   * `beat`, 0..2), seeded, so no two bots keep the same time.
   */
  private glanceYaw = 0;
  private glancePitch = 0;
  private glanceAbs = false;
  private glanceUntil = 0;
  private glanceNext = 0;
  /** The small shift of the eyes between glances (rad off the way it looks), and when the next comes. */
  private microYaw = 0;
  private microNext = 0;
  /** On stairs (lookAlongPath): where it was at its last look along the path and that tick, and until when it counts as on stairs. */
  private stairY = NaN;
  private stairX = NaN;
  private stairZ = NaN;
  private stairTick = -1;
  private stairUntil = -1;
  /** The way it has been going on stairs (yaw, from its own steps), or NaN while it has hardly moved. */
  private stairWay = NaN;
  /** Going down (its last flight, or the corner it heads for, below it): only then do corner checks stand down. */
  private stairDown = false;
  private readonly phase: number;
  private readonly beat: number;
  /** Backing off: the side it backs off to (-1 left, +1 right, 0 straight back, 2 no ground behind: it holds), the last tick it did, the next ground check. */
  private backDir = 1;
  private backTick = -Infinity;
  private backCheck = 0;
  /** It sprinted last tick: kept through turns up to SPRINT_KEEP_RAD (it starts only within SPRINT_START_RAD). */
  private sprintKept = false;
  /** On a run between fights (travelRun): kept until the leg, its stamina or the quiet runs out. */
  private running = false;
  /** Its own share of how keen it is to run (0..1, a stream of its own: the others stay as they were). */
  private readonly runDraw: number;
  /** An enemy's remembered spot near by (travelRun's check, every few ticks): the answer, and when it was asked. */
  private runNear = false;
  private runNearAt = -Infinity;
  /** Running and getting nowhere (something in its way): for how many ticks, and no run again until then. */
  private runSlow = 0;
  private noRunUntil = 0;
  /** Ticks it ran between fights (measuring, tests). */
  runTicks = 0;
  /** The tick being thought (or steered): the turn controller's clock. */
  private nowTick = 0;
  private readonly aim: AimModel;
  private readonly memory = new MapMemory();
  /** The fire mode chosen for each weapon with modes (by id; bots/fireModePick.ts). */
  private readonly fireModes = new Map<string, number>();
  /**
   * What it remembers of its enemies (Phase D item 1, memory.ts): where each was seen, where shots came from, noises
   * and teammates' callouts, for its skill's `memorySeconds`. Kept across lives (a player remembers where they died).
   */
  readonly enemies = new EnemyMemory();
  /**
   * Noticing over time (notice.ts; docs/BOTS.md, "Noticing"): a meter per enemy that fills while they are in sight; a
   * new contact counts (target, reaction, callouts) only once it is full. Kept across lives, like `enemies`.
   */
  readonly notice = new NoticeMeter();
  /** Whether it notices over time (Player Bots; NPCs (campaign, encounters, the horde) see at once, as before). */
  private readonly noticing: boolean;
  /** A partly noticed enemy it glances at ("huh?"): where, and when last seen there. */
  private glimpse: { pos: Vec3; tick: number; slot: number; level: number } | null = null;
  /** A short look at a partly noticed enemy's spot (investigate, notice.ts NOTICE.check): the `heard` it set, and when it may set another. */
  private checkHeard: { pos: Vec3; tick: number } | null = null;
  private nextCheck = 0;
  /** A sight line's end for the share shown (scratch). */
  private readonly bodyTo = { x: 0, y: 0, z: 0 };
  /** Its skill tier's choices (reaction spread, decision noise, scan dwell): a stream of its own, so the others stay as they were. */
  private readonly skillRng: () => number;
  /** When it has reacted to each enemy in sight (the tick: its skill's reaction for that sighting; reactAfter). */
  private readonly reactAt = new Map<number, number>();
  /** Back in sight after a moment held out of sight: when it may fire at each again (RESIGHT). */
  private readonly refireAt = new Map<number, number>();
  /** The last tick it read its side's callouts. */
  private calloutsRead = -1;
  private targetSlot: number | null = null;
  /**
   * Its target, out of sight for a moment (Holding a target): them as last seen, where they were then. While it is
   * set the bot fights on as it was (state, cover, spacing) against this, looks at where they were and holds its
   * fire: it never reads where they are now. Null: its target is in sight, or it has none.
   */
  private unseen: CombatantView | null = null;
  /** How long (ticks) it holds a contact out of sight: its own draw of HOLD_SECONDS. */
  private readonly holdTicks: number;
  /** Looks that kept a contact out of sight, and second sight lines (to the chest) cast and clear (measuring, tests). */
  heldLooks = 0;
  chestRays = 0;
  chestSeen = 0;
  private visibleSince = new Map<number, number>();
  /** Last tick each enemy in visibleSince was confirmed in sight. */
  private readonly confirmed = new Map<number, number>();
  /** Last tick each enemy was a candidate that perception did not cast a ray to. */
  private readonly unchecked = new Map<number, number>();
  /** Scratch for perception (no allocations per look). */
  private readonly pool: Candidate[] = [];
  private readonly live: Candidate[] = [];
  private readonly eyeAt = { x: 0, y: 0, z: 0 };
  private readonly eyeTo = { x: 0, y: 0, z: 0 };
  /** Scratch for grid queries (perception, keeping apart). */
  private readonly nearScratch: CombatantView[] = [];
  /** Last tick perception ran (a steering tick may have run it before a full think). */
  private lastPerceiveTick = -1;
  private lastKnown: { pos: Vec3; tick: number } | null = null;
  /** Whose spot `lastKnown` is (-1: nobody known, a squadmate's alert). */
  private lastKnownSlot = -1;
  /** One life: the enemy it last saw was nearly down. */
  private lostWounded = false;
  /** One life: where the next look for a way out begins (WAY_OUT_AT by WAY_OUT_TURNS), and the tick from which it may ask again. */
  private wayOutNext = 0;
  private wayOutAsk = 0;
  private noteLost(view: BotWorldView, t: CombatantView): void {
    this.lostWounded = !!view.lastLife && t.health + t.armor <= PRESS_WEAK;
  }
  /** The enemy it has the last place of is in plain view (it may not have taken them in yet: decideNow), so not lost. */
  private get inView(): boolean {
    return this.targetSlot !== null && this.targetSlot === this.lastKnownSlot && this.unseen === null;
  }
  /**
   * Its target just died (docs/BOTS.md, "After a kill"): the moment it takes that in, a beat of its own (by its skill
   * tier and its own draw, 0.2-1.2 s), so a crowd that shot one player down doesn't all turn, stop and crouch as one.
   */
  private afterKill: { slot: number; pos: Vec3; at: number } | null = null;
  /** What it does once it has taken a kill in, when not off after another enemy: hold its own sector, or regroup on a teammate. */
  private fallback: { kind: 'hold' | 'regroup'; until: number; pos: Vec3; yaw: number } | null = null;
  /** Its own stream for after a kill (the other streams' choices stay as they were by seed). */
  private readonly lossRng: () => number;
  /** Its use of the EMP Pulse Disruptor (empUse.ts). */
  readonly emp: EmpUse;
  /** A noise worth checking out. */
  private heard: { pos: Vec3; tick: number } | null = null;
  /**
   * High ground it picked to go up to (fix 6: an upper floor or a roof over the fight, RegionMap.perch): once there it
   * keeps watch from it for a short spell (`hold` ticks) before its next goal; a fight takes over as anywhere.
   */
  private perch: { pos: Vec3; arrived: number; hold: number } | null = null;
  /** A gun close enough to fetch before going on (set while deciding). */
  private gunNearby: Vec3 | null = null;
  /** A noise or sighting we couldn't get to: noises near it are ignored for a while. */
  private unreachable: { pos: Vec3; until: number } | null = null;
  /** Closest we have come to the current chase/investigate goal, and when. */
  private headway: { goal: Vec3; best: number; tick: number } | null = null;
  private pathIndex = 0;
  /** Came out of a portal since the path was last followed: the portal leg is done. */
  private portalled = false;
  private roamGoal: Vec3 | null = null;
  private via: Vec3 | null = null;
  private lastPathTick = -Infinity;
  /** The last goal no path led to, from where, and until when not to ask again (doubling with each failure in a row). */
  private noPath: { goal: Vec3; from: Vec3; until: number } | null = null;
  /** Shut in: no way to `goal` from `from` but through a shut door (shutInFor). Good till `until`, while the doors stay as they are (`doors`). */
  private shutIn: { goal: Vec3; from: Vec3; until: number; doors: string } | null = null;
  private pathFails = 0;
  private strafeDir = 1;
  private nextStrafeFlip = 0;
  /** When the current strafe run started, and the last tick spent strafing. */
  private strafeStart = -Infinity;
  private lastStrafeTick = -Infinity;
  /** Strafing (with hysteresis on the distance band). */
  private strafing = false;
  /** Fighting in the open: closing in, holding, or backing off (with hysteresis on the range). */
  private spacing: 'close' | 'hold' | 'back' = 'hold';
  /** Where a retreat is headed, kept for a while so the bot runs one way. */
  private retreatGoal: { pos: Vec3; until: number } | null = null;
  /** Retreating: sprint away (run) or back off shooting, committed for a moment. */
  private retreatMode: { run: boolean; until: number } | null = null;
  /** Smoothed movement intent in world space (inputs ease in and out rather than snapping). */
  private moveX = 0;
  private moveZ = 0;
  private nextHop = 0;
  private yaw = 0;
  private pitch = 0;
  private stuckCheck: { tick: number; pos: Vec3 } | null = null;
  /** Stuck checks in a row in which it pushed and moved under UNWEDGE_STILL_M (planUnwedge). */
  private frozenWindows = 0;
  /** Stepping off a floor that gives way (offGiveWay): which, where to, and until when it tries. */
  private stepOff: { from: GiveWayFloor; to: Vec3; until: number } | null = null;
  /** The floor that gives way it is on (offGiveWay), and since when. */
  private onGiveWay: { floor: GiveWayFloor; since: number } | null = null;
  /**
   * Held where it stands while it pushes (on a slab's side edge, say): straight ways to try in turn, the way back from
   * its push first, until one moves it UNWEDGE_CLEAR_M; then its route is planned again (planUnwedge, unwedgeYaw).
   */
  private unwedge: { from: Vec3; yaws: number[]; i: number; tryAt: number; tryPos: Vec3; until: number } | null = null;
  /**
   * The route goes under a low roof (NavWorld.lastLow: a tall body with no way round, or a goal under one): it crouches
   * where there's no room to stand (mustDuck). Off on every other route, so a tall body never ducks on its way
   * anywhere a way round exists.
   */
  private lowRoute = false;
  /** Ducking under something too low for its body, until then (mustDuck). */
  private duckUntil = -Infinity;
  /** Ticks this bot spent ducking under a low roof (measuring: how rare the fallback is). */
  duckTicks = 0;
  private jumpNext = false;
  /** Up for air, till it has most of it back (upForAir). */
  private gasping = false;
  /** Out of its depth on foot last tick (outOfDepth). */
  private afloat = false;
  /** The dry place it makes for while it fights out of its depth (wayAshore; null: none), and until when. */
  private ashore: { to: Vec3 | null; until: number } | null = null;
  private lastPos: Vec3 | null = null;
  /** The tick of the previous think (big matches skip some ticks for bots with nobody to fight). */
  private lastThinkTick = 0;
  private speed = 0;
  private lastHealth = 100;
  private hurtTick = -Infinity;
  /** When it last fired from a seat (thinkMounted: a rider who ducks stays up while shooting). */
  private rideFiredTick = -Infinity;
  private underFireTick = -Infinity;
  private threatFrom: Vec3 | null = null;
  // Cover and peeking.
  private cover: CoverSpot | null = null;
  /**
   * Slide and peek (sim/moves.ts): a peek round tall cover leans out (`leanSide`, pressed on `leanTick`); a sprint into
   * cover under fire may end in a slide (crouch held until `slideUntil`; one try per cover spot, `slidFor`).
   */
  private leanSide: -1 | 1 = 1;
  private leanTick = -1;
  private slideUntil = -1;
  private slidFor: CoverSpot | null = null;
  private nextCoverSearch = 0;
  /**
   * Planting a shield as cover (a `deploy` weapon, the Riot Shield: docs/GUNPLAY_SPEC.md, "A planted shield"): wanting
   * cover with none found, it brings the shield up and presses Reload until `plantUntil`, then hides behind it from `plantThreat`.
   */
  private plantUntil = -1;
  private plantThreat: Vec3 | null = null;
  private peekPhase: 'hide' | 'peek' = 'hide';
  private phaseUntil = 0;
  private peeks = 0;
  // Corners and rooms.
  private pie: CornerCheck | null = null;
  /** After a corner check: sweep the room once through (points empty until past the corner). */
  private clearing: { corner: Vec3; yaw: number; points: Vec3[]; start: number; until: number } | null = null;
  private readonly checked = new Map<string, number>();
  private scanUntil = 0;
  private scanYaw = 0;
  // Grenades.
  private throwPlan: ThrowPlan | null = null;
  private nextThrow = 0;
  // Mines (docs/BOTS.md, "Mines").
  /** Enemy mines it has seen (by id): stepped round like its own side's. */
  private readonly knownMines = new Set<number>();
  /** Enemy mines in sight during a fight, not noticed yet: the tick each came into sight (MINE_NOTICE). */
  private readonly sightedMines = new Map<number, number>();
  /** A mine in its way it means to shoot (popMine), and since when it has waited at one of its own side's. */
  private popPlan: { id: number; pos: Vec3; until: number } | null = null;
  private blockedSince = -1;
  /** The enemy it fights: how far off last time it decided (closing in: considerInverter). */
  private chase: { slot: number; dist: number; tick: number } | null = null;
  /** Gravity Inverters laid, and mines shot out of its way (measuring). */
  invertersLaid = 0;
  rewindsLaid = 0;
  minesPopped = 0;
  private popFired = false;
  // Turrets and vehicles.
  /** The mount it is going for; `spot`: where it walks to board (just off the hull), worked out where the mount stood at `spotOf`. */
  private mountPlan: { index: number; until: number; drive: boolean; ride?: boolean; spot?: Vec3; spotOf?: Vec3 } | null = null;
  /**
   * A vehicle it means to drive, its route's fit still being checked (fix 8: a few hundred physics calls a tick, the
   * match's FitCheck budget, instead of all of it in one tick): which, where it stood, the goal, and until when.
   * Meanwhile it carries on as it was.
   */
  private fitCheck: { check: FitCheck; index: number; at: Vec3; goal: Vec3; route: Vec3[]; gone: number; until: number } | null = null;
  /**
   * Boarding's fit check that passed (fitCheck): the vehicle, where it stood, the goal, the route it checked (to its
   * end), the ground then (NavWorld.goneVersion) and when. At the wheel, the first route is taken on it without a check
   * of its own when it is the same route (GPT audit S04: thinkMounted's entry), else checked over ticks while it holds.
   */
  private boardedFit: { index: number; at: Vec3; goal: Vec3; route: Vec3[]; line?: Vec3[]; gone: number; tick: number } | null = null;
  /**
   * What stood in the way of the vehicle it means to drive, or drives (FitCheck.shut, bumpedInto): its ways keep off it
   * (driveWay). `r0`: by how much at first; `of`: the parked vehicle that is (its index); `tries`: the ways round that came of the check under way.
   */
  private narrow: { index: number; discs: { pos: Vec3; r: number; r0: number; of?: number }[]; tries: number } | null = null;
  /** At the wheel: how far (`at`) it can drive towards the goal `of`, the rest on foot (driveShort). */
  private driveEnd: { at: Vec3; of: Vec3 } | null = null;
  /** No road is followed before this tick: one led it into something. */
  private offRoad = 0;
  /**
   * At the wheel, a new route's fit still being checked (GPT audit S04: over ticks on the tick's fit allowance, as
   * boarding's fitCheck, instead of thousands of rays and boxes in one tick). At a refresh it keeps to the route it has
   * meanwhile and takes `next` only once it is known to fit; at `entry` (no route yet) it holds still till the check
   * ends. Dropped on a new route search (a new goal, the next
   * refresh), another vehicle or seat, ground gone (`gone`: NavWorld.goneVersion), having moved far from `at`, or `until`.
   * `short`: the best of the routes so far that fit only part of the way (driveShort). `other`: the way just found, while the one
   * it is on is looked at first.
   */
  private mountedFit: { check: FitCheck; mount: number; next: Vec3[]; goal: Vec3; resupply: Vec3 | null; at: Vec3; gone: number; until: number; entry: boolean; short?: DriveShort | null; other?: Vec3[] | null } | null = null;
  /** Riding with a teammate: when the driver left (or the vehicle stopped), and how long before getting out. */
  private rideIdleSince = -Infinity;
  private noDriverSince = -Infinity;
  private bailDelay = 0;
  private drive: DriveState = freshDrive();
  private mountedSince = 0;
  private lastTargetTick = -Infinity;
  private useLatch = false;
  private lastUseTick = -Infinity;
  /** Vehicles (by mount index) this bot got stuck in, and until when it leaves them alone. */
  private readonly avoidMounts = new Map<number, number>();
  /** How many times it has given up on each mount (by index): each time it leaves it alone twice as long (avoidSeconds). */
  private readonly giveUps = new Map<number, number>();
  /** Use pressed beside the mount it was going for (and when): still not in it BOARD_CHECK_TICKS later, that boarding failed. */
  private boardTry: { index: number; tick: number } | null = null;
  /** Failed boardings per mount since it last got in one: at MAX_BOARD_FAILS it gives up on that one. */
  private readonly boardFails = new Map<number, number>();
  /** Boardings so far (bot-report): use pressed for a planned mount, those that failed, mounts given up on, and plans for one it had given up on before (`back`). */
  readonly boarding = { tries: 0, failed: 0, gaveUp: 0, back: 0 };
  /**
   * At the wheel of a sealed vehicle (a tank; bot-report): drives taken, back-outs (stuck recoveries), drives given up
   * as stuck, bail-outs with it about to blow, and drives to an ammo pickup for shells.
   */
  readonly tankLog = { drives: 0, backOuts: 0, stuck: 0, bails: 0, resupply: 0, stuckAt: [] as [number, number, number][] };
  private tankUnstick = 0;
  private tankResupply = false;
  /** Ammo pickups (by "x,z") a vehicle's route didn't fit, till the tick given (resupplyFor passes them over). */
  private readonly ammoSkip = new Map<string, number>();
  private readonly skipMount = (m: MountView): boolean => (this.avoidMounts.get(m.index) ?? -Infinity) > this.lastThinkTick;
  /** Riding with a bot at the wheel: is it getting anywhere? */
  private riderHeadway: Headway = { pos: null, tick: 0 };
  /** Driving: how far the route still was when the current progress window opened, and when. */
  private driveLeft = { left: Infinity, tick: 0 };
  /** The target's mount, when it is in one (refreshed each think). */
  private targetMount: MountView | null = null;
  /** Last tick an enemy in a vehicle was in sight (launchers are worth fetching for a while after). */
  private vehicleSeenTick = -Infinity;
  /** Last tick an enemy-crewed armoured vehicle (a tank) was about (watchArmour), and which. */
  private armourSeenTick = -Infinity;
  private armourMount: MountView | null = null;
  /** Getting out of an enemy vehicle's way: which way, until when, and whether to sprint. */
  private dodge: { yaw: number; until: number; sprint: boolean } | null = null;
  /** The vehicle bearing down (mount index), when it was first noticed, and whether this bot reacts to it at all this time. */
  private roadkill: { index: number; since: number; notice: boolean } | null = null;
  /** Going to press a button that opens a door in the way. */
  private pressPlan: { stand: Vec3; face: Vec3; until: number; door: Aabb } | null = null;
  private pressedAt = -Infinity;
  /** The door the last press was for, and doors whose buttons didn't open them for us (left alone a while). */
  private pressedDoor: Aabb | null = null;
  private readonly noPress: { door: Aabb; until: number }[] = [];
  /** Waiting for or riding a lift: stand still this tick. */
  private holdStill = false;
  /** Standing where a zipline on the route is grabbed: press E this tick. */
  private zipPress = false;
  /** Last tick's act was aiming and shooting at the target (nothing else on): steer() can stand in for a think. */
  private steerable = false;
  /** Route variety and roles (seeded per bot): a stream of its own, so the bot's other choices stay as they were. */
  private readonly routeRng: () => number;
  /**
   * Holding a vantage spot (camper and sniper roles, director.ts): which spot,
   * when it got there (-1: on the way), how long it holds once there, until when.
   */
  private post: {
    board: VantageBoard;
    spot: number;
    kind: VantageKind;
    arrived: number;
    hold: number;
    until: number;
    shots: number;
    moving: boolean;
    support?: boolean;
    /** A sniper's (fix 5): when it last saw an enemy from the spot, its wait with nothing seen and its most on it (ticks); done after a kill. */
    seen?: number;
    quiet?: number;
    most?: number;
    done?: boolean;
  } | null = null;
  /**
   * How much its routes keep out of open ground (NavWorld.findPath `open`; Phase B item 6): Tactical bots the most,
   * Arena bots not at all, the rest a little.
   */
  private get coverRoutes(): number {
    return this.arena ? 0 : this.methodical ? 2 : 1;
  }

  /** Bounding (boundPhase): this half moving from cover to cover, or covering; null when not bounding. */
  private bound: 'move' | 'cover' | null = null;
  /**
   * Covering fire (Fireteams Part 2): a squad's covering half keeps firing at where its enemy went out of sight, from
   * its cover, while the other half moves, until this tick; and the ticks it fired so (measuring).
   */
  private coverFireUntil = -1;
  coverShots = 0;

  /** Where its last vantage spot was (a sniper moves on somewhere else, not back the way it came). */
  private prevSpot: Vec3 | null = null;
  /** Snipers: shots held for a better one, and spots left after a shot or two or for being spotted (measuring). */
  heldShots = 0;
  relocations = 0;
  private nextPost = 0;
  private lastSpot = -1;
  /** Recent stuck recoveries (when and where), to notice being stuck in a loop. */
  private readonly stuckLog: { tick: number; x: number; z: number }[] = [];
  /** Times it gave up on a goal it kept getting stuck on (debug and bench). */
  stuckLoops = 0;
  /** A goal it kept getting stuck on: left alone until then. */
  private avoid: { pos: Vec3; until: number } | null = null;
  /**
   * Pickups this bot got stuck going for (stuck three times by the same spot): left alone for
   * PICKUP_GIVE_UP_SECONDS, across respawns (a bot spawns by the same unreachable item again). Without it the
   * pickup check every 2 s sent it straight back, and whole squads stood at their spawn walking into a wall.
   */
  private readonly lostPickups: { pos: Vec3; until: number }[] = [];
  /** The squad goal last taken on (a new one replaces the bot's own goal). */
  private squadGoal: Vec3 | null = null;
  /** Shared news on its way to this bot (fix 3): a squad goal, a director alert, a shot heard, each due at `at`. */
  private squadNews: { goal: Vec3; at: number } | null = null;
  private alertNews: { pos: Vec3; tick: number; at: number } | null = null;
  private heardNews: { pos: Vec3; tick: number; at: number } | null = null;
  /** Its own lean in taking news in (0 quick .. 1 slow), drawn once (fix 3). */
  private readonly newsBias: number;
  /** Draws for news delays, route refreshes and leader reads (its own, so the other draws stay as they were). */
  private readonly newsRng: () => number;
  /** Its own read of its squad's leader (fix 2): where, whose, and when it reads again. */
  private leaderAt: Vec3 | null = null;
  private leaderOf = -1;
  private leaderNext = -Infinity;
  /** Ticks after a route search before a moving goal's route is refreshed (PATH_REFRESH_TICKS ± jitter, drawn per search). */
  private refreshAfter = PATH_REFRESH_TICKS;
  /** Catching up with its squad's leader. */
  private regrouping = false;
  /**
   * Its job by what it carries (weaponRole.ts: recon, support, assault), where the match hands out jobs (BotPlan.arms):
   * a picked-up gun changes it after the bot's own delay. `jobFresh`: a new life, its loadout's job taken at once.
   */
  readonly jobs: JobClock;
  private jobFresh = true;

  /** The personality it plays now (playAs: Roulette's body each life), and the one it was made with. */
  profile: BotProfile;
  readonly baseProfile: BotProfile;

  constructor(
    readonly slot: number,
    profile: BotProfile,
    readonly difficulty: BotDifficulty,
    seed: number,
  ) {
    this.profile = profile;
    this.baseProfile = profile;
    this.rng = createRng(seed * 7919 + slot);
    this.routeRng = createRng((seed * 104729 + slot * 7919 + 17) >>> 0);
    this.skillRng = createRng((seed * 15485863 + slot * 31337 + 101) >>> 0);
    this.lossRng = createRng((seed * 1299709 + slot * 65537 + 211) >>> 0);
    this.moveRng = createRng((seed * 2750159 + slot * 92821 + 307) >>> 0);
    this.newsRng = createRng((seed * 433494437 + slot * 2654435761 + 503) >>> 0);
    this.newsBias = this.newsRng();
    this.runDraw = createRng((seed * 86028121 + slot * 15331 + 601) >>> 0)();
    this.emp = new EmpUse((seed * 122949823 + slot * 50331653 + 701) >>> 0);
    this.holdTicks = Math.round(TICK_RATE * (HOLD_SECONDS[0] + (HOLD_SECONDS[1] - HOLD_SECONDS[0]) * createRng((seed * 49979687 + slot * 27644437 + 701) >>> 0)()));
    // (Its own draw, so every other stream stays as it was.)
    this.jobs = new JobClock(createRng((seed * 160481183 + slot * 40503 + 709) >>> 0)());
    this.turner = new TurnController(turnSkillFrom(difficulty.turn, difficulty.turnRateRadPerSec), this.moveRng);
    this.ownPace = 0.95 + this.moveRng() * 0.05;
    this.phase = Math.floor(this.moveRng() * TICK_RATE * 60);
    this.beat = Math.floor(this.moveRng() * 3);
    this.aim = new AimModel(this.rng, difficulty, profile, createRng((seed * 3367900 + slot * 48611 + 409) >>> 0));
    this.clearCheck = () => this.clearShot();
    this.noticing = !hasTag(profile, 'NPC');
    this.choice = { me: { x: 0, y: 0, z: 0 }, goal: null, profile, hurt: false, lowAmmo: false, cover: false, retreating: false, pickup: -Infinity, post: -Infinity, lost: null, noise: null, posted: false };
  }

  /**
   * Play another personality from now (Roulette: the body dealt this life; docs/BOT_AI_PLAN.md Phase B, "bots play to
   * their body"): its choices, ranges and tags. Its aim stays its own.
   */
  playAs(profile: BotProfile): void {
    this.profile = profile;
    this.choice.profile = profile;
  }

  /** Enemy currently targeted (actor ID), if any. */
  get target(): number | null {
    return this.targetSlot;
  }

  /** Where an enemy was last seen, and when. */
  get lastSeen(): { pos: Vec3; tick: number } | null {
    return this.lastKnown;
  }

  /** The cover spot the bot is using, if any (debug and tests). */
  get coverSpot(): CoverSpot | null {
    return this.cover;
  }

  /**
   * A squadmate saw an enemy here: go and look, unless already fighting. It reaches the bot after its own news delay
   * (fix 3: taken in at its next think from `at`), not on the director's tick with the rest of the squad.
   */
  alert(pos: Vec3, tick: number): void {
    if (this.targetSlot !== null) return;
    const n = this.alertNews;
    if (n) {
      // Already on its way: the newer spot, at the time already drawn.
      n.pos = { ...pos };
      n.tick = tick;
      return;
    }
    this.alertNews = { pos: { ...pos }, tick, at: tick + this.newsTicks(tick, this.alertSlowness(tick)) };
  }

  /** News due by now taken in (fix 3): the director's alert, a shot heard. */
  private takeNews(tick: number): void {
    const a = this.alertNews;
    if (a && tick >= a.at) {
      this.alertNews = null;
      if (this.targetSlot === null && !(this.lastKnown && this.lastKnown.tick >= a.tick)) {
        this.lastKnown = { pos: a.pos, tick: a.tick };
        this.lastKnownSlot = -1;
        // A flanker by its traits peels off by a side lane about half the time (fix 10; worked out in the chase).
        this.flank = BOT_SWITCHES.fightRead && this.flanker && this.routeRng() < FIGHT_PEEL_CHANCE ? { tick: a.tick, via: undefined } : null;
      }
    }
    const h = this.heardNews;
    if (h && tick >= h.at) {
      this.heardNews = null;
      if (!this.heard || h.tick > this.heard.tick + TICK_RATE) {
        this.heard = { pos: h.pos, tick: h.tick };
        this.enemies.note(-1, h.pos, h.tick, 'heard');
      }
    }
  }

  /**
   * An enemy in sight, for its plans (fix 3): one it has only just seen changes them when it has reacted to them (its own
   * reaction for that sighting, by its tier and a draw: reactAfter), not on the tick it first saw them with everyone
   * else who did. Its aim turns at once and it fires when reacted, as before. At once when the enemy is a threat already:
   * it was shot at or hurt lately (`threatened`), they are close, or they are looking its way.
   */
  private takenIn(view: Pick<BotWorldView, 'tick' | 'self'>, target: CombatantView, threatened: boolean): boolean {
    return threatened || this.reacted(view, target) || horizontalDistance(view.self.pos, target.pos) <= NOTICE_CLOSE || facingOf(target, view.self.pos) >= SPOTTED_FACING;
  }

  /** A squad's new goal (fix 3): whether it has reached this member yet (the delay starts when it first sees it). */
  private squadNewsDue(tick: number, goal: Vec3): boolean {
    const n = this.squadNews;
    if (!n) {
      this.squadNews = { goal: { ...goal }, at: tick + this.newsTicks(tick, this.alertSlowness(tick)) };
      return false;
    }
    // (Changed again on the way: the newer goal, at the time already drawn.)
    if (horizontalDistance(n.goal, goal) > 3) n.goal = { ...goal };
    return tick >= n.at;
  }

  /**
   * Where this squad member takes its leader to be (fix 2): read on its own clock, every FOLLOW_TICKS give or take a
   * third (drawn each time), from its side's view of the leader (the director's last update if that's missing), and kept
   * only when the leader has moved FOLLOW_MOVED m plus FOLLOW_MOVED_K of the distance between them. The same object
   * between reads, so a route to it is planned again only when the read moves.
   */
  private followLeader(view: BotWorldView, cl: ClusterView): Vec3 {
    const tick = view.tick;
    const at = this.leaderAt;
    if (at && this.leaderOf === cl.leader && tick < this.leaderNext) return at;
    this.leaderNext = tick + Math.round(FOLLOW_TICKS * (2 / 3 + (2 / 3) * this.newsRng()));
    let live: Vec3 = cl.leaderPos;
    const allies = view.allies;
    if (allies) {
      for (const a of allies) {
        if (a.slot === cl.leader) {
          if (a.alive) live = a.pos;
          break;
        }
      }
    }
    const enough = FOLLOW_MOVED + FOLLOW_MOVED_K * horizontalDistance(view.self.pos, live);
    if (!at || this.leaderOf !== cl.leader || horizontalDistance(at, live) > enough || Math.abs(at.y - live.y) > 2) {
      this.leaderAt = { x: live.x, y: live.y, z: live.z };
      this.leaderOf = cl.leader;
    }
    return this.leaderAt!;
  }

  /**
   * How slowly it takes news in now (0..1, before the draw): its tier (hard quickest), its reactions and tactical sense,
   * much quicker on edge (a fight, shot at or hurt lately), and for something closer than NEWS_NEAR_RANGE m.
   */
  private alertSlowness(tick: number, dist = Infinity): number {
    const tier = clamp((this.difficulty.reactionMs - 220) / 430, 0, 1);
    const sharp = (this.profile.reactionSpeed + this.profile.tacticalAwareness) / 200;
    let slow = 0.3 + 0.4 * tier + 0.3 * (1 - sharp);
    const edge = TICK_RATE * NEWS_EDGE_S;
    if (tick - this.lastTargetTick < edge || tick - this.underFireTick < edge || tick - this.hurtTick < edge) slow *= 0.4;
    if (dist < NEWS_NEAR_RANGE) slow *= 0.4 + (0.6 * dist) / NEWS_NEAR_RANGE;
    return clamp(slow, 0, 1);
  }

  /** A news delay (ticks): NEWS_MIN_S, plus up to the rest of NEWS_MAX_S by `slow`, half its own bias and half a draw. */
  private newsTicks(_tick: number, slow: number): number {
    const u = 0.5 * this.newsBias + 0.5 * this.newsRng();
    return Math.round(TICK_RATE * (NEWS_MIN_S + (NEWS_MAX_S - NEWS_MIN_S) * slow * u));
  }

  /** Reset per-life memory when the bot respawns. */
  /** Under spawn protection and holding fire (until SHIELD_FIRE_BEFORE s before it runs out), unless an unshielded enemy is right on top of it. */
  private holdingForShield(me: CombatantView, target: CombatantView | null | undefined, tick: number): boolean {
    return !!me.shielded && (me.shieldUntil ?? 0) - tick > SHIELD_FIRE_BEFORE * TICK_RATE && !(target && !target.shielded && horizontalDistance(me.pos, target.pos) < SHIELD_HOLD_INSIDE);
  }

  onSpawn(yaw: number): void {
    this.yaw = yaw;
    this.jobFresh = true;
    this.pitch = 0;
    this.turner.reset(yaw, 0);
    this.roundAt = null;
    this.pace = 1;
    this.ease = 0;
    this.sprintKept = false;
    this.running = false;
    this.glanceUntil = 0;
    this.glanceNext = 0;
    this.targetSlot = null;
    this.unseen = null;
    this.portalled = false;
    this.visibleSince.clear();
    this.reactAt.clear();
    this.refireAt.clear();
    this.confirmed.clear();
    this.unchecked.clear();
    this.lastKnown = null;
    this.lastKnownSlot = -1;
    this.afterKill = null;
    this.fallback = null;
    this.heard = null;
    this.unreachable = null;
    this.noPath = null;
    this.shutIn = null;
    this.pathFails = 0;
    this.headway = null;
    this.path = [];
    this.goal = null;
    this.roamGoal = null;
    this.via = null;
    this.stuckCheck = null;
    this.frozenWindows = 0;
    this.unwedge = null;
    this.stepOff = null;
    this.onGiveWay = null;
    this.cover = null;
    this.pie = null;
    this.clearing = null;
    this.checked.clear();
    this.throwPlan = null;
    this.popPlan = null;
    this.mineDetour = false;
    this.blockedSince = -1;
    this.chase = null;
    this.mountPlan = null;
    this.fitCheck = null;
    this.boardedFit = null;
    this.mountedFit = null;
    this.narrow = null;
    this.memory.clear();
    this.aim.reset();
    this.lastPos = null;
    this.lastHealth = 100;
    this.hurtTick = this.underFireTick = -Infinity;
    this.retreatGoal = null;
    this.retreatMode = null;
    this.lowRoute = false;
    this.duckUntil = -Infinity;
    this.link = null;
    this.hullPass = null;
    this.hullSide = null;
    this.linkClock = null;
    this.spacing = 'hold';
    this.strafing = false;
    this.moveX = this.moveZ = 0;
    this.steerable = false;
    if (this.post) this.post.board.release(this.post.spot, this.slot);
    this.post = null;
    this.stuckLog.length = 0;
    this.avoid = null;
    this.squadGoal = null;
    this.squadNews = null;
    this.alertNews = null;
    this.heardNews = null;
    this.leaderAt = null;
    this.leaderOf = -1;
    this.leaderNext = -Infinity;
    this.regrouping = false;
    this.watch = null;
    this.escape = null;
    this.lane = null;
    this.sidestep = null;
    this.jams.length = 0;
    this.route = null;
    this.roamRoute = null;
    this.pickCand = null;
  }

  /**
   * It has been put somewhere else at one stroke (Match.rewind, stepOutOfBounds): it thinks anew from there on its next tick. All that hung
   * on where it stood goes: its route and whatever it was doing along it, what it had found out about ways from there,
   * its cover, a throw, a door's button. What it is after, whom it knows of and what it knows of the map (mines seen,
   * places shut to it) stays.
   */
  moved(): void {
    this.path = [];
    this.pathIndex = 0;
    this.goal = null;
    this.lastPathTick = -Infinity;
    this.standIn = null;
    this.pathMiss = false;
    this.via = null;
    this.lane = null;
    this.route = null;
    this.roamRoute = null;
    this.lowRoute = false;
    this.roundAt = null;
    this.portalled = false;
    // Ways it had found shut, or itself stuck on, from there.
    this.noPath = null;
    this.shutIn = null;
    this.pathFails = 0;
    this.unreachable = null;
    this.headway = null;
    this.avoid = null;
    this.stuckCheck = null;
    this.frozenWindows = 0;
    this.stuckLog.length = 0;
    // Steps under way.
    this.sidestep = null;
    this.unwedge = null;
    this.stepOff = null;
    this.onGiveWay = null;
    this.escape = null;
    this.link = null;
    this.linkClock = null;
    this.hullPass = null;
    this.hullSide = null;
    this.padFlight = null;
    this.lastGround = null;
    this.lastAir = null;
    this.tuckHop = false;
    this.headHop = null;
    this.jumpNext = false;
    this.duckUntil = -Infinity;
    this.slideUntil = -1;
    this.dodge = null;
    this.moveX = this.moveZ = 0;
    this.lastPos = null;
    this.liftWaitSince = -1;
    this.pressPlan = null;
    this.pressedDoor = null;
    this.mountPlan = null;
    this.fitCheck = null;
    // Mines on the way it was on.
    this.popPlan = null;
    this.viaSearch = null;
    this.noWayRound = null;
    this.proxSide = null;
    this.proxTry = -Infinity;
    this.mineDetour = false;
    this.blockedSince = -1;
    // The fight as it stood there.
    this.cover = null;
    this.peekPhase = 'hide';
    this.pie = null;
    this.clearing = null;
    this.watch = null;
    this.throwPlan = null;
    this.plantUntil = -1;
    this.plantThreat = null;
    this.chase = null;
    this.retreatGoal = null;
    this.fallback = null;
    // (Its vantage spot is still its own: it walks there again.)
    if (this.post) this.post.arrived = -1;
    if (this.perch) this.perch.arrived = -1;
  }

  /** It killed someone: a sniper moves on to another spot soon after (they know where the shot came from). */
  onKill(tick: number): void {
    const p = this.post;
    if (p?.kind === 'sniper' && p.arrived >= 0) {
      p.until = Math.min(p.until, tick + Math.round(TICK_RATE * (0.6 + this.routeRng() * 0.8)));
      p.done = true;
    }
  }

  /**
   * What the in-game bot debug view shows of it (`?botdebug=1`, debugView.ts; Phase D item 4): its state, what it did on
   * its last think and whether it meant to move (why it stood still), its goal and the rest of its route, the scored
   * choices it weighed, what it remembers, its scan, its vantage spot and the last search that found no way.
   */
  debugInfo(): BotDebugInfo {
    const scores: Record<string, number> = {};
    for (let i = 0; i < OPTIONS; i++) if (this.scores[i]! > -Infinity) scores[OPTION_NAMES[i]!] = Math.round(this.scores[i]! * 100) / 100;
    const w = this.watch;
    return {
      state: this.state,
      doing: this.doing,
      moving: this.meantToMove,
      option: this.option >= 0 ? OPTION_NAMES[this.option]! : null,
      scores,
      goal: this.goal ? { ...this.goal } : null,
      standIn: this.standIn ? { ...this.standIn } : null,
      path: this.path.slice(this.pathIndex, this.pathIndex + 32).map((p) => ({ ...p })),
      target: this.targetSlot,
      memory: this.enemies.spots.map((e) => ({ slot: e.slot, pos: { ...e.pos }, tick: e.tick, source: e.source })),
      watch: w ? { spot: { ...w.spot }, looks: [...w.looks], peek: w.peek ? { ...w.peek } : null } : null,
      vantage: this.vantage,
      noRoute: this.lastNoRoute ? { from: { ...this.lastNoRoute.from }, goal: { ...this.lastNoRoute.goal } } : null,
      failures: this.pathFailures,
      stuck: this.stuckCount,
      skill: this.difficulty.id,
      notice: this.notice.partial(this.nowTick, this.difficulty.perceptionIntervalTicks),
    };
  }

  /** Holding (or heading for) a vantage spot: its kind and position (debug and tests). */
  get vantage(): { kind: VantageKind; pos: Vec3; arrived: boolean; parkour: boolean } | null {
    const p = this.post;
    return p ? { kind: p.kind, pos: p.board.spots[p.spot]!.pos, arrived: p.arrived >= 0, parkour: !!p.board.spots[p.spot]!.parkour } : null;
  }

  // ------------------------------------------------------------------ main loop

  think(view: BotWorldView): PlayerInput {
    const seq = ++this.seq;
    const me = view.self;
    this.nowTick = view.tick;
    this.steerable = false;
    this.onPush = !!view.orderGoal?.push;
    if (!me.alive) {
      if (this.claimed) this.keepClaim(view, false);
      this.lifeTick = -1;
      this.state = 'dead';
      this.doing = 'dead';
      this.meantToMove = false;
      // (Its next life starts with nothing to press, and no ambush or flank under way.)
      this.endMark();
      return { seq, forward: 0, right: 0, yaw: this.yaw, pitch: this.pitch, buttons: 0 };
    }
    // Own movement and pain.
    const ticks = Math.max(1, Math.min(4, view.tick - this.lastThinkTick));
    this.lastThinkTick = view.tick;
    this.speed = this.lastPos ? Math.min(20, horizontalDistance(me.pos, this.lastPos) / (TICK_DT * ticks)) : 0;
    this.lastPos = { ...me.pos };
    if (me.health < this.lastHealth) this.hurtTick = view.tick;
    this.lastHealth = me.health;
    if (view.shotAt && view.tick - view.shotAt.tick <= 1) {
      this.underFireTick = view.shotAt.tick;
      this.threatFrom = { x: view.shotAt.from.x, y: view.shotAt.from.y - PLAYER.eyeHeight, z: view.shotAt.from.z };
      this.enemies.note(-1, this.threatFrom, view.tick, 'shot');
    }

    // Its target has just died: it takes that in after a beat of its own (After a kill), not on the tick they fell.
    // Not with an objective or an order to keep to: each of those has its own way to go already, and going on to where
    // the fallen enemy was carries attackers forward (a beat and the fallbacks there left Fort Wars' attack short of
    // the flag on 5 of 8 seeds, against 1 before).
    if (this.targetSlot !== null && !this.afterKill && !view.orderGoal) {
      const gone = this.targetSlot;
      if (view.fallen ? view.fallen(gone) : !view.others.some((o) => o.slot === gone && o.alive)) this.targetDied(view, gone);
    }
    // Shared news that has reached it by now (fix 3).
    if (this.alertNews || this.heardNews) this.takeNews(view.tick);
    // A vehicle fit check under way: on with it (fix 8).
    if (this.fitCheck) this.carryOnFit(view);
    const interval = this.difficulty.perceptionIntervalTicks;
    if ((view.tick + this.slot) % interval === 0 && this.lastPerceiveTick !== view.tick) this.perceive(view);

    let target = this.targetSlot === null ? undefined : view.others.find((o) => o.slot === this.targetSlot && o.alive);
    if (this.targetSlot !== null && !target) this.targetSlot = null;
    // Out of sight for a moment (Holding a target): it fights on against them as last seen, where they were then.
    if (!target || this.unseen?.slot !== target.slot || view.seat) this.unseen = null;
    else target = this.unseen;
    const sighted = this.unseen ? null : target;
    if (target) this.lastTargetTick = view.tick;
    // An enemy in a vehicle (or on a gun): a hard target (only looked up when they are sitting in something).
    this.targetMount = target?.mounted && view.mounts ? (mountOf(view.mounts, target.slot)?.mount ?? null) : null;
    if (this.targetMount?.kind === 'vehicle') this.vehicleSeenTick = view.tick;

    const ctx = this.aimContext(view);
    const ta = simProfile.on ? performance.now() : 0;
    // (The aim model only takes in a target it sees: nothing of where an unseen one has gone.)
    this.aim.track(ctx, sighted ? { slot: sighted.slot, pos: this.aimPos(view.seat?.weapon ?? ctx.weapon, sighted), stance: sighted.stance } : null);
    if (simProfile.on) simProfile.add('botAim', performance.now() - ta);
    this.thinkEmp(view, ctx, sighted);

    // Out of a plane (or a flyer) in the air: the canopy opens straight away (act()), not at the automatic opener's
    // height over whatever is below.
    if (view.seat) this.seated = true;
    else if (this.seated) {
      this.seated = false;
      this.bailedOut = me.grounded === false;
    }
    if (me.grounded !== false || me.chute || me.climbing) this.bailedOut = false;
    if (view.seat) {
      this.doing = 'mounted';
      this.meantToMove = false;
      return this.thinkMounted(view, seq, target, ctx);
    }
    this.mountedFit = null;
    this.useLatch = false;
    // Pressed use beside it and still not in: a failed boarding (no seat after all, out of reach, the mode won't let
    // it). Twice at one mount and it gives up on that one for a while and looks for something else, rather than
    // walking back to it again and again (the owner saw a bot at a stuck Dropship on Shingle Point, 2026-11-07).
    const tried = this.boardTry;
    if (tried && view.tick - tried.tick >= BOARD_CHECK_TICKS) {
      this.boardTry = null;
      this.boarding.failed++;
      const n = (this.boardFails.get(tried.index) ?? 0) + 1;
      this.boardFails.set(tried.index, n);
      if (n >= MAX_BOARD_FAILS) {
        this.giveUpOn(tried.index, view.tick);
        if (this.mountPlan?.index === tried.index) this.mountPlan = null;
      }
    }
    if (this.mountPlan && view.tick >= this.mountPlan.until) {
      // Didn't get in in time (no way to it, stuck on the way, someone else took it): leave that one alone a while,
      // as one it got stuck driving (the next check sent it straight back: Coldwater Gulch's bots spent 5 % of the
      // match walking into a vehicle they couldn't reach).
      if (!this.mountPlan.ride) this.giveUpOn(this.mountPlan.index, view.tick);
      this.mountPlan = null;
    }

    // (Someone else to fight cuts the beat short.)
    const ak = this.afterKill;
    if (ak && (target || view.tick >= ak.at)) this.takeKillIn(view, target);
    if (!this.afterKill && (view.tick + this.slot) % DECIDE_TICKS === 0) this.decide(view, target);
    if (view.mines) this.knownRewinds(view);
    // Whatever the last decision was, it needs what it was about.
    if ((this.state === 'chase' && !this.lastKnown) || (this.state === 'investigate' && !this.heard) || (this.state === 'hold' && !view.orderGoal) || this.state === 'dead' || this.state === 'mounted') this.state = 'advance';
    if (this.state === 'mount' && !this.mountPlan) this.state = 'advance';

    return this.act(view, seq, target, ctx);
  }

  /** Its target has died: when it will take that in (After a kill). Until then it carries on as it was. */
  private targetDied(view: BotWorldView, slot: number): void {
    const lk = this.lastKnown;
    const pos = lk && this.lastKnownSlot === slot ? lk.pos : view.self.pos;
    // A beat by its tier's reactions (hard 0.2-0.9 s, normal about 0.3-1.0, easy 0.5-1.2) and its own draw.
    const base = 0.2 + clamp((this.difficulty.reactionMs - 220) / 430, 0, 1) * 0.3;
    this.afterKill = { slot, pos: { ...pos }, at: view.tick + Math.round(TICK_RATE * (base + this.lossRng() * 0.7)) };
  }

  /**
   * Its target died a beat ago: it lets them go (their spot, the shots they fired: no chasing or holding a dead player's
   * spot), and, with nobody else in its sights, picks what to do by its personality and its own draw: after another
   * enemy it knows of (the freshest, its memory and teammates' callouts), else push on with its goal, search on past
   * where they fell, regroup on a teammate, or hold, watching a sector of its own.
   */
  private takeKillIn(view: BotWorldView, target: CombatantView | undefined): void {
    const ak = this.afterKill!;
    this.afterKill = null;
    const me = view.self;
    const tick = view.tick;
    this.enemies.forget(ak.slot);
    this.enemies.forgetNear(ak.pos, 6);
    // (And news of that spot still on its way: a squadmate's alert or a shot heard there, sent before they fell, would
    // otherwise send it after the dead player a moment later.)
    if (this.alertNews && horizontalDistance(this.alertNews.pos, ak.pos) < 6) this.alertNews = null;
    if (this.heardNews && horizontalDistance(this.heardNews.pos, ak.pos) < 6) this.heardNews = null;
    if (this.lastKnownSlot === ak.slot) this.lastKnown = null;
    if (this.threatFrom && horizontalDistance(this.threatFrom, ak.pos) < 6) {
      this.threatFrom = null;
      this.underFireTick = -Infinity;
    }
    if (target) return;
    const underFire = tick - this.underFireTick < TICK_RATE * 1.5;
    if (!underFire) this.cover = null;
    if (this.state === 'engage' || this.state === 'cover') this.state = 'advance';
    this.fallback = null;
    // Under fire, with an objective or an order now, on a vantage spot or still coming down: on as it was.
    if (underFire || view.orderGoal || this.post || me.chute || me.grounded === false) return;
    // Someone else it knows of: after them.
    const next = this.enemies.best(me.pos, tick, this.memoryTicks, 80);
    if (next) {
      this.heard = { pos: { ...next.pos }, tick };
      this.state = 'investigate';
      return;
    }
    const p = this.profile;
    const ally = this.regroupAlly(view);
    const w0 = 0.25 + p.aggression / 100;
    const w1 = 0.15 + (p.pursuitPersistence / 100) * 0.8;
    const w2 = ally ? 0.1 + (p.teamLoyalty / 100) * 0.8 : 0;
    const w3 = 0.15 + this.tactical;
    let r = this.lossRng() * (w0 + w1 + w2 + w3);
    if ((r -= w0) < 0) return; // Push on: its goal (the scored choices) at the next decision.
    if ((r -= w1) < 0) {
      // Search on, past where they fell (their side may be there).
      const dx = ak.pos.x - me.pos.x;
      const dz = ak.pos.z - me.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const on = 6 + this.lossRng() * 10;
      const a = (this.lossRng() - 0.5) * 1.2;
      const ux = dx / d;
      const uz = dz / d;
      const sx = ux * Math.cos(a) + uz * Math.sin(a);
      const sz = uz * Math.cos(a) - ux * Math.sin(a);
      const p2 = view.nav.closestPoint({ x: ak.pos.x + sx * on, y: ak.pos.y + 0.5, z: ak.pos.z + sz * on }, { x: 3, y: 3, z: 3 });
      this.heard = { pos: p2 ? { ...p2 } : { ...ak.pos }, tick };
      this.state = 'investigate';
      return;
    }
    if ((r -= w2) < 0 && ally) {
      this.fallback = { kind: 'regroup', until: tick + Math.round(TICK_RATE * (4 + this.lossRng() * 4)), pos: { ...ally.pos }, yaw: 0 };
      return;
    }
    // Hold: a sector of its own, out from its teammates near by (else its own way, turned a little).
    let cx = 0;
    let cz = 0;
    let n = 0;
    for (const a of view.allies ?? []) {
      if (a.slot === me.slot || !a.alive || horizontalDistance(a.pos, me.pos) > 20) continue;
      cx += a.pos.x;
      cz += a.pos.z;
      n++;
    }
    const out = n > 0 && Math.hypot(me.pos.x - cx / n, me.pos.z - cz / n) > 1 ? Math.atan2(me.pos.x - cx / n, me.pos.z - cz / n) : this.yaw + (this.lossRng() - 0.5) * Math.PI;
    const yaw = out + (this.lossRng() - 0.5) * 1.2;
    this.fallback = { kind: 'hold', until: tick + Math.round(TICK_RATE * (1.5 + this.lossRng() * 2.5)), pos: { ...me.pos }, yaw };
  }

  /** The nearest teammate a little way off (8-45 m) to regroup on after a kill, if any. */
  private regroupAlly(view: BotWorldView): CombatantView | null {
    let best: CombatantView | null = null;
    let bd = Infinity;
    for (const a of view.allies ?? []) {
      if (a.slot === view.self.slot || !a.alive) continue;
      const d = horizontalDistance(a.pos, view.self.pos);
      if (d >= 8 && d <= 45 && d < bd) {
        bd = d;
        best = a;
      }
    }
    return best;
  }

  private thinkEmp(view: BotWorldView, ctx: AimContext, target: CombatantView | null | undefined): void {
    const w = view.seat ? undefined : view.inventory.find((x) => x.def.projectile?.emp);
    if (!w || ctx.weapon !== w.def) this.emp.putAway();
    if (w) this.emp.consider(view, ctx.eye, w.def, w.mag > 0, target ?? undefined, this.targetMount, (slot) => this.visibleSince.has(slot), !!ctx.pressed, { tactical: this.tactical, reaction: this.reactionTicks() });
    else this.emp.plan = null;
  }

  private aimContext(view: SteerView): AimContext {
    const me = view.self;
    const stance = me.stance ?? 0;
    const def = this.heldDef(view);
    return {
      tick: view.tick,
      // Where its rounds start: the sim fires from the eye, which scales with body size.
      eye: ownEye(me),
      speed: this.speed,
      airborne: false,
      stance,
      steady: !!(def?.view.zoomFov && !def.alt),
      weapon: def,
      // Long shots (weaponBands.ts fireReach): past its gun's reach it taps, past its far end only when pressed.
      reach: def && BOT_SWITCHES.longShots ? fireReach(def) : null,
      pressed: view.tick - this.underFireTick < LONG_PRESSED_TICKS || view.tick - this.hurtTick < LONG_PRESSED_TICKS,
    };
  }

  private heldDef(view: SteerView): WeaponDefinition | undefined {
    return this.heldWeapon(view)?.def;
  }

  /** Low on health by this bot's standards. */
  private hurt(view: BotWorldView): boolean {
    const low = (this.profile.selfPreservation / 100) * PLAYER.maxHealth * (this.coward ? 0.8 : 0.6);
    if (view.lastLife) return view.self.health < (this.berserker ? LAST_LIFE_BERSERK : Math.min(LAST_LIFE_HURT_MOST, low * LAST_LIFE_HURT));
    return view.self.health < low;
  }

  /** COWARD: gives up a fight sooner, and won't take on several at once. */
  private get coward(): boolean {
    return hasTag(this.profile, 'COWARD');
  }

  /** Its last fight read (fix 10): teammates near, enemies in sight, teammates lost lately, its odds; when read. */
  readonly fightRead = { tick: -Infinity, near: 0, enemies: 0, lost: 0, odds: 1 };
  /** Teammates within FIGHT_LOST_NEAR at its last read, and when teammates near it fell (fix 10). */
  private nearSlots: number[] = [];
  private lostTicks: number[] = [];
  /** Backing off to teammates (fix 10) until this tick. */
  private backOffUntil = -Infinity;
  /** The alert (its tick) it peels off to flank on, and the side lane's waypoint once worked out (fix 10). */
  private flank: { tick: number; via: Vec3 | null | undefined; solo?: boolean } | null = null;
  /** Fight reads made, backs-off to teammates, hurt bots that stood with backup, and flanks taken (fix 10; measuring). */
  fightReads = 0;
  fightBackOffs = 0;
  fightStands = 0;
  fightPeels = 0;

  /**
   * The fight read (fix 10): only in a fight (a target, or one in the last FIGHT_READ_AFTER s), at its decisions.
   * Returns null outside a fight.
   */
  private readFight(view: BotWorldView, target: CombatantView | undefined, underFire: boolean): BotBrain['fightRead'] | null {
    const tick = view.tick;
    // (Player Bots only: a map's NPCs, slots from NPC_ID_BASE, fight as their encounter tells them.)
    if (!BOT_SWITCHES.fightRead || this.slot >= NPC_ID_BASE || (!target && tick - this.lastTargetTick > TICK_RATE * FIGHT_READ_AFTER)) {
      this.nearSlots.length = 0;
      return null;
    }
    const me = view.self;
    const r = this.fightRead;
    let near = 0;
    const now: number[] = [];
    const allies = view.allies ?? [];
    for (const a of allies) {
      if (a.slot === me.slot || !a.alive) continue;
      const d = horizontalDistance(a.pos, me.pos);
      if (d <= FIGHT_NEAR && Math.abs(a.pos.y - me.pos.y) < 6) near++;
      if (d <= FIGHT_LOST_NEAR) now.push(a.slot);
    }
    // Teammates near it last time that are dead now.
    for (const s of this.nearSlots) {
      if (now.includes(s)) continue;
      const fell = view.fallen ? view.fallen(s) : !allies.some((a) => a.slot === s && a.alive);
      if (fell) this.lostTicks.push(tick);
    }
    this.nearSlots = now;
    while (this.lostTicks.length && tick - this.lostTicks[0]! > TICK_RATE * FIGHT_LOST_SECONDS) this.lostTicks.shift();
    const held = this.heldWeapon(view);
    const dry = !!held && held.def.magazine > 0 && held.mag + held.reserve <= held.def.magazine / 2;
    // (An unseen shooter hitting at it counts as one more.)
    const enemies = this.visibleSince.size + (underFire && !target && !this.visibleSince.size ? 1 : 0);
    r.tick = tick;
    r.near = near;
    r.enemies = enemies;
    r.lost = this.lostTicks.length;
    r.odds = (near + 1) / Math.max(0.5, enemies + 0.5 * r.lost + (dry ? 0.5 : 0));
    this.fightReads++;
    return r;
  }

  /** Its caution for backing off (fix 10): selfPreservation × 0.6 + tacticalAwareness × 0.4 − aggression × 0.3. */
  private get caution(): number {
    const p = this.profile;
    return (p.selfPreservation / 100) * 0.6 + (p.tacticalAwareness / 100) * 0.4 - (p.aggression / 100) * 0.3;
  }

  /**
   * Outnumbered by its read (fix 10): back off toward a teammate on its side of the fight. Sets the retreat's goal (that
   * teammate's place) and returns true when it does; keeps backing off FIGHT_BACK_SECONDS once started.
   */
  private backOff(view: BotWorldView, read: BotBrain['fightRead'] | null, target: CombatantView, goal: OrderGoal | null | undefined): boolean {
    const tick = view.tick;
    if (tick < this.backOffUntil) return true;
    if (!read || read.enemies < 2 || read.odds > FIGHT_BACK_ODDS || this.berserker || hasTag(this.profile, 'RECKLESS') || (goal?.push && !view.lastLife) || goal?.run || goal?.order) return false;
    const me = view.self;
    if (this.caution < FIGHT_CAUTION || (me.health >= PLAYER.maxHealth && read.lost === 0) || this.posted(me.pos)) return false;
    // The nearest teammate 8..FIGHT_REFUGE m off and no nearer the enemy than it is.
    let best: Vec3 | null = null;
    let bestD = Infinity;
    const toT = horizontalDistance(me.pos, target.pos);
    const risk = entranceRisk(view.plan?.entrances, me.pos, tick, false);
    for (const a of view.allies ?? []) {
      if (a.slot === me.slot || !a.alive) continue;
      const off = horizontalDistance(a.pos, me.pos);
      // (One past a doorway that cost the side lately counts as further off.)
      const d = risk ? off + 3 * risk(a.pos) : off;
      if (off < 8 || off > FIGHT_REFUGE || d >= bestD || horizontalDistance(a.pos, target.pos) < toT) continue;
      best = a.pos;
      bestD = d;
    }
    if (!best && view.lastLife && view.tick >= this.wayOutAsk) {
      this.wayOutAsk = view.tick + WAY_OUT_ASK_TICKS;
      best = this.wayOut(view, target.pos);
    }
    if (!best) return false;
    this.retreatGoal = { pos: { ...best }, until: tick + Math.round(TICK_RATE * (FIGHT_BACK_SECONDS + 1.5)) };
    this.backOffUntil = tick + Math.round(TICK_RATE * FIGHT_BACK_SECONDS);
    this.fightBackOffs++;
    return true;
  }

  /**
   * One life, and nobody to go to: a place (WAY_OUT_AT m off) that is out of the enemy's sight and no nearer to them than
   * it stands, those near and away from them first. Null: none seen; the next ask looks at the next few. WAY_OUT_RAYS
   * lines of sight at most, and asked for only as a retreat begins (or once a second, while there is none).
   */
  private wayOut(view: BotWorldView, threat: Vec3): Vec3 | null {
    const me = view.self.pos;
    const away = Math.atan2(me.x - threat.x, me.z - threat.z);
    const eye = { x: threat.x, y: threat.y + PLAYER.eyeHeight, z: threat.z };
    const near = horizontalDistance(me, threat);
    const first = this.wayOutNext;
    const all = WAY_OUT_AT.length * WAY_OUT_TURNS.length;
    let rays = 0;
    for (let i = 0; i < all && rays < WAY_OUT_RAYS; i++) {
      const n = (first + i) % all;
      this.wayOutNext = (n + 1) % all;
      const d = WAY_OUT_AT[Math.floor(n / WAY_OUT_TURNS.length)]!;
      const yaw = away + WAY_OUT_TURNS[n % WAY_OUT_TURNS.length]!;
      const p = view.nav.closestPoint({ x: me.x + Math.sin(yaw) * d, y: me.y, z: me.z + Math.cos(yaw) * d }, { x: 2, y: 3, z: 2 });
      if (!p || horizontalDistance(p, me) < d / 2 || horizontalDistance(p, threat) < near) continue;
      rays++;
      if (view.physics.lineOfSight(eye, { x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z })) continue;
      this.wayOutNext = 0;
      return p;
    }
    return null;
  }

  /** Hurt, but with backup (fix 10): odds of FIGHT_STAND_ODDS or better, not a coward, not badly hurt. */
  private backedUp(view: BotWorldView, read: BotBrain['fightRead'] | null): boolean {
    if (!read || read.odds < FIGHT_STAND_ODDS || this.coward || view.self.health < PLAYER.maxHealth * FIGHT_STAND_HEALTH) return false;
    this.fightStands++;
    return true;
  }

  /** A flanker by its traits (fix 10): tacticalAwareness 55+ and teamLoyalty 55 or less, or LONE_WOLF. */
  private get flanker(): boolean {
    const p = this.profile;
    return hasTag(p, 'LONE_WOLF') || (p.tacticalAwareness >= 55 && p.teamLoyalty <= 55);
  }

  /** Decisions it stayed in a fight for after losing sight of its target on station (fix 9; measuring). */
  engageKept = 0;

  /**
   * Hold/engage hysteresis (fix 9): fighting (engage or cover) with an order goal (not a carrier's run), its target out
   * of view for less than its ENGAGE_KEEP: it stays in the fight (act: an attacker keeps going for its goal meanwhile).
   */
  private keepEngaged(goal: OrderGoal | null | undefined, tick: number): boolean {
    if ((this.state !== 'engage' && this.state !== 'cover') || !goal || goal.run || !BOT_SWITCHES.engageKeep || this.slot >= NPC_ID_BASE) return false;
    if (goal.push && this.state === 'cover') return false;
    return tick - this.lastTargetTick < TICK_RATE * (ENGAGE_KEEP + ENGAGE_KEEP_TACTICAL * this.tactical) * (goal.push ? ENGAGE_KEEP_PUSH : 1);
  }

  /** A coward who has been hurt and can see three or more enemies backs off (shooting). */
  private outnumbered(): boolean {
    return this.coward && this.visibleSince.size >= 3 && this.lastHealth < PLAYER.maxHealth * 0.85;
  }

  /** On its vantage spot and holding it. */
  private posted(me: Vec3): boolean {
    const p = this.post;
    return !!p && p.arrived >= 0 && horizontalDistance(me, p.board.spots[p.spot]!.pos) < 1.6;
  }

  /** Done with the vantage spot (time up, flushed out, no way there): roam for a while before the next. */
  private leavePost(tick: number, cooldownSeconds: number): void {
    const p = this.post;
    if (!p) return;
    p.board.release(p.spot, this.slot);
    this.prevSpot = { ...p.board.spots[p.spot]!.pos };
    this.post = null;
    this.nextPost = tick + Math.round(TICK_RATE * cooldownSeconds);
    this.roamGoal = null;
    this.via = null;
  }

  /** How long a camper or sniper rests between spots (s): campers roam a good while (fun over camping), snipers relocate. */
  private postCooldown(kind: VantageKind): number {
    if (kind === 'sniper') return 4 + this.routeRng() * 6;
    if (this.post?.support) return SUPPORT_REST[0] + this.routeRng() * (SUPPORT_REST[1] - SUPPORT_REST[0]);
    return (this.arena ? 60 : this.methodical ? 35 : 45) + this.routeRng() * 30;
  }

  /**
   * Cover-to-cover advance (BOT_AI_PLAN.md Phase B item 6): a bot on its way to an objective (a goal to keep to, not a
   * carrier's run) in a fight at range bounds by its style: Tactical always, Mixed when the fight is BOUND_MIXED m or
   * further, Arena never (it keeps the rush; so do berserkers). Half the bots cover while half move, on a shared clock
   * by slot (odd and even), so teammates near each other take turns without anyone arranging it: 'cover' holds cover
   * facing the threat (peeking and shooting, not running at it), 'move' leaves it for cover further on, or advances in
   * the open shooting when there's none. Null: not bounding.
   */
  private boundPhase(view: BotWorldView, target: CombatantView | undefined, goal: OrderGoal | null | undefined): 'move' | 'cover' | null {
    // (A fireteam on the move bounds by its halves, a person's squad too: Fireteams Part 2.)
    const squadHalf = goal?.half;
    if (!target || !goal || !(goal.push || (squadHalf !== undefined && goal.order)) || goal.run || this.arena || this.berserker || view.self.mounted) return null;
    const dist = horizontalDistance(view.self.pos, target.pos);
    // (A playbook that has everyone bound, Breakthrough's: every style but Arena's from BOUND_FROM.)
    const all = !!view.plan?.job?.bound;
    if (dist < BOUND_FROM || (!this.methodical && !all && dist < BOUND_MIXED)) return null;
    const period = TICK_RATE * (this.methodical ? 3.5 : 4.5);
    // A squad's halves share one clock (a Tactical member's turn as long as a Mixed one's): one half moves while the other covers.
    if (squadHalf !== undefined) return (Math.floor(view.tick / (TICK_RATE * 4)) + squadHalf) % 2 === 0 ? 'move' : 'cover';
    return (Math.floor(view.tick / period) + this.slot) % 2 === 0 ? 'move' : 'cover';
  }

  /**
   * A sniper on its spot (fix 5): an enemy in sight, or a fresh sighting or callout in the spot's view and reach, starts
   * its wait with nothing seen again; it leaves when that wait runs out, or when its most on the spot is up.
   */
  private sniperStay(view: BotWorldView, p: NonNullable<BotBrain['post']>, target: boolean): void {
    const tick = view.tick;
    let sees = target || this.visibleSince.size > 0;
    if (!sees) {
      const spot = p.board.spots[p.spot]!;
      const { yaw, reach } = p.board.lookFrom(p.spot, view.self.size ?? 1) ?? spot;
      for (const e of this.enemies.spots) {
        if (e.source === 'heard' || tick - e.tick > TICK_RATE * SNIPER_SEEN_FRESH) continue;
        const d = horizontalDistance(e.pos, spot.pos);
        if (d < 4 || d > reach) continue;
        if (Math.abs(angleDelta(yaw, Math.atan2(e.pos.x - spot.pos.x, e.pos.z - spot.pos.z))) < SNIPER_VIEW) {
          sees = true;
          break;
        }
      }
    }
    if (sees) p.seen = tick;
    const until = Math.min(p.arrived + p.most!, p.seen! + p.quiet!);
    if (until !== p.until) {
      if (until > p.until) this.postKept++;
      p.until = until;
      p.board.claim(p.spot, this.slot, until, view.plan?.side);
    }
  }

  /** Times a sniper's stay on its spot was made longer by what it saw (fix 5; measuring). */
  postKept = 0;

  /** On its sniper spot with its scoped gun in hand. */
  private sniping(view: BotWorldView, def: WeaponDefinition | undefined): boolean {
    const p = this.post;
    return !!p && p.kind === 'sniper' && !!def?.view.zoomFov && !def.alt && this.posted(view.self.pos);
  }

  /** A shot from its sniper spot: after its share of them (one, or two for the bold), it moves on. */
  private sniperShot(tick: number): void {
    const p = this.post;
    if (!p || ++p.shots < shotsPerSpot(this.profile)) return;
    this.relocate(tick, 0.4 + this.routeRng() * 0.6);
  }

  /** Leave the sniper spot in `seconds` for another one somewhere else soon after (counted once a spot). */
  private relocate(tick: number, seconds: number): void {
    const p = this.post;
    if (!p || p.moving) return;
    p.moving = true;
    p.until = Math.min(p.until, tick + Math.round(TICK_RATE * seconds));
    this.relocations++;
  }

  /**
   * Its job now (weaponRole.ts), where the match hands out jobs: a class bot its class's, at once; otherwise what it
   * carries, with personality on top, a new life's at once and a picked-up gun's after the bot's delay (JobClock).
   */
  private updateJob(view: BotWorldView): void {
    const plan = view.plan;
    if (!plan?.arms) return;
    const cls = plan.cls ? classJob(plan.cls) : null;
    // (A class is played as it is: no personality on top.)
    const carried = cls ?? flavoured(carriedJob(view.inventory), this.profile);
    if (this.jobFresh || cls) {
      this.jobFresh = false;
      this.jobs.reset(carried);
    } else this.jobs.update(carried, view.tick);
  }

  /** Its job (null where the match hands out none: small matches, Fireteams, NPCs). */
  jobIn(plan: BotPlan | null | undefined): ArmsJob | null {
    return plan?.arms ? this.jobs.job : null;
  }

  /**
   * The role it plays (director.ts BotRole): the plan's, and where the match hands out jobs, as its job has it
   * (weaponRole.ts roleForJob: a recon gun plays the sniper's part; a sniper by nature without one its gun's job).
   */
  roleIn(plan: BotPlan | null | undefined): BotRole | undefined {
    if (!plan) return undefined;
    if (!plan.arms) return plan.role;
    // A class bot plays its class (the Marksman snipes; the rest in the squads, a flanking lone wolf staying one), not
    // the personality role it was dealt.
    if (plan.cls && classJob(plan.cls)) return this.jobs.job.job === 'recon' ? 'sniper' : plan.role === 'lone_wolf' && this.jobs.job.close ? 'lone_wolf' : 'squad';
    return roleForJob(plan.role, this.jobs.job);
  }

  /** A scoped gun with rounds in it. */
  private hasScope(view: BotWorldView): boolean {
    for (const w of view.inventory) if (w.def.view.zoomFov && !w.def.alt && (w.def.magazine === 0 || w.mag + w.reserve > 0)) return true;
    return false;
  }

  /**
   * Camper and sniper roles, out of a fight with nowhere it was sent: take up
   * a free vantage spot (a camp spot with cover; a sniper spot with a long
   * view, only with a scoped gun) for a limited time. Team modes prefer spots
   * between the bases (not deep in its own, not in the enemy's).
   */
  private considerPost(view: BotWorldView): void {
    const plan = view.plan;
    const board = plan?.vantage;
    const tick = view.tick;
    const g = view.orderGoal ?? null;
    if (!board || this.post || tick < this.nextPost) return;
    const role = this.roleIn(plan);
    // Support (a machine gun or a launcher, weaponRole.ts) out of a squad: now and then a covered spot over the lanes
    // where the side met the enemy lately, or over a goal it holds, for a short spell.
    const support = role === 'squad' && !plan.cluster && this.jobIn(plan)?.job === 'support';
    if (role !== 'camper' && role !== 'sniper' && !support) return;
    const kind: VantageKind = role === 'sniper' ? 'sniper' : 'camp';
    // (A goal: only a sniper's or support's, and only one to hold, a CTF defender's flag or a hill: its spot looks over it.)
    if (g && ((kind !== 'sniper' && !support) || !holdsPost(g))) return;
    // (What a body its size sees from them is worked out a little a tick, once a bot wants to know: in a moment.)
    if ((kind === 'camp' || this.hasScope(view)) && !board.ready(kind, view.self.size ?? 1)) return;
    if (support && this.routeRng() >= SUPPORT_POST_CHANCE) {
      this.nextPost = tick + TICK_RATE * 10;
      return;
    }
    if (kind === 'sniper' && !this.hasScope(view)) {
      this.nextPost = tick + TICK_RATE * 5;
      return;
    }
    const towards = plan.towards;
    const away = kind === 'sniper' ? relocatePrefer(view.self.pos, this.prevSpot) : null;
    const eye = (p: Vec3) => ({ x: p.x, y: p.y + 1.5, z: p.z });
    const prefer = (p: Vec3) => {
      let v = away ? away(p) : 0;
      if (g) {
        // Near the goal it holds and in sight of it.
        const d = horizontalDistance(p, g.pos);
        v += d > 75 ? -3 : view.physics.lineOfSight(eye(p), eye(g.pos)) ? 1 : -0.5;
      } else if (towards?.length) {
        let near = Infinity;
        for (const t of towards) near = Math.min(near, horizontalDistance(t, p));
        v += near < 35 ? -2 : near < 130 ? 0.4 : 0;
      }
      // Support, and recon by its gun: over the side's latest contacts (where the enemy keeps coming: support's lane to
      // fire on, recon's to watch), not a spot at the map's edge far from them (spaced 30 m from a teammate's, later
      // recon took those: docs/bots/2026-12-11-roles.md).
      if ((support || (kind === 'sniper' && plan.arms)) && plan.regions) v += (plan.regions.overlook(p, tick, towards) - 0.6) * 1.5;
      return v;
    };
    const i = board.pick(kind, view.self.pos, tick, kind === 'sniper' ? 110 : 75, this.routeRng, prefer, this.lastSpot, plan.side, view.self.size ?? 1);
    if (i < 0) {
      this.nextPost = tick + TICK_RATE * 8;
      return;
    }
    // (Recon that isn't a sniper by nature, a bot that picked up the rifle, holds shorter and keeps moving.)
    const hold = kind === 'sniper' ? (plan.role === 'sniper' || !plan.arms ? 25 + this.routeRng() * 25 : RECON_HOLD[0] + this.routeRng() * (RECON_HOLD[1] - RECON_HOLD[0])) : support ? SUPPORT_HOLD[0] + this.routeRng() * (SUPPORT_HOLD[1] - SUPPORT_HOLD[0]) : this.arena ? 10 + this.routeRng() * 8 : this.methodical ? 25 + this.routeRng() * 20 : 18 + this.routeRng() * 17;
    // Getting there gets a generous allowance; the hold starts on arrival.
    this.post = { board, spot: i, kind, arrived: -1, hold: Math.round(TICK_RATE * hold), until: tick + TICK_RATE * 40, shots: 0, moving: false, ...(support ? { support: true } : {}) };
    board.claim(i, this.slot, this.post.until, plan.side);
    this.lastSpot = i;
  }

  /**
   * Going to or holding a vantage spot: get there, then stay on it (crouched,
   * or prone for a sniper with a scope) watching its sightline with a slow
   * sweep. Null when the post is over (time up, no way there).
   */
  private actPost(view: BotWorldView): { moveYaw: number | null; stance: Stance; moveScale: number } | null {
    const p = this.post!;
    const spot = p.board.spots[p.spot]!;
    // (Turned, or held higher, where a body its size would see nothing: postView.ts.)
    const look = p.board.lookFrom(p.spot, view.self.size ?? 1);
    const facing = look?.yaw ?? spot.yaw;
    const me = view.self.pos;
    const tick = view.tick;
    if (tick >= p.until) {
      this.leavePost(tick, this.postCooldown(p.kind));
      return null;
    }
    const d = horizontalDistance(me, spot.pos);
    if (p.arrived < 0) {
      if (d < 1.2 && Math.abs(me.y - spot.pos.y) < 1.5) {
        p.arrived = tick;
        p.until = tick + p.hold;
        // A sniper's wait with nothing seen, longer on a spot that looks down the enemy's ways (fix 5).
        if (p.kind === 'sniper' && BOT_SWITCHES.sniperStay) {
          p.quiet = Math.round(p.hold * (0.6 + 0.4 * p.board.laneShare(p.spot, view.self.size ?? 1)));
          p.most = TICK_RATE * (view.plan?.role === 'sniper' || !view.plan?.arms ? SNIPER_STAY_MAX : RECON_STAY_MAX);
          p.seen = tick;
          p.until = tick + p.quiet;
        }
        p.board.claim(p.spot, this.slot, p.until, view.plan?.side);
      } else {
        const moveYaw = this.followPathTo(view, spot.pos, false);
        if (moveYaw === null) {
          // No way there (a roof, a shut door): leave that spot alone for a couple of minutes.
          p.board.unreachable(p.spot, this.slot, tick, TICK_RATE * 120);
          this.post = null;
          this.nextPost = tick + TICK_RATE * 3;
          return null;
        }
        return { moveYaw, stance: 0, moveScale: 1 };
      }
    }
    // Well off the spot it holds, or with something between them (a wall it fought round): on its feet, by its route.
    // (Straight back on its belly it pushed along the wall, or crawled for a minute.)
    if (d > POST_CREEP_M || (d > 1.2 && !view.nav.walkable(me, spot.pos))) {
      const moveYaw = this.followPathTo(view, spot.pos, false);
      if (moveYaw !== null) return { moveYaw, stance: 0, moveScale: 1 };
    }
    const sweepWide = p.kind === 'sniper' ? 0.35 : 0.7;
    // (A shot at it from anywhere, and for a camper a remembered enemy within the spot's view: watched instead
    // (memory.ts). A sniper otherwise keeps to its lane: looking off it at old sightings cost its scoped kills.)
    const m = this.remembered(view, p.kind === 'sniper' ? 110 : 60);
    const toM = m ? Math.atan2(m.pos.x - me.x, m.pos.z - me.z) : 0;
    const watchYaw = m && (m.source === 'shot' || (p.kind === 'camp' && m.source !== 'heard' && Math.abs(angleDelta(facing, toM)) < 1.4)) ? toM : facing;
    // Dwelling on one angle of its lane, then another (a sniper's lane narrower), not a sweep on a sine.
    const g = this.glanceAt(view, watchYaw, sweepWide, p.kind === 'sniper' ? 0.8 : 1.3, false);
    this.turnToward(g.yaw, (spot.height > 2 ? -0.08 : 0) + g.pitch);
    const scoped = !!this.heldDef(view)?.view.zoomFov;
    const settled = view.tick - this.underFireTick > TICK_RATE * 2;
    const prone = p.kind === 'sniper' && scoped && settled;
    // Holding it looks alive (owner: "nobody stands like a statue"): a camper shifts a step to one side and back
    // every few seconds where nothing is in the way, and stands up now and then to look over its cover (a sniper
    // lying on its scope stays down and only sweeps).
    const t = tick + this.phase;
    const cycle = TICK_RATE * (5 + this.beat);
    let at = spot.pos;
    let stance: Stance = prone ? 2 : 1;
    if (look && look.stance < stance) stance = look.stance;
    if (!prone && p.kind === 'camp') {
      if (t % cycle < TICK_RATE * 1.6) {
        const side = Math.floor(t / cycle) % 2 ? 0.8 : -0.8;
        const step = { x: spot.pos.x + Math.cos(facing) * side, y: spot.pos.y, z: spot.pos.z - Math.sin(facing) * side };
        if (view.physics.lineOfSight({ x: spot.pos.x, y: spot.pos.y + 0.5, z: spot.pos.z }, { x: step.x, y: step.y + 0.5, z: step.z })) at = step;
      }
      if (t % (TICK_RATE * 5) < TICK_RATE) stance = 0;
    }
    const da = horizontalDistance(me, at);
    return { moveYaw: da > (at === spot.pos ? 0.6 : 0.3) ? Math.atan2(at.x - me.x, at.z - me.z) : null, stance, moveScale: 0.5 };
  }

  /** How far (m) a bot on its way to `goal` goes out of its way: the goal's say, else by how much it cares for objectives (8–20 m). */
  private detourFor(goal: OrderGoal): number {
    return goal.detour ?? 20 - (this.profile.objectivePriority / 100) * 12;
  }


  /** The corridor it walks (route variety: measuring, and the team brain's crowd price); null when it goes its own way. */
  get corridor(): Corridor | null {
    const r = this.route;
    return r && this.lastThinkTick - r.used < TICK_RATE * 3 ? r.c : null;
  }

  /**
   * Where to head for `goal` by corridor `c` (route variety): its vias in order (Corridor.vias: where it is furthest from
   * the trip's other corridors), each until the bot has been by it or is nearer the goal than it is, then the goal; the
   * bot's own routes do the rest, so it goes that corridor's way without following it point by point. (Following its
   * points every 12 m went wrong on maps with floors: a bot on a deck above a corridor counted as on it, headed for a
   * point on the ground ahead and stood under a gallery's rail; captures halved on the dev sample.)
   */
  private viaRoute(view: BotWorldView, c: Corridor, goal: Vec3): Vec3 {
    const me = view.self.pos;
    let r = this.route;
    if (!r || r.c !== c || horizontalDistance(r.goal, goal) > 8) r = this.route = { c, goal: { ...goal }, next: 0, used: view.tick };
    r.used = view.tick;
    const left = horizontalDistance(me, goal);
    while (r.next < c.vias.length) {
      const via = c.vias[r.next]!;
      // Near it, or already nearer the goal than it is: on to the next.
      if ((horizontalDistance(me, via) < 6 && Math.abs(me.y - via.y) < 3) || left < horizontalDistance(via, goal)) r.next++;
      else return via;
    }
    return goal;
  }

  /**
   * Keeping to its group's corridor all the way (orderTarget, then the route search: NavWorld.pathAlong): which, when it
   * was last asked for, and when a route along it last failed (then by its via for a while).
   */
  private along: { c: Corridor; tick: number; failed: number } | null = null;
  /** Routes that kept to a corridor all the way (measuring). */
  alongRoutes = 0;

  private alongFailed(c: Corridor, tick: number): boolean {
    const a = this.along;
    return !!a && a.c === c && tick - a.failed < TICK_RATE * 10;
  }

  /**
   * Toward `goal` by corridor `c`: all the way along its own polygons (NavWorld.pathAlong) when it runs to the goal and
   * that hasn't failed lately; else by its via, then the shortest way on. Either way the corridor is the one it walks
   * (BotBrain.corridor: the team brain's crowd price counts it).
   */
  private byCorridor(view: BotWorldView, c: Corridor, goal: Vec3): Vec3 {
    if (c.polys.length > 1 && !this.alongFailed(c, view.tick)) {
      this.along = { c, tick: view.tick, failed: this.along?.c === c ? this.along.failed : -Infinity };
      let r = this.route;
      if (!r || r.c !== c || horizontalDistance(r.goal, goal) > 8) r = this.route = { c, goal: { ...goal }, next: 0, used: view.tick };
      r.used = view.tick;
      return goal;
    }
    return this.viaRoute(view, c, goal);
  }

  /** `to`, where it was heading for `goal`, was one of its corridor's vias and no route gets there from here: on past it. */
  private skipVia(to: Vec3, goal: Vec3): boolean {
    const r = this.route;
    const via = r?.c.vias[r.next];
    if (!r || !via || horizontalDistance(r.goal, goal) > 8 || horizontalDistance(via, to) > 0.5) return false;
    r.next++;
    return true;
  }

  /** The team brain's job for this goal, if the job is for it (its route and staging only apply to their objective). */
  private jobFor(view: BotWorldView, g: OrderGoal) {
    const job = view.plan?.job;
    return job?.to && !g.run && horizontalDistance(job.to, g.pos) < 10 && Math.abs(job.to.y - g.pos.y) < 4 ? job : null;
  }

  /**
   * Where to head for an objective goal: far off, by a way of its own first (left, right or straight, picked once
   * per goal and life from its route stream), so a team's attackers spread over the map's routes instead of all
   * meeting the enemy's head-on in one corridor; then the goal itself. With a job from the team brain: its group's
   * corridor instead, and its staging spot first while the group gathers for a push.
   */
  private orderTarget(view: BotWorldView, g: OrderGoal): Vec3 {
    const me = view.self.pos;
    const job = this.jobFor(view, g);
    if (job) {
      if (job.stage) return job.stage;
      if (!job.route || horizontalDistance(me, g.pos) <= ROUTE_FROM) return g.pos;
      return this.byCorridor(view, job.route, g.pos);
    }
    let lane = this.lane;
    // (Only for a spot to get to, a flag: not for following someone, nor for a carrier running home the short way.)
    if (!g.push || (g.detour === 0 && !g.lane) || g.radius >= 1) return g.pos;
    if (!lane || horizontalDistance(lane.goal, g.pos) > 8 || (g.lane && lane.side !== g.lane)) {
      const far = horizontalDistance(me, g.pos) > LANE_FROM;
      const r = this.routeRng();
      const side = g.lane ?? (r < 0.35 ? -1 : r < 0.7 ? 1 : 0);
      // Route spread: a corridor of the side's trip there, on that side of the way, by its vias (where it is furthest
      // from the trip's other corridors), rather than a sampled place to the side, which re-joined the main way by the
      // trip's middle (CTF's busiest way about 60 %).
      const c = far && side && BOT_SWITCHES.sideCorridors ? sideCorridor(view.plan?.trips, me, g.pos, side) : null;
      if (c && c.vias.every((v) => view.nav.reachable(me, v)) && view.nav.reachable(c.vias[c.vias.length - 1]!, g.pos)) {
        this.laneCorridors++;
        lane = this.lane = { goal: { ...g.pos }, via: null, c, side };
      } else {
        let via = far && side ? laneWaypoint(view.nav.mainPlaces(), me, g.pos, side) : null;
        // Only a waypoint routes get to from here and on from to the goal (the samples cover roofs and pools a route
        // never reaches: a bot sent by one of those stood where it was, Capitol Mall).
        if (via && (!view.nav.reachable(me, via) || !view.nav.reachable(via, g.pos))) via = null;
        lane = this.lane = { goal: { ...g.pos }, via, side };
      }
    }
    if (lane.c) {
      if (horizontalDistance(me, g.pos) <= ROUTE_FROM) return g.pos;
      return this.viaRoute(view, lane.c, g.pos);
    }
    const via = lane.via;
    // Near it, or already nearer the goal than it is: on to the goal.
    if (via && (horizontalDistance(me, via) < 6 || horizontalDistance(me, g.pos) < horizontalDistance(via, g.pos))) lane.via = null;
    return lane.via ?? g.pos;
  }

  private get berserker(): boolean {
    return hasTag(this.profile, 'BERSERKER');
  }

  /** Arena style (Quake feel): keeps moving, strafe-jumps, times the item respawns, rarely takes cover. */
  private get arena(): boolean {
    return hasTag(this.profile, 'ARENA');
  }

  /** Tactical style (Counter-Strike feel): slow and careful, holds angles, uses cover and stance a lot. */
  private get methodical(): boolean {
    return hasTag(this.profile, 'TACTICAL');
  }

  /** How tactically this bot plays (difficulty × personality), 0..1. */
  private get tactical(): number {
    return this.difficulty.tactics * (0.35 + (this.profile.tacticalAwareness / 100) * 0.9);
  }

  private preferredRange(view: BotWorldView): number {
    const def = this.heldDef(view);
    const base = 4 + (this.profile.rangePreference / 100) * 22;
    if (!def) return base;
    // How far to stand stays hand-set: measured distances (weaponBands.ts botEdge) kept CTF attackers standing off and
    // cost Diamond Park its captures (docs/GUNPLAY_AUDIT.md, "G4"). Which gun to hold is measured (weaponScore).
    const [lo, hi] = def.botRange;
    return clamp(base, lo + 1, Math.max(lo + 2, Math.min(hi - 2, hi * 0.7)));
  }

  // ------------------------------------------------------------------ tactical decisions (~10 Hz)

  private decide(view: BotWorldView, target: CombatantView | undefined): void {
    if (!simProfile.on) return this.decideNow(view, target);
    const t0 = performance.now();
    this.decideNow(view, target);
    simProfile.add('botDecide', performance.now() - t0);
  }

  private decideNow(view: BotWorldView, target: CombatantView | undefined): void {
    const me = view.self;
    const tick = view.tick;
    if (view.mines) this.noteMines(view);
    else if (this.knownMines.size || this.sightedMines.size) {
      this.knownMines.clear();
      this.sightedMines.clear();
    }
    this.updateJob(view);
    // Its side's claim on the pickup it goes for, renewed while it still does (fix 4).
    this.keepClaim(view, !!this.pickupAt && this.roamGoal === this.pickupAt);
    const hurt = this.hurt(view);
    const underFire = tick - this.underFireTick < TICK_RATE * 1.5 || tick - this.hurtTick < TICK_RATE * 1.5;
    if (target && !this.takenIn(view, target, underFire || hurt)) target = undefined;
    // Flushed off a vantage spot: hurt there, or shot at by someone it can't see. Or its time there is up (mid-fight too:
    // a sniper moves on after a kill).
    const post = this.post;
    // A sniper on its spot stays while it sees enemies or their ways (fix 5).
    if (post?.quiet !== undefined && post.arrived >= 0 && !post.moving && !post.done) this.sniperStay(view, post, !!target);
    if (post && ((post.arrived >= 0 && (this.hurtTick > post.arrived || (underFire && !target))) || tick >= post.until)) this.leavePost(tick, post.moving ? 1 + this.routeRng() * 2 : this.postCooldown(post.kind));
    // Holding a spot (or on the way to one): an enemy who slipped out of view, or a noise, isn't worth leaving it for, unless close.
    // Going for an objective (a goal to keep to): the same, unless it is on the way.
    const holding = this.posted(me.pos);
    const goal = view.orderGoal;
    const push = !!goal?.push;

    // Enemy vehicles about: out of the way of one bearing down.
    this.watchTraffic(view);
    this.watchArmour(view);
    const armedForVehicles = this.canHurtVehicles(view);

    // Its read of the fight (fix 10): how many it faces, with how many teammates near.
    const read = this.readFight(view, target, underFire);
    // What it does now: every option in one table (pick).
    this.pick(view, target, goal ?? null, hurt, underFire, read, armedForVehicles);

    // Cover-to-cover advance (Phase B item 6): on the way to an objective, in a fight at range, by style.
    this.bound = this.boundPhase(view, target, goal);
    // (A squad's covering half: its enemy ducking out of sight, it keeps their heads down while the others move.)
    if (this.bound === 'cover' && goal?.half !== undefined) this.coverFireUntil = tick + Math.round(TICK_RATE * COVER_FIRE_SECONDS);
    // Cover: under fire, fighting at range, reloading or hurt, for bots that play tactically. (Pressing its target, it
    // seeks none: pick took it out of its cover to close in.)
    const threat = target && this.option === OPT_PRESS ? null : (target?.pos ?? (underFire ? this.threatFrom : null));
    // Better bots take cover far more often; arena bots mostly keep moving instead.
    // An enemy shut in a vehicle (sealed: the Tank) it has nothing to hurt with: cover (any bot that thinks at all). An
    // open vehicle's riders are exposed (Match.openHull): bullets reach them, so it fights them as anyone else.
    const outgunned = !!target && this.targetMount?.kind === 'vehicle' && !!target.sheltered && !armedForVehicles;
    const coverChance = Math.max(this.arena ? this.tactical * 0.4 : 0.15 + this.tactical * 1.7 + (this.methodical ? 0.3 : 0), outgunned ? 0.4 + this.tactical * 0.6 : 0);
    // (Standing on a goal: no cover off it.)
    if (goal?.stand) this.cover = null;
    else if (threat && !this.berserker && !holding && !goal?.run && (this.bound !== null || this.rng() < coverChance)) {
      const dist = horizontalDistance(me.pos, threat);
      const held = this.heldWeapon(view);
      const npc = this.slot >= NPC_ID_BASE;
      // (An NPC's gun of two or three shells is low when empty: one shot from a Sawed-Off isn't a reason to hide.)
      const lowAt = npc && BOT_SWITCHES.npcFewShells && !!held && held.def.magazine < 4 ? 0 : Math.ceil((held?.def.magazine ?? 0) * 0.25);
      const lowAmmo = !!held && held.def.magazine > 0 && held.mag <= lowAt;
      // (An NPC whose gun doesn't reach the threat closes in: a fight at range is no reason for cover it can't fight from.)
      const outOfReach = npc && BOT_SWITCHES.npcCloseIn && !!held && held.def.magazine > 0 && dist > held.def.botRange[1];
      // (On the way to an objective, not for a fight at range or only for being shot at: it fights on the move instead,
      // unless it bounds: then in cover while its half covers, and from cover to cover further on while its half moves.)
      const wantCover = (underFire && !push) || hurt || lowAmmo || !!view.reloading || (dist > 11 && !push && !outOfReach) || this.state === 'retreat' || outgunned || this.bound !== null;
      const threatEye = { x: threat.x, y: threat.y + PLAYER.eyeHeight, z: threat.z };
      if (this.cover && outOfReach && !wantCover) this.cover = null;
      if (this.cover && (horizontalDistance(this.cover.threat, threatEye) > 4 || (tick % 30 < DECIDE_TICKS && !stillCovered(view.physics, this.cover.pos, threatEye, me.size ?? 1)))) {
        // Threat moved round our cover: find another.
        this.cover = null;
      }
      // (Not against a target out of sight for a moment: where they show again is what cover has to cover.)
      if (wantCover && !this.cover && tick >= this.nextCoverSearch && !(target && target === this.unseen)) {
        this.nextCoverSearch = tick + Math.round(TICK_RATE * (1.2 + this.rng()));
        const advance = view.squad?.advance === true || this.bound === 'move';
        this.cover = findCover({
          physics: view.physics,
          nav: view.nav,
          from: me.pos,
          threat: threatEye,
          radius: this.state === 'retreat' ? 9 : 8,
          preferred: advance ? Math.max(6, dist - 8) : this.preferredRange(view),
          avoid: view.allies?.filter((a) => a.slot !== me.slot).map((a) => a.pos),
          away: this.state === 'retreat',
          eyeScale: me.size ?? 1,
          blocked: this.inHull(view),
          rng: this.rng,
          risk: entranceRisk(view.plan?.entrances, me.pos, tick, !!goal?.run || !!goal?.order),
        });
        // None near, a fight at range, and a shield that plants: set it down here, facing the threat (plantStep).
        if (!this.cover && dist > PLANT_MIN_RANGE && me.grounded !== false && !me.climbing && view.inventory.some((w) => w.def.deploy)) {
          this.plantUntil = tick + PLANT_TICKS;
          this.plantThreat = threatEye;
        }
        if (this.cover) {
          this.peekPhase = 'hide';
          this.peeks = 0;
          this.phaseUntil = tick + Math.round(TICK_RATE * (0.4 + this.rng() * 0.6));
        }
      }
    } else if (!target && !underFire && tick - this.lastTargetTick > TICK_RATE * 4) {
      this.cover = null;
    }
    // Bounding squads: the moving half leaves its cover for one further forward (reloading or hurt, it stays put).
    const moving = view.squad?.advance || (this.bound === 'move' && !view.reloading && !hurt);
    if (moving && this.cover && target && horizontalDistance(this.cover.pos, target.pos) > horizontalDistance(me.pos, target.pos) - 1 && tick >= this.nextCoverSearch) {
      this.cover = null;
    }

    this.considerGrenade(view, target);
    this.considerSmoke(view, target);
    this.considerInverter(view, target, underFire, holding || !!goal?.stand, !!goal?.run);
    this.considerMount(view, target);
  }

  // ------------------------------------------------------------------ scored choices

  /** Fights it pressed, ambushes it lay in and flanks it took on its own (measuring). */
  presses = 0;
  ambushes = 0;
  soloFlanks = 0;

  /**
   * The press option's score (choices.ts pressScore), -Infinity when it isn't one: Player Bots with a fight read, on
   * foot with no objective or order of any kind (not a berserker, who charges anyway; not on a vantage spot; not a
   * recon gun's job; not reloading), against someone on foot it can hurt.
   */
  private pressing(view: BotWorldView, target: CombatantView, goal: OrderGoal | null, read: BotBrain['fightRead'] | null, dist: number): number {
    if (!BOT_SWITCHES.moreChoices || !read || this.slot >= NPC_ID_BASE || this.berserker || goal || view.reloading || target.mounted || target.sheltered || target.overdrive || target.shielded) return -Infinity;
    const me = view.self;
    if (me.climbing || me.grounded === false || this.post || this.jobIn(view.plan)?.job === 'recon') return -Infinity;
    const held = this.heldWeapon(view);
    if (!held || held.def.projectile) return -Infinity;
    const p = this.pressIn;
    p.profile = this.profile;
    p.odds = read.odds;
    p.weak = target.health + target.armor <= PRESS_WEAK;
    p.busy = !!target.holding || !!target.frozen;
    p.dist = dist;
    p.mag = held.def.magazine > 0 ? held.mag / held.def.magazine : 1;
    p.health = me.health / PLAYER.maxHealth;
    return pressScore(p);
  }
  private readonly pressIn: PressInput = { profile: null as unknown as BotProfile, odds: 1, weak: false, busy: false, dist: 0, mag: 1, health: 1 };

  /**
   * What the bot does now, in a fight or out of one: one table of options (choices.ts), the best wins (docs/BOTS.md,
   * "One table"). The settled rules come first, as weights far above the rest and in their old order (a lift worth
   * taking even when hurt or with someone about; hurt in a fight: away, unless teammates near make it one it is
   * winning; outnumbered: back to a teammate; an enemy in Overdrive close by: away, even berserkers; an enemy vehicle
   * about and nothing that hurts it: a launcher close by; the fight; its target a moment out of view on station; the
   * while after a kill). An option is only worked out while nothing already outranks the most it could score, so
   * adding options costs nothing in the common case (one rule settles it). With no rule settled, the weighed options
   * decide (choose).
   */
  private pick(view: BotWorldView, target: CombatantView | undefined, goal: OrderGoal | null, hurt: boolean, underFire: boolean, read: BotBrain['fightRead'] | null, armedForVehicles: boolean): void {
    const sc = this.scores;
    sc.fill(-Infinity);
    const tick = view.tick;
    const dist = target ? horizontalDistance(view.self.pos, target.pos) : Infinity;
    let top = -Infinity;
    let best = -1;
    const put = (option: number, score: number): void => {
      if (score > sc[option]!) sc[option] = score;
      if (score > top) {
        top = score;
        best = option;
      }
    };
    if (this.mountPlan && (this.mountPlan.ride || (!hurt && dist > 10))) put(OPT_MOUNT, MOUNT_WEIGHT);
    if (top < HURT_WEIGHT && target && hurt && (!this.berserker || view.lastLife) && !goal?.run && !this.backedUp(view, read)) put(OPT_RETREAT, HURT_WEIGHT);
    if (top < BACKOFF_WEIGHT && target && this.backOff(view, read, target, goal)) put(OPT_BACKOFF, BACKOFF_WEIGHT);
    if (top < KEEP_AWAY_WEIGHT && target?.overdrive && dist < OVERDRIVE_KEEP_AWAY) put(OPT_RETREAT, KEEP_AWAY_WEIGHT);
    if (top < LAUNCHER_WEIGHT && !underFire && !armedForVehicles && this.fetchLauncher(view, target)) put(OPT_PICKUP, LAUNCHER_WEIGHT);
    if (top < FIGHT_WEIGHT) {
      if (target) {
        // (The fight, and pressing it: the one it is doing counts MARGIN more, as among the weighed options.)
        put(OPT_FIGHT, FIGHT_WEIGHT + (this.option === OPT_PRESS ? 0 : MARGIN));
        const press = this.pressing(view, target, goal, read, dist);
        if (press > -Infinity) put(OPT_PRESS, press + (this.option === OPT_PRESS ? MARGIN : 0));
      } else if (this.keepEngaged(goal, tick)) put(OPT_FIGHT, KEPT_WEIGHT);
      else if (this.fallback && tick < this.fallback.until && !underFire) put(OPT_REGROUP, REGROUP_WEIGHT);
    }
    // The marks of the added options end when anything else settles what the bot does (and with its life: think). A
    // press ends whenever it isn't chosen again, so a bot that pressed and is then hurt looks for cover as any other
    // (decideNow) and has to earn the next press anew; an ambush or a flank only when a rule here cuts it short (with
    // none settled they go on, or not, among the weighed options: choose).
    if (best >= 0 ? best !== OPT_PRESS : this.option === OPT_PRESS) this.endMark();
    switch (best) {
      case OPT_MOUNT:
        this.state = 'mount';
        break;
      case OPT_RETREAT:
      case OPT_BACKOFF:
        this.state = 'retreat';
        break;
      case OPT_PICKUP:
        // (The launcher: fetchLauncher set where.)
        this.state = 'advance';
        break;
      case OPT_PRESS:
        // Closing in (act): out of its cover, and no new one sought (decideNow).
        if (this.option !== OPT_PRESS) this.presses++;
        this.cover = null;
        this.state = 'engage';
        this.option = OPT_PRESS;
        this.fallback = null;
        break;
      case OPT_FIGHT:
        if (target) {
          this.state = this.cover ? 'cover' : 'engage';
          this.option = OPT_FIGHT;
          this.fallback = null;
        } else {
          // Its target just slipped out of view on station: still in the fight a moment, holding the angle (fix 9).
          this.engageKept++;
        }
        break;
      case OPT_REGROUP:
        // After a kill: holding its own sector, or regrouping on a teammate, for a while (act).
        this.state = 'advance';
        break;
      default:
        this.fallback = null;
        this.choose(view, hurt, underFire);
    }
  }

  /** The option it chose last (scored choices: OPT_*), and the scores it weighed (debug and tests). */
  private option = -1;
  /**
   * The mark of a press, an ambush or a flank ends: the option it holds is what it was before those were added (the
   * fight; the chase), so the next one starts afresh (its count, an ambush's look for cover, the margin for the one it
   * is doing).
   */
  private endMark(): void {
    if (this.option === OPT_PRESS) this.option = OPT_FIGHT;
    else if (this.option === OPT_AMBUSH || this.option === OPT_FLANK) this.option = OPT_CHASE;
  }
  readonly scores = new Float32Array(OPTIONS);
  /** The choice's input, refilled each choice (no allocation per think). */
  private readonly choice: ChoiceInput;
  /** The pickup worth a detour from its objective, worked out about once a second: where, and its score. */
  private pickCand: { pos: Vec3 | null; score: number; tick: number } | null = null;

  /**
   * Scored choices (BOT_AI_PLAN.md Phase B item 1), with nobody in sight: what to do now. Each option gets a score from
   * the bot's personality, its health, the mode's goal and its role (OrderGoal: keep to it, run, hold a place, a
   * person's order), the team brain's job, and distance; the best wins, and the one it chose last gets MARGIN more so
   * it doesn't dither between two. The states stay the "how".
   * - the objective (the mode's goal, a person's order, the team brain's cut-off point), or roaming without one;
   * - keeping up hide-and-peek behind cover just after a fight, or running on a moment after losing sight while
   *   getting away;
   * - a pickup: a real gun with only a sidearm (before chasing anyone), or what it needs while holding an objective
   *   (health when hurt, ammo when low), close by;
   * - chasing an enemy that slipped out of sight (more for persistent bots, fresh sightings and close ones);
   * - a noise.
   * Leaving the objective costs (leaveCost): a carrier never does; a bot keeping to its way turns aside only for
   * something within PUSH_NOTICE; one holding a place less the further it is. So a CTF attacker fights on its way to
   * the flag and turns back to it after the fight, and a defender or a bot on the hill doesn't wander off after a
   * shot it heard 30 m away.
   */
  private choose(view: BotWorldView, hurt: boolean, underFire: boolean): void {
    const me = view.self;
    const tick = view.tick;
    const g = view.orderGoal ?? null;
    const held = this.heldWeapon(view);
    const lk = this.lastKnown;
    const hd = this.heard;
    const c = this.choice;
    c.me = me.pos;
    c.goal = g;
    c.hurt = hurt;
    c.lowAmmo = !!held && held.def.magazine > 0 && held.mag + held.reserve <= held.def.magazine;
    // Ducked out of sight behind cover: keep up the hide-and-peek rather than charging off (an objective to get to:
    // only a moment).
    c.cover = !!this.cover && (underFire || !!view.reloading || hurt || tick - this.lastTargetTick < TICK_RATE * (g?.push ? 1 : 2.5 + (1 - this.profile.aggression / 100) * 3));
    // Getting away: keep running a moment after losing sight of the threat.
    c.retreating = this.state === 'retreat' && !!lk && tick - lk.tick < TICK_RATE * 3;
    c.pickup = this.pickupScore(view, g, underFire, hurt);
    c.lost = lk ? { pos: lk.pos, age: (tick - lk.tick) / TICK_RATE } : null;
    c.wounded = this.lostWounded;
    c.noise = hd ? { pos: hd.pos, age: (tick - hd.tick) / TICK_RATE } : null;
    c.posted = !!this.post;
    c.post = this.postScore(view, g);
    // More to do about an enemy that slipped away (Player Bots): wait on the angle (careful bots; whether the place is
    // in view is only looked up if waiting wins, below), or round by a side lane (flankers on their own, half the time).
    // (Not for someone who has fallen since: nobody waits on, or goes round to, a dead player's spot.)
    const lks = this.lastKnownSlot;
    const gone = lks >= 0 && (view.fallen ? view.fallen(lks) : !view.others.some((o) => o.slot === lks && o.alive));
    // (Nor for someone in plain view it hasn't taken in yet (decideNow): they aren't lost. It lay down in wait for them on
    // the spot, and what it saw over a jeep's bonnet standing it didn't from a crouch: seconds of looking at nobody.)
    const seen = this.inView;
    const waits = this.option === OPT_AMBUSH || this.option === OPT_FLANK;
    if (seen && !waits && this.option !== OPT_CHASE) c.lost = null;
    const more = BOT_SWITCHES.moreChoices && !!lk && !gone && this.slot < NPC_ID_BASE && !this.berserker && (!seen || waits);
    c.sees = more;
    c.caution = this.caution;
    c.flank = more && this.flanker && !view.plan?.cluster && !g && ((lk!.tick * 31 + this.slot * 17) >>> 0) % 2 === 0;
    scoreChoices(c, this.scores);
    // Decision quality by skill tier (Phase D item 3): an easy bot's weighing is noisier, and now and then it does the
    // second-best thing (a hard bot's isn't). Not a carrier's run home (nothing outweighs it anyway).
    const noise = this.difficulty.decisionNoise;
    if (noise > 0 && !g?.run) for (let i = 0; i < OPTIONS; i++) if (this.scores[i]! > -Infinity) this.scores[i] = this.scores[i]! + noise * (this.skillRng() * 2 - 1);
    let best = bestChoice(this.scores, this.option, !!g);
    if (best === OPT_AMBUSH && lk && !this.canSee(view, this.aimContext(view).eye, lk.pos)) {
      // (The place isn't in view from here: no ambush; the next best.)
      this.scores[OPT_AMBUSH] = -Infinity;
      best = bestChoice(this.scores, this.option, !!g);
    }
    // Done with a chase or a noise (a chase that got there and found nobody looks round first).
    if (this.state === 'chase' && best !== OPT_CHASE && best !== OPT_AMBUSH && best !== OPT_FLANK) {
      if (lk && horizontalDistance(me.pos, lk.pos) <= 1.5) {
        this.scanUntil = tick + Math.round(TICK_RATE * (0.8 + this.tactical));
        this.scanYaw = this.yaw;
      }
      this.lastKnown = null;
    }
    if (this.state === 'investigate' && best !== OPT_NOISE) this.heard = null;
    const was = this.option;
    this.option = best;
    switch (best) {
      case OPT_COVER:
        this.state = 'cover';
        break;
      case OPT_RETREAT:
        this.state = 'retreat';
        break;
      case OPT_CHASE:
        this.state = 'chase';
        break;
      case OPT_AMBUSH:
        // Waiting where it is, watching where they went (act); behind something close by when there is something.
        if (was !== OPT_AMBUSH) {
          this.ambushes++;
          if (!this.cover && lk && tick >= this.nextCoverSearch) {
            this.nextCoverSearch = tick + Math.round(TICK_RATE * (1.2 + this.rng()));
            const threat = { x: lk.pos.x, y: lk.pos.y + PLAYER.eyeHeight, z: lk.pos.z };
            this.cover = findCover({ physics: view.physics, nav: view.nav, from: me.pos, threat, radius: 5, preferred: this.preferredRange(view), avoid: view.allies?.filter((a) => a.slot !== me.slot).map((a) => a.pos), away: false, eyeScale: me.size ?? 1, blocked: this.inHull(view), rng: this.rng, risk: entranceRisk(view.plan?.entrances, me.pos, tick, !!view.orderGoal?.run || !!view.orderGoal?.order) });
            if (this.cover) {
              this.peekPhase = 'hide';
              this.peeks = 0;
              this.phaseUntil = tick + Math.round(TICK_RATE * (0.4 + this.rng() * 0.6));
            }
          }
        }
        this.state = this.cover ? 'cover' : 'chase';
        break;
      case OPT_FLANK:
        // Round by a side lane (act's chase: the lane's waypoint first, then on to the spot).
        if (lk && this.flank?.tick !== lk.tick) {
          this.flank = { tick: lk.tick, via: undefined, solo: true };
          this.soloFlanks++;
        }
        this.state = 'chase';
        break;
      case OPT_NOISE:
        this.state = 'investigate';
        break;
      case OPT_POST:
        // (A sniper's spot: held from the advance state, actPost.)
        this.state = 'advance';
        break;
      case OPT_PICKUP: {
        const at = this.gunNearby ?? this.pickCand?.pos ?? null;
        this.state = 'advance';
        if (at && (!this.roamGoal || horizontalDistance(this.roamGoal, at) > 0.5)) {
          this.roamGoal = this.pickupAt = { ...at };
          this.via = null;
        }
        break;
      }
      default:
        this.state = this.mountPlan ? 'mount' : g ? 'hold' : 'advance';
        if (this.state === 'advance') this.considerPost(view);
    }
  }

  /**
   * A sniper's spot (POST_WEIGHT; Phase B item 5): the sniper role with a scoped gun, with nowhere it was sent or a goal
   * to hold (its spot looks over it), holding a spot or able to take one now. -Infinity otherwise.
   */
  private postScore(view: BotWorldView, g: OrderGoal | null): number {
    if (this.roleIn(view.plan) !== 'sniper' || (g && !holdsPost(g))) return -Infinity;
    if (!this.post) this.considerPost(view);
    return this.post ? POST_WEIGHT : -Infinity;
  }

  /**
   * The pickup option's score: a sniper's scoped gun first (SCOPE_WEIGHT, within SCOPE_DETOUR), a real gun close by
   * with only a sidearm (GUN_WEIGHT: before chasing anyone; on the way to an objective, one a few steps off it), else,
   * holding an objective, what it needs close by (health when hurt, ammo when low: its pickup score, worth more when
   * badly hurt), worked out about once a second. A roaming bot picks up what it needs as it goes (act()).
   */
  private pickupScore(view: BotWorldView, g: OrderGoal | null, underFire: boolean, hurt: boolean): number {
    this.gunNearby = null;
    if (underFire || g?.run || g?.order) return -Infinity;
    // A sniper without a scoped gun goes for one first (in Military and Sci-fi it spawns with one: Match.sniperGun).
    if (view.plan?.role === 'sniper' && !this.hasScope(view) && (!g || holdsPost(g))) {
      this.gunNearby = this.pickupGoal(view, 'weapon', SCOPE_DETOUR, (def) => !!def.view.zoomFov && !def.alt);
      if (this.gunNearby) return SCOPE_WEIGHT;
    }
    const keep = !g || ((!!g.push || !!g.watch) && g.detour !== 0);
    if (keep && bestLoadedDesirability(view.inventory) <= SIDEARM) {
      this.gunNearby = this.pickupGoal(view, 'weapon', g ? Math.min(GUN_DETOUR, this.detourFor(g)) : GUN_DETOUR);
      if (this.gunNearby) return GUN_WEIGHT;
    }
    if (!g || g.detour === 0) return -Infinity;
    const tick = view.tick;
    let c = this.pickCand;
    if (!c || tick - c.tick >= TICK_RATE) {
      const within = g.push ? this.detourFor(g) : 8;
      const pick = this.pickupScored(view, within);
      c = this.pickCand = { pos: pick?.pos ?? null, score: pick?.score ?? 0, tick };
    }
    if (!c.pos) return -Infinity;
    // (Badly hurt, health counts for more: half health or less.)
    const health = view.self.health <= PLAYER.maxHealth * 0.5 || hurt;
    return c.score * 2.4 * (health ? 1.6 : 1);
  }

  /**
   * Short enough to resupply (an ammo box, a Supply Buggy): a gun as short as it would come for (shortGuns), or no
   * grenades. It stands a second and a half for it: with an enemy in sight or only just out of it, only with nothing
   * left to load.
   */
  private wantsResupply(view: BotWorldView): boolean {
    if (view.tick - this.lastTargetTick < TICK_RATE) return nothingToLoad(view.inventory);
    return shortGuns(view.inventory).length > 0 || view.throwable === null;
  }

  /** The best pickup within `within` m that a route reaches, with its score (bestPickup's), or null. */
  private pickupScored(view: BotWorldView, within: number): { pos: Vec3; score: number } | null {
    for (let tries = 0; tries < 3; tries++) {
      const pick = this.bestPickup(view, undefined, within);
      if (!pick || this.collectable(view, pick.pos)) return pick;
      this.losePickup(view, pick.pos);
    }
    return null;
  }

  // ------------------------------------------------------------------ per-tick actions

  private act(view: BotWorldView, seq: number, target: CombatantView | undefined, ctx: AimContext): PlayerInput {
    const me = view.self;
    const tick = view.tick;
    if (view.pads) this.watchPadFlight(view);
    this.holdStill = false;
    this.pathPace = 1;
    if (this.pressPlan && tick >= this.pressPlan.until) this.pressPlan = null;
    // The door it was going to open is open now (someone else pressed): leave the button alone. A button that
    // toggles its door would shut it again, and with a team trying to get through it flapped open and shut while
    // they crowded the button (Iron Compound's main gate: 55 % of the bots' time).
    if (this.pressPlan && !view.blockers?.some((b) => sameBox(b, this.pressPlan!.door))) {
      this.pressPlan = null;
      this.path = [];
      this.goal = null;
      this.lastPathTick = -Infinity;
    }
    // Within reach of the button it's going to press: it looks at the button and nothing else (the look along its route,
    // or running for its goal, turned it back level every tick, and it never faced a console's button: Serene City's
    // thaw console, eight bots). Where it looked when the tick began, for the turn to the button to start from.
    const atButton = this.pressPlan !== null && this.pressReach(me, this.pressPlan);
    const yaw0 = this.yaw;
    const pitch0 = this.pitch;
    let moveYaw: number | null = null;
    let moveScale = 1;
    let backOff = false;
    let sprint = false;
    let wantFire = false;
    let stance: Stance = 0;
    let strafe = false;
    let sol: AimSolution | null = null;
    let lookDone = false;
    // On its way between fights (roaming, to its squad's goal, a pickup, catching up): a leg it may run (travelRun).
    let mayRun = false;
    // (Measuring: what it does this tick; see BotDoing.)
    let doing: BotDoing = this.state === 'engage' ? 'fight' : this.state === 'cover' || this.state === 'retreat' || this.state === 'chase' || this.state === 'investigate' || this.state === 'mount' ? this.state : 'roam';
    this.pathMiss = false;
    const def = ctx.weapon;
    const hurt = this.hurt(view);
    const underFire = tick - this.underFireTick < TICK_RATE * 1.5;

    if (this.state !== 'retreat') {
      this.retreatGoal = null;
      this.retreatMode = null;
    }

    let aimedTarget = false;
    const aimAtTarget = (t: CombatantView) => {
      aimedTarget = true;
      // Out of sight for a moment (Holding a target): the gun stays on where they were, and it holds its fire.
      if (t === this.unseen) {
        this.lookAt(view, t.pos, STANCES[t.stance ?? 0].height * 0.6);
        lookDone = true;
        return;
      }
      const ta = simProfile.on ? performance.now() : 0;
      sol = this.aim.solve(ctx, { slot: t.slot, pos: this.aimPos(def, t), stance: this.aimStance(def, t), size: t.size ?? 1, box: t.box ?? null, yaw: t.yaw, hitScale: t.hitScale ?? 1, bodyStance: t.stance ?? 0, lean: t.lean ?? 0 });
      if (simProfile.on) simProfile.add('botAim', performance.now() - ta);
      this.turnToward(sol.yaw, sol.pitch);
      lookDone = true;
      wantFire = true;
    };

    const ashore = this.outOfDepth(view) && this.state === 'engage' ? this.wayAshore(view, target) : null;
    // Into deep water on purpose: to its objective, or to a foe its gun doesn't reach from the bank.
    let wades = this.afloat;
    switch (this.state) {
      case 'engage':
      case 'cover':
      case 'retreat': {
        const t = target;
        // Out of its depth: out of the water first, shooting as it goes, rather than fighting on the spot in it.
        if (ashore) {
          moveYaw = this.followPathTo(view, ashore, false);
          if (moveYaw !== null) {
            // (At a ladder it faces that: aiming at them it stood at its foot and never climbed.)
            if (t && !this.onLadderLeg()) aimAtTarget(t);
            else this.turnToward(moveYaw, 0);
            lookDone = true;
            break;
          }
          this.ashore = { to: null, until: tick + TICK_RATE * 5 };
        }
        if (!t) {
          const threat = this.lastKnown?.pos ?? this.threatFrom;
          if (this.state === 'retreat' && !this.cover && this.retreatGoal) {
            // Lost sight of them while getting away: keep going (stopping to look back is how you get caught).
            moveYaw = this.followPathTo(view, this.retreatGoal.pos, false);
            if (moveYaw !== null) {
              sprint = true;
              this.turnToward(moveYaw, 0);
              lookDone = true;
              break;
            }
          }
          // Out of sight a moment on its way to an objective (fix 9: it stays in the fight a moment): on toward the goal
          // as it would with them in sight, looking where they were, rather than standing (CTF attackers "hang out").
          const og = view.orderGoal;
          if (this.state === 'engage' && !this.cover && og?.push && !og.run && (horizontalDistance(me.pos, og.pos) > og.radius + 0.5 || Math.abs(me.pos.y - og.pos.y) > 2)) {
            const go = this.followPathTo(view, this.orderTarget(view, og), false);
            if (go !== null) {
              moveYaw = go;
              if (threat) this.lookAt(view, threat, 1.2);
              else this.turnToward(go, 0);
              lookDone = true;
              break;
            }
          }
          if (!(this.state === 'retreat' && this.retreatGoal) && !this.cover && this.strafing && (tick - this.lastTargetTick < TICK_RATE * 0.6 || this.afterKill)) {
            // Out of sight for a moment mid-fight (or its target just fell, and it hasn't taken that in yet): carry on
            // with the strafe rather than freezing.
            strafe = true;
          }
          if (this.cover && threat) {
            // Hidden behind cover (or peeking for the enemy to show again).
            const r = this.inCover(view, threat, def);
            moveYaw = r.moveYaw;
            sprint = r.sprint;
            stance = r.stance;
            moveScale = r.moveScale;
            // Covering fire (a fireteam's covering half, while the other half moves): at where the enemy went out of
            // sight, only while the rounds reach it (suppress: clearShot), so from a peek, not into its own cover.
            const lk = this.lastKnown;
            if (tick < this.coverFireUntil && !sprint && lk && tick - lk.tick < TICK_RATE * COVER_FIRE_SECONDS && horizontalDistance(me.pos, lk.pos) > 6) {
              const sup = this.suppress(view, lk.pos, ctx);
              if (sup) {
                sol = sup;
                wantFire = true;
                this.lookAt(view, lk.pos, 1.2);
                lookDone = true;
                this.coverShots++;
                break;
              }
            }
          }
          // Hold the angle where they were.
          if (threat && !sprint) this.lookAt(view, threat, 1.2);
          lookDone = !sprint;
          break;
        }
        const dist = horizontalDistance(me.pos, t.pos);
        const preferred = this.preferredRange(view);
        if (this.state === 'retreat' && !this.cover) {
          // No cover: get to health or away from the threat. One place, kept for a while, so the bot runs one way.
          const refuge = this.refuge(view, t.pos);
          moveYaw = this.followPathTo(view, refuge, false);
          if (moveYaw === null) this.retreatGoal = null;
          // Either turn and run, or back off shooting; stick with the choice for a moment.
          if (!this.retreatMode || tick >= this.retreatMode.until) {
            const run = dist > 9 || this.berserker || this.rng() < 0.5;
            this.retreatMode = { run, until: tick + Math.round(TICK_RATE * (1.3 + this.rng() * 1.2)) };
          }
          if (moveYaw !== null && this.retreatMode.run) {
            sprint = true;
            this.turnToward(moveYaw, 0);
            lookDone = true;
          } else aimAtTarget(t);
          break;
        }
        if (this.cover) {
          const r = this.inCover(view, t.pos, def);
          moveYaw = r.moveYaw;
          sprint = r.sprint;
          stance = r.stance;
          moveScale = r.moveScale;
          if (r.shoot) aimAtTarget(t);
          else if (sprint && moveYaw !== null) {
            this.turnToward(moveYaw, 0);
            lookDone = true;
          } else {
            this.lookAt(view, t.pos, STANCES[t.stance ?? 0].height * 0.6);
            lookDone = true;
          }
          break;
        }
        // In the open. On the way to an objective (owner: CTF attackers "hang out"): carry on toward it, shooting as it goes,
        // rather than stopping to trade shots at range. Up close it's a fight like any other. A flag carrier runs whatever
        // the range. A hill's keeper, a berserker too: onto it whatever the range, then it fights from it.
        // (Only one way is asked for: to the enemy when it goes nowhere else. Asked for both, the two took turns: a route
        // planned every other tick, 9 to 14 a second, and the bot zigzagged between the enemy and its goal.)
        const g = this.bound === 'cover' ? undefined : view.orderGoal;
        const there = !g || (horizontalDistance(me.pos, g.pos) <= g.radius + 0.5 && Math.abs(me.pos.y - g.pos.y) <= 2);
        const keeps = !!g?.stand && def?.kind !== 'melee';
        const go = g && !there && (keeps || (g.push && !this.berserker && (dist > 9 || g.run))) ? this.followPathTo(view, this.orderTarget(view, g), false) : null;
        const toFoe = go === null && !(keeps && there);
        if (go !== null || !this.reachesOver(view, dist)) wades = true;
        if (this.berserker) {
          // Straight at them; sprint the long way in.
          if (dist > 7 && toFoe) moveYaw = this.followPathTo(view, t.pos, true);
          if (dist > 18) sprint = true;
          strafe = dist < 10;
        } else {
          const squadAdvance = view.squad?.advance === true;
          // Range bands with hysteresis: once closing in (or backing off), carry on until well inside the band.
          // A melee weapon has to get right up to them: it closes all the way in, and again as soon as they step off.
          const reach = def?.kind === 'melee';
          if (this.spacing === 'close') {
            if (dist < preferred + (reach ? 0.3 : 2.5) && !(squadAdvance && dist > 8)) this.spacing = 'hold';
          } else if (this.spacing === 'back') {
            if (dist > preferred - 1.5) this.spacing = 'hold';
          } else if (dist > preferred + (reach ? 1 : 4) || (squadAdvance && dist > 8)) this.spacing = 'close';
          else if (dist < preferred - 4) this.spacing = 'back';
          if (this.outnumbered() && dist < preferred + 6) this.spacing = 'back';
          // Pressing the fight (OPT_PRESS): in to PRESS_RANGE or its gun's own range, whichever is nearer, at full pace.
          const press = this.option === OPT_PRESS;
          if (press && dist > Math.min(preferred, PRESS_RANGE) + 1) this.spacing = 'close';
          this.strafing = this.strafing ? dist < 15.5 : dist < 13;
          if (this.spacing === 'close') {
            if (toFoe) moveYaw = this.followPathTo(view, t.pos, true);
            moveScale = press ? 1 : 0.75;
            // (Not out of its depth for one its gun reaches from where it stands: it fights them from the bank.)
            if (moveYaw !== null && !wades && this.deepAhead(view, moveYaw)) {
              moveYaw = null;
              strafe = true;
            } else if (press && moveYaw !== null) doing = 'closeIn';
          } else if (this.spacing === 'back') backOff = true;
          else if (this.strafing) strafe = true;
          // Holding at range: crouch to steady the aim; snipers lie down.
          if (moveYaw === null && !backOff && !strafe) {
            stance = this.wantsProne(view, dist) ? 2 : dist > 13 && !this.arena && this.tactical > 0.25 ? 1 : 0;
          }
          // On a vantage spot: fight from it (unless they're right on top of it).
          if (dist > 7 && this.posted(me.pos)) {
            moveYaw = null;
            backOff = false;
            strafe = false;
            stance = this.wantsProne(view, dist) || (this.post!.kind === 'sniper' && !!def?.view.zoomFov && dist > 15) ? 2 : 1;
            // (Not lower than it sees from there.)
            const look = this.post!.board.lookFrom(this.post!.spot, me.size ?? 1);
            if (look && look.stance < stance) stance = look.stance;
          }
        }
        if (go !== null) {
          moveYaw = go;
          moveScale = 0.85;
          backOff = false;
          strafe = false;
          stance = 0;
          // (A carrier sprints past anyone not close; close ones it shoots on the move.)
          sprint = !keeps && !!g!.run && dist > 12;
        } else if (keeps && there && (this.berserker || this.spacing !== 'hold')) {
          // On its hill it stands and shoots: no closing in or backing off past its edge, no berserker's sprint in.
          backOff = false;
          strafe = true;
          sprint = false;
          stance = 0;
        }
        if (!sprint) aimAtTarget(t);
        break;
      }
      case 'chase': {
        const lk = this.lastKnown!;
        // Lying in wait (OPT_AMBUSH): where it is, low, watching where they went.
        if (this.option === OPT_AMBUSH) {
          this.lookAt(view, lk.pos, 1.2);
          lookDone = true;
          stance = 1;
          doing = 'ambush';
          break;
        }
        // Tactical bots hold the angle where the enemy vanished before pushing it.
        if (this.methodical && !this.inView && tick - lk.tick < TICK_RATE * (1 + this.tactical) && this.canSee(view, ctx.eye, lk.pos)) {
          this.lookAt(view, lk.pos, 1.2);
          lookDone = true;
          stance = this.tactical > 0.5 ? 1 : 0;
          doing = 'chaseHold';
          break;
        }
        const far = horizontalDistance(me.pos, lk.pos) > 25;
        // A squad member peeling off to flank (fix 10): by a side lane's waypoint first, then on to the spot.
        let to = lk.pos;
        const fl = this.flank;
        if (fl && fl.tick === lk.tick) {
          const cl = view.plan?.cluster;
          if (fl.via === undefined) {
            fl.via = fl.solo || (cl && cl.leader !== me.slot) ? laneWaypoint(view.nav.mainPlaces(), me.pos, lk.pos, this.routeRng() < 0.5 ? -1 : 1) : null;
            if (fl.via && !view.nav.reachable(me.pos, fl.via)) fl.via = null;
            if (fl.via && !fl.solo) this.fightPeels++;
          }
          if (fl.via && (horizontalDistance(me.pos, fl.via) < 6 || horizontalDistance(me.pos, lk.pos) < horizontalDistance(fl.via, lk.pos))) fl.via = null;
          if (fl.via) {
            to = fl.via;
            doing = 'flank';
          }
        }
        // (Where they fired from, far off, and no lane to flank by: the way round, not up its line of fire. Not a hill
        // keeper's: it keeps to its goal.)
        if (to === lk.pos && this.noticing && !view.orderGoal?.stand) to = this.flankVia(view, lk.pos);
        moveYaw = this.followPathTo(view, to, false);
        // (No way by the lane, or no headway on it: straight for the spot after all.)
        if (to !== lk.pos && (moveYaw === null || this.stalled(view, to))) {
          if (this.flank) this.flank.via = null;
          to = lk.pos;
          moveYaw = this.followPathTo(view, to, false);
        }
        if ((moveYaw === null && horizontalDistance(me.pos, to) > 1.5) || this.stalled(view, to)) {
          this.lastKnown = null;
          this.state = 'advance';
          break;
        }
        // Rejoin a fight that has moved away at a run; close in carefully.
        if (far && !this.careful()) sprint = true;
        else moveScale = this.careful() ? 0.7 : 1;
        // Suppressors keep firing at where the enemy went into cover.
        // Brief and deliberate: only while the rounds would reach the spot (clearShot), not into a wall on the way.
        // Support (a machine gun or a launcher: weaponRole.ts) holds the lane a while longer.
        // (Not with a launcher in hand: its few rounds are for people it sees.)
        const suppressFor = this.jobIn(view.plan)?.job === 'support' && this.heldDef(view)?.category !== 'explosive' ? SUPPORT_SUPPRESS_SECONDS : hasTag(this.profile, 'SUPPRESSOR') ? SUPPRESS_SECONDS : 0;
        if (suppressFor > 0 && tick - lk.tick < TICK_RATE * suppressFor && horizontalDistance(me.pos, lk.pos) > 6) {
          moveYaw = null;
          const sup = this.suppress(view, lk.pos, ctx);
          if (sup) {
            sol = sup;
            lookDone = true;
            wantFire = true;
          }
        }
        break;
      }
      case 'investigate': {
        // (A remembered firing spot far off: the way round, not up its line of fire.)
        const goal = this.noticing ? this.flankVia(view, this.heard!.pos) : this.heard!.pos;
        moveYaw = this.followPathTo(view, goal, false);
        moveScale = this.careful() ? 0.65 : 1;
        // No way there (another floor, a shut door) or no closer for a while: let it go.
        if ((moveYaw === null && horizontalDistance(me.pos, goal) > 2) || this.stalled(view, goal)) {
          this.unreachable = { pos: goal, until: tick + TICK_RATE * 10 };
          this.heard = null;
          this.state = 'advance';
        }
        break;
      }
      case 'mount': {
        const plan = this.mountPlan;
        const m = plan && view.mounts?.find((x) => x.index === plan.index);
        if (!plan || !m || !m.alive || !m.seats.some((s) => s.free)) {
          this.mountPlan = null;
          break;
        }
        const d = horizontalDistance(me.pos, m.pos);
        if (plan.ride) {
          // A teammate's ride: still theirs, still a seat beside the driver's?
          const driver = m.seats.find((x) => x.role === 'driver')?.by;
          if (driver === undefined || !view.allies?.some((a) => a.slot === driver) || !m.seats.some((x) => x.free && x.role !== 'driver') || d > RIDE_REACH + 6) {
            this.mountPlan = null;
            break;
          }
          // It moves: re-plan to it as it goes, and run straight at it over the last few metres.
          if (d > m.enterRadius * 0.75) {
            moveYaw = d < 6 ? Math.atan2(m.pos.x - me.pos.x, m.pos.z - me.pos.z) : this.followPathTo(view, m.pos, true);
            sprint = d > 4;
          }
          break;
        }
        // To a spot just off its hull (its centre is inside it, where no route goes), until it can get in from here.
        if (!inBoardingReach(m, me.pos)) {
          if (!plan.spot || !plan.spotOf || horizontalDistance(plan.spotOf, m.pos) > 1.5) {
            plan.spot = boardingSpot(m, me.pos);
            plan.spotOf = { ...m.pos };
          }
          moveYaw = this.followPathTo(view, plan.spot, false);
          sprint = d > 8;
          // No way there at all: give up on it now, not when the plan runs out.
          if (moveYaw === null && horizontalDistance(me.pos, plan.spot) > 2) {
            this.giveUpOn(m.index, tick);
            this.mountPlan = null;
          }
        }
        break;
      }
      case 'hold': {
        const g = view.orderGoal;
        if (!g) break;
        // A goal that moves (a carrier to escort, a teammate to follow) is planned to afresh as it goes; one that
        // stays put (a flag at its base) only when it moves or the route runs out.
        const lo = this.lastOrder;
        const moving = horizontalDistance(lo, g.pos) > 0.05 || Math.abs(lo.y - g.pos.y) > 0.05;
        lo.x = g.pos.x;
        lo.y = g.pos.y;
        lo.z = g.pos.z;
        // Gathering with its group for a push (the team brain): at the staging spot it keeps watch toward the objective
        // until the group goes together.
        const stage = this.jobFor(view, g)?.stage ?? null;
        if (stage && horizontalDistance(me.pos, stage) < STAGE_RADIUS && Math.abs(me.pos.y - stage.y) < 3) {
          this.watch = this.watch && horizontalDistance(this.watch.spot, stage) < STAGE_RADIUS + 1 ? this.watch : null;
          const r = this.keepWatch(view, { pos: stage, radius: STAGE_RADIUS - 1, watch: g.pos }, true);
          moveYaw = r.moveYaw;
          moveScale = r.moveScale;
          stance = r.stance;
          lookDone = true;
          doing = 'stage';
          break;
        }
        if (horizontalDistance(me.pos, g.pos) > g.radius || Math.abs(me.pos.y - g.pos.y) > 2) {
          // A goal no route reaches from the main area (a flag dropped on a ledge, a carrier on a roof): keep watch as
          // near it as a route gets, facing it, until it comes within reach, rather than walking to and fro.
          const near = this.outOfReach(view, g.pos);
          if (near) {
            this.watch = this.watch && horizontalDistance(this.watch.spot, near) < 3.5 ? this.watch : null;
            const r = this.keepWatch(view, { pos: near, radius: 3, watch: g.pos });
            moveYaw = r.moveYaw;
            moveScale = r.moveScale;
            stance = r.stance;
            lookDone = true;
            doing = 'station';
            break;
          }
          const to = this.orderTarget(view, g);
          moveYaw = this.followPathTo(view, to, moving);
          // No way by its lane after all: straight for the goal.
          if (moveYaw === null && this.pathMiss && this.lane?.via) this.lane.via = null;
          // No way to its corridor's via: straight for the goal.
          else if (moveYaw === null && this.pathMiss && this.skipVia(to, g.pos)) moveYaw = null;
          else if (moveYaw === null && this.pathMiss && me.grounded !== false) {
            // As near as a route gets to a goal it can't reach (followPathNow went there): keep watch there, facing
            // it, until it comes within reach (a dropped flag goes home) or the goal changes. followPathNow keeps
            // asking for the route as its back-off allows, and looks for a way off a cut-off patch, a button, a lead
            // nearer, each time: Obsidian Orb's bots stranded on its reactor platform got off it so (a version that
            // only asked every 4 s, watching meanwhile, took 0 of its flags in two matches, against 5 a match). (Before
            // that, the route to the next place to watch from cleared the goal's back-off and every tick asked again:
            // Eagle Spires' attackers stood below the mesas asking 30 000 times a match.)
            this.pathMiss = false;
            this.watch = null;
            const r = this.keepWatch(view, { pos: this.standIn ?? view.nav.reachToward(me.pos, g.pos) ?? me.pos, radius: 3, watch: g.pos });
            moveYaw = r.moveYaw;
            moveScale = r.moveScale;
            stance = r.stance;
            lookDone = true;
            doing = 'station';
            break;
          }
          moveScale = this.careful() && !g.push ? 0.8 : 1;
          // An objective a way off: run for it (a carrier always), as players do.
          if (g.push && (g.run || horizontalDistance(me.pos, to) > (g.hurry ?? 15))) sprint = true;
          doing = 'goal';
          this.watch = null;
        } else {
          // On station: keep watch like a person would (owner: "nobody stands like a statue").
          const r = this.keepWatch(view, g);
          moveYaw = r.moveYaw;
          moveScale = r.moveScale;
          stance = hasTag(this.profile, 'SNIPER') && me.grounded !== false ? (Math.max(1, r.stance) as Stance) : r.stance;
          lookDone = true;
          doing = 'station';
        }
        break;
      }
      case 'advance':
      case 'roam':
      default: {
        // After a kill (takeKillIn): hold its own sector a while, or regroup on a teammate.
        const fb = this.fallback;
        if (fb && tick >= fb.until) this.fallback = null;
        else if (fb?.kind === 'hold') {
          const r = this.keepWatch(view, { pos: fb.pos, radius: 2.5, watch: { x: fb.pos.x + Math.sin(fb.yaw) * 20, y: fb.pos.y, z: fb.pos.z + Math.cos(fb.yaw) * 20 } });
          moveYaw = r.moveYaw;
          moveScale = r.moveScale;
          stance = r.stance;
          lookDone = true;
          doing = 'station';
          break;
        } else if (fb?.kind === 'regroup') {
          moveYaw = horizontalDistance(me.pos, fb.pos) > 5 ? this.followPathTo(view, fb.pos, false) : null;
          if (moveYaw !== null) {
            doing = 'regroup';
            mayRun = true;
            break;
          }
          this.fallback = null;
        }
        // Camper and sniper roles: a vantage spot to hold.
        if (this.post) {
          const r = this.actPost(view);
          if (r) {
            moveYaw = r.moveYaw;
            stance = r.stance;
            moveScale = r.moveScale;
            lookDone = r.moveYaw === null || horizontalDistance(me.pos, this.post!.board.spots[this.post!.spot]!.pos) < 1.6;
            doing = this.post && this.post.arrived >= 0 ? 'post' : 'postTravel';
            // (A long way to its spot is run like any other.)
            mayRun = doing === 'postTravel' && moveYaw !== null && moveScale >= 1 && !lookDone;
            break;
          }
        }
        // In a squad: its goal and route replace the bot's own whenever the squad picks a new one.
        const cl = view.plan?.cluster ?? null;
        const av = this.avoid;
        if (cl?.goal && !view.orderGoal && !(av && tick < av.until && horizontalDistance(av.pos, cl.goal) < 6)) {
          if (!this.squadGoal || horizontalDistance(this.squadGoal, cl.goal) > 3) {
            // (A member takes a new goal in after its own news delay, fix 3: the squad turns one by one, not on the
            // director's tick together. The leader, whose goal it is, at once. Meanwhile it carries on as it was.)
            if (cl.leader === me.slot || this.squadNewsDue(tick, cl.goal)) {
              this.squadNews = null;
              this.squadGoal = { ...cl.goal };
              this.roamGoal = { ...cl.goal };
              this.via = cl.via ? { ...cl.via } : null;
              // (Toward the enemy's side, the squad's corridor: route variety.)
              this.roamRoute = cl.route ? { c: cl.route, goal: { ...cl.goal } } : null;
            }
          } else if (!this.roamGoal) this.roamGoal = { ...cl.goal };
        } else {
          this.squadGoal = null;
          this.squadNews = null;
        }
        // Up on the high ground it picked: keeps watch over the fight from it for a spell, then on (a fight takes over
        // before this, as anywhere).
        const pc = this.perch;
        if (pc && this.roamGoal !== pc.pos) this.perch = null;
        else if (pc && horizontalDistance(me.pos, pc.pos) < 2.5 && Math.abs(me.pos.y - pc.pos.y) < 1.5) {
          if (pc.arrived < 0) pc.arrived = tick;
          if (tick - pc.arrived < pc.hold) {
            const w = this.keepWatch(view, { pos: pc.pos, radius: 3, watch: this.lastKnown?.pos ?? nearestOf(view.plan?.towards, me.pos) });
            moveYaw = w.moveYaw;
            stance = w.stance;
            moveScale = w.moveScale;
            lookDone = true;
            doing = 'perch';
            break;
          }
          this.perch = null;
          this.roamGoal = null;
        }
        // (Reached: close by; a perch only on its level: under it on the street isn't there, fix 6. Other goals as before:
        // made level-aware for all, squads fought less on Capitol Mall, kills a minute 26 to 18.)
        const at = (g: Vec3, r: number) => horizontalDistance(me.pos, g) < r && (g !== this.perch?.pos || Math.abs(me.pos.y - g.y) < 2.5);
        if (!this.roamGoal || at(this.roamGoal, 2) || (tick + this.slot) % (TICK_RATE * 2) === 0) {
          // Re-evaluate pickups now and then; otherwise keep advancing on the current goal. (On the way up to a perch,
          // only one close by: before, the next pickup check, within 2 s, sent it off for an item across the map.)
          // (Fix 4: within its reach, PICKUP_REACH, less in a squad; what it really needs, any distance.)
          const pick = this.pickupGoal(view, undefined, this.perch ? PERCH_PICKUP_REACH : Infinity, undefined, this.pickupReach(view));
          if (pick) this.roamGoal = this.pickupAt = pick;
          else if (this.squadGoal && !at(this.squadGoal, 2) && (!this.roamGoal || at(this.roamGoal, 2))) {
            // Back from a detour (a pickup, a goal it reached or couldn't reach): on to the squad's goal again, not one
            // of its own. (Before, a member or the leader that picked something up went off to a goal of its own until
            // the squad picked its next one: the leader one way, the members another, regrouping back and forth.)
            this.roamGoal = { ...this.squadGoal };
            this.via = null;
          } else if (!this.roamGoal || at(this.roamGoal, 2)) this.pickAdvanceGoal(view);
        }
        let goal = this.roamGoal!;
        if (this.via) {
          if (horizontalDistance(me.pos, this.via) < 4) this.via = null;
          else goal = this.via;
        }
        // Toward the enemy's side by a corridor (its squad's, or the cheapest of its side's trip there: route variety).
        const rr = this.roamRoute;
        if (!this.via && rr && horizontalDistance(rr.goal, goal) < 3 && horizontalDistance(me.pos, goal) > ROUTE_FROM) goal = this.viaRoute(view, rr.c, goal);
        // A squad member far from its leader catches up first (regroups); one ahead of it waits. Where the leader is, it
        // reads on its own clock (fix 2: followLeader), not off the director's update all the members saw at once.
        const follower = !!cl && cl.leader !== me.slot;
        const leaderPos = follower ? this.followLeader(view, cl!) : cl ? cl.leaderPos : null;
        const fromLeader = leaderPos ? horizontalDistance(me.pos, leaderPos) : 0;
        // (Hysteresis: from 28 m out until back within 15 m, so it doesn't swap goals at the edge.)
        this.regrouping = follower && (fromLeader > 28 || (this.regrouping && fromLeader > 15));
        const regroup = this.regrouping;
        if (regroup) goal = leaderPos!;
        // A member already near the squad's goal waits there for the squad's next one (no crowding onto one spot).
        const waiting = follower && !regroup && !!this.squadGoal && !!this.roamGoal && horizontalDistance(this.roamGoal, this.squadGoal) < 1 && at(this.squadGoal, 8);
        // (Waiting, it keeps watch round the squad's goal, facing the enemy's side: no standing about.)
        const watching = waiting ? this.keepWatch(view, { pos: this.squadGoal!, radius: 7, watch: nearestOf(view.plan?.towards, me.pos) }) : null;
        // (Regrouping, its own read of the leader is the goal: re-planned when that read moves, not every half second.)
        moveYaw = watching ? watching.moveYaw : this.followPathTo(view, goal, false);
        if (watching) {
          stance = watching.stance;
          lookDone = true;
        }
        doing = waiting ? 'squadWait' : regroup ? 'regroup' : this.squadGoal && this.roamGoal && horizontalDistance(this.roamGoal, this.squadGoal) < 1 ? 'squad' : this.roamGoal && this.roamGoal === this.pickupAt ? 'pickup' : 'roam';
        // Arrived or unreachable: pick another goal next tick.
        if (moveYaw === null && !regroup && !waiting) {
          // No way to the squad's goal from here: leave it to the others for a while (its own goals meanwhile).
          if (this.squadGoal && this.roamGoal && horizontalDistance(this.roamGoal, this.squadGoal) < 1 && horizontalDistance(me.pos, this.squadGoal) > 3) this.avoid = { pos: { ...this.squadGoal }, until: tick + TICK_RATE * 20 };
          // No way to a pickup it was after (not there yet): the same, or the next pickup check sends it back.
          else if (this.roamGoal && !this.via && horizontalDistance(me.pos, this.roamGoal) > 1.5) this.losePickup(view, this.roamGoal);
          // At it and it's still there: it won't take (a dropped spear the bot has, its ammo full). The same, or the
          // next check picks it again (Sandfall Colosseum: five bots round a dropped spear for half a minute).
          else if (this.roamGoal && this.roamGoal === this.pickupAt && this.refused(view, this.roamGoal)) this.losePickup(view, this.roamGoal);
          this.roamGoal = null;
          this.via = null;
        }
        // Going for a pickup up or down a ladder teammates are already crowding: left to them for a while, and on to
        // something else (docs/bots/2026-12-11-ladders.md: up to 15 bots of one side on Iron Maw's crusher roof ladder
        // for the item on its roof).
        if (moveYaw !== null && !regroup && this.roamGoal && this.roamGoal === this.pickupAt && this.ladderBusy(view)) {
          this.losePickup(view, this.roamGoal, LADDER_BUSY_PICKUP_SECONDS);
          this.ladderDetours++;
          this.roamGoal = null;
          this.pickupAt = null;
        }
        moveScale = watching ? watching.moveScale : this.careful() && this.clearing ? 0.7 : 1;
        if (cl && moveYaw !== null && !regroup && !watching) {
          if (follower && cl.goal && fromLeader > cl.spacing * 2 && horizontalDistance(me.pos, cl.goal) < horizontalDistance(leaderPos!, cl.goal) - 5) moveScale = Math.min(moveScale, 0.35);
          else if (!follower && cl.lagging) moveScale = Math.min(moveScale, 0.7);
          // Single file through doorways and onto bridges: a member right behind a teammate going the same way lets it through.
          // (Not at a ladder's ends or on it: one teammate standing at its top held every follower there, stepping on and
          // off the rungs, for up to 13 s on Iron Maw's crusher roof; bodies don't block each other, so they climb on.)
          if (follower && !me.climbing && !this.atLadder(me.pos) && this.squadmateAhead(view, moveYaw)) {
            moveYaw = null;
            doing = 'singleFile';
          }
        }
        // (At its full pace only: slowed for its squad, or clearing a room, it walks.)
        mayRun = moveYaw !== null && !watching && moveScale >= 1;
        break;
      }
    }
    // Wanted to go somewhere and had no route there.
    if (this.pathMiss && moveYaw === null) doing = 'noPath';
    // On a ladder with nowhere to go (a new goal mid-climb: a ladder is off the navmesh, so no route starts there):
    // carry on along it, up while facing it, down otherwise, and plan again off it. Before, bots hung on Fernwood
    // Moon's vine ladders for minutes, every goal they picked having no route.
    if (me.climbing && moveYaw === null && !backOff && !strafe && !target) {
      moveYaw = this.yaw;
      moveScale = 1;
      if (doing === 'noPath') doing = 'goal';
    }
    // Under a canopy: no route starts in the air, so it steers straight for where it is going. (Before, it came down
    // wherever the jump carried it: Eagle Spires' attackers, out of the plane over the enemy's mesa, landed on its
    // cliffs below the flag and slid down them for half a minute.)
    if (me.chute && moveYaw === null && !backOff && !strafe) {
      const to = view.orderGoal?.pos ?? this.goal;
      if (to && horizontalDistance(me.pos, to) > 1) {
        moveYaw = Math.atan2(to.x - me.pos.x, to.z - me.pos.z);
        moveScale = 1;
        if (doing === 'noPath') doing = 'goal';
      }
    }
    const up = this.upForAir(view);
    if (up) {
      this.jumpNext = true;
      if (up.off !== null) {
        moveYaw = up.off;
        moveScale = 1;
        backOff = strafe = false;
      }
    }
    // Just out of the plane, well above where it is going: the canopy straight away (jump, held as a player pulls the
    // cord), so it has the whole way down to steer in. The automatic opener waited until 28 m over whatever was
    // below: over a mesa's edge, that was below its top.
    if (this.bailedOut && me.grounded === false && !me.chute) {
      const to = view.orderGoal?.pos ?? this.goal;
      if (!to || me.pos.y - to.y > 12) this.jumpNext = true;
    }

    // No line on the target from here (clearShot): up from a crouch or prone; already standing, step aside
    // (and give up a cover spot it can't shoot from).
    const noLine = target && this.shotBlocked && tick < this.shotBlocked.until ? this.shotBlocked : null;
    if (noLine && (this.state === 'engage' || this.state === 'cover')) {
      stance = 0;
      if (noLine.side) {
        if (this.cover && this.peekPhase === 'peek') this.cover = null;
        if (moveYaw === null && !sprint && !backOff) strafe = true;
      }
    }

    // Corner checks and room clearing while moving through the map (not in a fight).
    const travelling = this.state === 'advance' || this.state === 'chase' || this.state === 'investigate' || this.state === 'hold';
    // (Not going down stairs: a switchback's landing is a sharp turn of the route, and pieing it, or clearing the
    // flight below as a room, turned the look, and the body with it, back up the stairs while it walked down:
    // onStairs. Going up, the next flight is ahead of it, and the checks stay: a fort's stairs are where attackers
    // come over the wall.)
    const corner = this.path[this.pathIndex];
    // (Nor on a ladder or at its end about to take it: the look keeps to the ladder's way, lookAlongPath.)
    if (travelling && !target && moveYaw !== null && !sprint && corner && ((this.onStairs(view, corner) && this.stairDown) || me.climbing || this.onSteepLeg())) {
      this.pie = null;
      this.clearing = null;
    } else if (travelling && !target && moveYaw !== null && !sprint) {
      const r = this.checkCorners(view);
      if (r.pause !== undefined) {
        moveScale = Math.min(moveScale, r.pause);
        if (r.pause === 0) {
          moveYaw = null;
          doing = 'corner';
        }
      }
      if (r.look && !this.throwPlan) {
        this.lookAt(view, r.look, 0);
        lookDone = true;
      }
    } else if (target) {
      this.pie = null;
      this.clearing = null;
    }

    // An enemy winding up a blast of force with it in front: out of the cone (docs/BOTS.md, "The Repulsion Cannon").
    if (view.wails || this.wailDodge) this.hearWails(view);
    // An enemy vehicle bearing down: out of its path, whatever else was going on (still shooting unless it is close).
    const dodge = this.dodge && tick < this.dodge.until ? this.dodge : null;
    if (dodge) {
      // (Not off an edge the fall from which would kill or hurt it: along it, by the least turn; with no way, it holds.)
      const yaw = BOT_SWITCHES.edges ? this.runClear(view, dodge.yaw) : dodge.yaw;
      if (yaw !== null) dodge.yaw = yaw;
      moveYaw = yaw;
      moveScale = 1;
      backOff = false;
      strafe = false;
      stance = 0;
      sprint = dodge.sprint;
      doing = 'dodge';
    }

    // Grenade throw in progress: line it up and let go.
    let throwNow = false;
    if (this.throwPlan) {
      if (tick > this.throwPlan.until) this.throwPlan = null;
      else {
        this.turnToward(this.throwPlan.yaw, this.throwPlan.pitch);
        lookDone = true;
        wantFire = false;
        if (Math.abs(angleDelta(this.yaw, this.throwPlan.yaw)) < 0.03 && Math.abs(this.pitch - this.throwPlan.pitch) < 0.03) {
          throwNow = true;
          // A big blast landing close: run from where it comes down until it has gone off.
          const away = this.throwPlan.clear;
          if (away) this.dodge = { yaw: Math.atan2(me.pos.x - away.x, me.pos.z - away.z), until: tick + Math.round(TICK_RATE * ((this.throwPlan.fuse ?? 3) + 0.3)), sprint: true };
          this.throwPlan = null;
          this.nextThrow = tick + Math.round(TICK_RATE * (6 + this.rng() * 6));
          // Let it go off before walking in after it.
          if (this.pie) this.pie.until = Math.max(this.pie.until, tick + Math.round(TICK_RATE * 2.8));
        }
      }
    }

    if (this.throwPlan || throwNow) doing = 'throw';

    // Between fights, a long open leg of its way: at a run, facing its way (Running between fights). After the corner
    // checks: a corner or a doorway it is checking, it walks to.
    if (mayRun && !sprint && !target && !underFire && moveYaw !== null && moveScale >= 1 && !lookDone && !atButton && !this.throwPlan && !throwNow && tick >= this.scanUntil && !this.holdStill && this.travelRun(view, moveYaw)) {
      sprint = true;
      lookDone = true;
      this.runTicks++;
    } else this.running = false;

    if (!lookDone && !atButton) {
      if (tick < this.scanUntil) {
        // A look round, dwelling on each angle in turn (from its own first one).
        const k = Math.floor((this.scanUntil - tick) / SCAN_DWELL_TICKS);
        this.turnToward(this.scanYaw + SCAN_OFFS[(k + this.beat) % SCAN_OFFS.length]!, 0);
        if (moveYaw === null) doing = 'scan';
      } else if (this.holdStill) {
        // Waiting for a lift, or riding it: look about (a sweep and a glance back now and then), not at the shaft.
        const corner = this.path[this.pathIndex];
        const t = tick + this.phase;
        const base = corner ? Math.atan2(corner.x - me.pos.x, corner.z - me.pos.z) : this.yaw;
        const g = this.glanceAt(view, base, 1.1, 1.5, true);
        this.turnToward(g.yaw + (t % (TICK_RATE * 7) < TICK_RATE ? Math.PI * 0.8 : 0), g.pitch);
      } else if (this.state === 'chase' && this.lastKnown && horizontalDistance(me.pos, this.lastKnown.pos) < 30 && this.canSee(view, ctx.eye, this.lastKnown.pos)) {
        // Keep the gun on where they were while closing in.
        this.lookAt(view, this.lastKnown.pos, 1.2);
      } else this.lookAlongPath(view);
    }

    // (A mine gone while it was looking for a way round it, shot, set off or run out: no more looking.)
    if (this.viaSearch && !view.prox?.some((m) => m.id === this.viaSearch!.id)) this.viaSearch = null;
    // (A teammate come into the blast of the one it is shooting: it holds its fire, and waits as before setting out to.)
    const shooting = this.popPlan && view.prox?.find((m) => m.id === this.popPlan!.id);
    if (shooting && this.allyNear(view, shooting.pos.x, shooting.pos.y + 0.9, shooting.pos.z, shooting.blast + 0.5)) this.popPlan = null;
    // An enemy's Proximity Mine on its way: round it, or shot from outside its blast.
    if (view.prox?.length && moveYaw !== null && !this.popPlan) {
      const way = this.proxWay(view, moveYaw, !!target);
      if (way !== undefined) {
        moveYaw = way;
        if (way === null) doing = 'hazard';
      }
    }
    // Stopped by a mine this tick, on its way here or at the step it takes (below): how long it has waited (blockedSince).
    let mined = false;
    if (moveYaw !== null && this.hazardAhead(view, moveYaw)) {
      const m = !target && !this.popPlan ? this.mineAhead(view, moveYaw) : null;
      if (m) this.waitAtMine(view, m);
      moveYaw = null;
      doing = 'hazard';
      mined = true;
    }
    // Going somewhere (or fighting on the move), as opposed to only being nudged aside by a teammate: what stuck checks judge.
    const meaning = moveYaw !== null || backOff || strafe || this.unwedge !== null;
    moveYaw = this.separate(view, moveYaw, !target && !strafe && !backOff);
    // Held where it stands while it pushed (planUnwedge): straight the way it is trying, whatever else it was after.
    // (Fernwood Moon's ramp side edge held a bot pushing toward the ramp for the rest of a match, 46 s.)
    const unwedge = this.unwedgeYaw(view, tick);
    if (unwedge !== null) {
      moveYaw = unwedge;
      sprint = false;
      doing = 'unwedge';
    }
    // On a floor that gives way when stood on: across it without slowing, or off it to sound ground (offGiveWay).
    const giveWay = unwedge === null ? this.offGiveWay(view, moveYaw) : null;
    if (giveWay && !giveWay.cross) {
      moveYaw = giveWay.yaw;
      backOff = false;
      doing = giveWay.yaw === null ? 'hazard' : 'stepOff';
    }

    // A door by hand on the next metres of its way: it looks at it and opens it as it comes, without stopping. Aiming at
    // someone it opens it only if it faces it anyway, until the shut door holds it: then it turns to it for that moment
    // (falling back from them, it stood with its back to the door). A runner looks straight ahead, too, until one holds it.
    let openDoor = false;
    const hand = view.handDoors && moveYaw !== null && !this.pressPlan && !this.holdStill && !me.climbing ? this.handDoorAhead(view) : null;
    const eye = { x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z };
    // (For a moment, not at once: whoever starts or turns in a fight is slow for a tick or two at any door behind it.)
    if (!hand || this.speed >= HAND_HELD_SPEED || distance(eye, hand.at) >= HAND_REACH) this.handSlowFrom = null;
    else this.handSlowFrom ??= tick;
    if (hand && tick - this.handAt >= HAND_AGAIN_TICKS) {
      const a = lookAngles(eye, hand.at);
      const held = this.handSlowFrom !== null && tick - this.handSlowFrom >= HAND_HELD_TICKS;
      if (held) wantFire = sprint = false;
      if (held || (!aimedTarget && !sprint)) {
        this.yaw = yaw0;
        this.pitch = pitch0;
        this.turnToward(a.yaw, a.pitch);
      }
      if (distance(eye, hand.at) < HAND_REACH && Math.abs(angleDelta(this.yaw, a.yaw)) < 0.5 && Math.abs(this.pitch - a.pitch) < 0.4) {
        openDoor = true;
        this.handAt = tick;
      }
    }

    let forward = 0;
    let right = 0;
    // Pace (docs/BOTS.md, "Moving like people"): the way's own (easing into a stop, slower into a sharp turn) on the
    // situation's, eased rather than stepped, and a little of the bot's own out of a fight.
    // In a fight (or under fire) it moves as it means to at once: into cover, out to peek, no easing.
    const calm = !target && !dodge && !underFire && this.state !== 'cover' && this.state !== 'retreat';
    this.calm = calm;
    // (A slow walk already, keeping watch or edging round a corner, isn't slowed further by the way's pace.)
    const paceWant = calm ? moveScale * (moveScale < 0.8 ? 1 : this.pathPace) * this.ownPace : moveScale;
    if (calm) this.pace += (paceWant - this.pace) * (paceWant < this.pace ? PACE_DOWN_K : PACE_UP_K);
    else this.pace = paceWant;
    if (unwedge !== null || giveWay?.yaw != null) this.pace = 1;
    if (moveYaw !== null) {
      if (sprint) {
        // Sprinting means facing where you run (kept through a small turn; started only facing nearly its way).
        this.turnToward(moveYaw, 0);
        const rel = angleDelta(this.yaw, moveYaw);
        forward = Math.cos(rel);
        right = Math.sin(rel);
        if (Math.abs(rel) > (this.sprintKept ? SPRINT_KEEP_RAD : SPRINT_START_RAD) || (calm && this.pathPace < 0.8)) sprint = false;
      } else {
        const rel = angleDelta(this.yaw, moveYaw);
        forward = Math.cos(rel) * this.pace;
        right = Math.sin(rel) * this.pace;
      }
    } else if (backOff) {
      // Backing off: back and a little aside (the side it chose at the start of it), not straight back.
      const side = this.backSide(view, tick);
      if (side === 2) backOff = false;
      else {
        forward = -0.8 * (side ? Math.cos(BACK_ANGLE) : 1);
        right = 0.8 * Math.sin(BACK_ANGLE) * side;
      }
    }
    // On or waiting for a lift: stand still; at a button: stop, aim at it and press.
    let pressNow = openDoor;
    if (this.holdStill) {
      forward = 0;
      right = 0;
      doing = 'lift';
    }
    const plan = this.pressPlan;
    if (plan) doing = 'press';
    // (Aiming at someone, it fights first: turning to the button as well, it did neither.)
    if (plan && !aimedTarget && this.pressReach(me, plan)) {
      forward = 0;
      right = 0;
      sprint = false;
      const a = lookAngles({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z }, plan.face);
      // (Only this turn this tick: any other, such as running's turn to face its way, would undo it.)
      this.yaw = yaw0;
      this.pitch = pitch0;
      this.turnToward(a.yaw, a.pitch);
      if (Math.abs(angleDelta(this.yaw, a.yaw)) < 0.3 && Math.abs(this.pitch - a.pitch) < 0.3) {
        pressNow = true;
        this.pressedDoor = plan.door;
        this.pressPlan = null;
        this.pressedAt = tick;
        this.path = [];
        this.goal = null;
        this.lastPathTick = -Infinity;
      }
    }
    if (strafe) {
      this.updateStrafe(tick);
      right = clamp(right + this.strafeDir * 0.7, -1, 1);
    }
    // Any step (a strafe, backing off, a teammate's nudge, not only its route) that would take it onto a Gravity Inverter it
    // knows of: it holds still this tick, and a strafe turns the other way.
    if (view.mines && (forward !== 0 || right !== 0)) {
      const wx = Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right;
      const wz = Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right;
      const m = this.mineAhead(view, Math.atan2(wx, wz));
      if (m) {
        // (It waits and shoots here as on its way: nudged onto it off a way that is clear, it stood there for good.)
        if (!target && !this.popPlan) this.waitAtMine(view, m);
        mined = true;
        forward = 0;
        right = 0;
        if (strafe) this.strafeDir = -this.strafeDir;
        doing = 'hazard';
      }
    }
    if (!mined) this.blockedSince = -1;
    // Fighting: ease direction changes (no stutter-steps); travelling, follow the route's turns closely (no clipping corners).
    [forward, right] = this.smoothMove(forward, right, !!target || tick - this.lastTargetTick < TICK_RATE || strafe || backOff || this.state === 'retreat');
    // A step (a fight's, backing off, a nudge, the way on with no route) into a hole where a floor that gives way was
    // (a bridge's slab, a trapdoor) and with nothing under it: it holds still this tick, and a strafe turns the other
    // way. (Going along the hole's edge instead was tried: on a bridge that took bots off its sides, 160 falls to 229.) (Its route keeps off ground that's gone; the hop of an escape and a parkour link jump on purpose.)
    if (view.holes && (forward !== 0 || right !== 0) && !this.escape && !this.link && me.grounded !== false) {
      const wx = Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right;
      const wz = Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right;
      if (this.holeAhead(view, Math.atan2(wx, wz))) {
        forward = 0;
        right = 0;
        this.moveX = 0;
        this.moveZ = 0;
        if (strafe) this.strafeDir = -this.strafeDir;
        doing = 'hazard';
        this.holeStops++;
      }
    }
    // A fight's sidestep, or a run clear with no way left, that would take it off an edge into a fall that kills or hurts
    // (edgeAhead): it holds still this tick, and a strafe turns the other way.
    // (In the air too: a fight's hop carries it over just as well.)
    if (BOT_SWITCHES.edges && (strafe || dodge) && (forward !== 0 || right !== 0) && !this.escape && !this.link && !this.padFlight) {
      const wx = Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right;
      const wz = Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right;
      if (this.edgeAhead(view, Math.atan2(wx, wz), HOLE_AHEAD)) {
        forward = 0;
        right = 0;
        this.moveX = 0;
        this.moveZ = 0;
        if (strafe) this.strafeDir = -this.strafeDir;
        doing = 'hazard';
      }
    }
    // Any other step of a fight on foot that would take it into lava (its route's corner cut, closing in), or out of its
    // depth off the bank it fights from: the nearest way that doesn't, or it holds still this tick. (Not on a route
    // outside a fight: those run 0.8 m off an edge, nearer than this looks, and turned away from it bots pushed against
    // Sky Islands' parked aircraft.)
    if ((view.burnsAt || (view.deepAt && !wades)) && this.state === 'engage' && (forward !== 0 || right !== 0) && !this.escape && !this.link && !this.padFlight && me.grounded !== false) {
      const wx = Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right;
      const wz = Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right;
      const way = Math.atan2(wx, wz);
      const to = this.offLiquid(view, way, !wades);
      if (to !== way) {
        const speed = to === null ? 0 : hypot(wx, wz);
        this.moveX = Math.sin(to ?? 0) * speed;
        this.moveZ = Math.cos(to ?? 0) * speed;
        forward = Math.sin(this.yaw) * this.moveX + Math.cos(this.yaw) * this.moveZ;
        right = Math.cos(this.yaw) * this.moveX - Math.sin(this.yaw) * this.moveZ;
        sprint = false;
        if (strafe) this.strafeDir = -this.strafeDir;
        doing = 'hazard';
      }
    }
    // On a parkour link of its route: run it as the build played it (facing its way, full ahead, jump at the takeoff).
    const pk = this.link && (moveYaw !== null || this.link.jumped >= 0 || this.link.left >= 0) ? this.parkourMove(view) : null;
    if (pk) {
      this.yaw = pk.yaw;
      forward = pk.wait ? 0 : pk.forward;
      right = 0;
      this.moveX = Math.sin(pk.yaw) * forward;
      this.moveZ = Math.cos(pk.yaw) * forward;
      doing = 'parkour';
      strafe = false;
    }
    // Thrown by a jump pad: the pad carries it, its input let go (its route, a fight or a retreat behind it would pull
    // it back short of the landing).
    if (this.padFlight) {
      forward = 0;
      right = 0;
      this.moveX = 0;
      this.moveZ = 0;
      sprint = false;
      strafe = false;
    }

    let buttons = 0;
    // Fire through the aim model's trigger discipline.
    const reacted = target ? this.mayFire(view, target) : true;
    let pull = false;
    const ta = simProfile.on ? performance.now() : 0;
    // A sniper on its spot takes only a calculated shot (bots/sniper.ts goodShot): it keeps the target in its scope and
    // waits rather than give the spot away on a poor one.
    const sniping = !!target && !!sol && wantFire && this.sniping(view, def);
    if (sniping && !goodShot({ dist: sol!.dist, reach: botBand(def!)[1], lateral: this.aim.speedAcross(ctx.eye, target!.pos), facing: facingOf(target!, me.pos), settled: this.aim.settledOn(sol!), tracked: this.aim.trackedTicks(tick) / TICK_RATE })) {
      wantFire = false;
      if (tick % TICK_RATE === 0) this.heldShots++;
      this.aim.trigger(ctx, { yaw: this.yaw + 9, pitch: 0, dist: 1, halfAngle: 0 }, this.yaw, this.pitch, false);
    } else if (def?.projectile?.emp) pull = false; // (Its own finger on that trigger, below: letting go fires it.)
    else if (wantFire && sol && !sprint) pull = this.aim.trigger(ctx, sol, this.yaw, this.pitch, reacted, this.shotCheck(view, ctx, sol, target));
    else this.aim.trigger(ctx, { yaw: this.yaw + 9, pitch: 0, dist: 1, halfAngle: 0 }, this.yaw, this.pitch, false);
    if (simProfile.on) simProfile.add('botAim', performance.now() - ta);
    if (pull) buttons |= BUTTON_FIRE;
    // A sniper moves on after a shot or two (the shot told them where it is), and when it's spotted.
    if (pull && sniping) this.sniperShot(tick);
    else if (sniping && facingOf(target!, me.pos) > SPOTTED_FACING && this.aim.trackedTicks(tick) > TICK_RATE * 1.5) this.relocate(tick, 0.2);
    // Scoped weapons are fired through the scope (they spray from the hip); not up close (a sniper waiting on its shot
    // keeps it up).
    const sDist = (sol as AimSolution | null)?.dist ?? 0;
    if ((wantFire || sniping) && def?.view.zoomFov && !def.alt && sDist > 7) buttons |= BUTTON_ZOOM;
    if (throwNow) buttons |= BUTTON_THROW;
    // A mine in its way to shoot (popPlan): nobody to fight, it stops, aims at it and fires (a pull every other tick,
    // so a semi-automatic fires again; held every tick for a gun that winds up first, the Railgun: let go every other
    // tick, its wind-up never built and it stood there pulling).
    const pop = this.popPlan;
    if (pop && (tick > pop.until || !!target || !(view.mines?.some((m) => m.id === pop.id) || view.prox?.some((m) => m.id === pop.id)) || !this.canPop(view, pop.pos))) this.popPlan = null;
    else if (pop) {
      forward = 0;
      right = 0;
      sprint = false;
      doing = 'hazard';
      const a = lookAngles(ctx.eye, { x: pop.pos.x, y: pop.pos.y + 0.1, z: pop.pos.z });
      this.yaw = yaw0;
      this.pitch = pitch0;
      this.turnToward(a.yaw, a.pitch);
      if (Math.abs(angleDelta(this.yaw, a.yaw)) < 0.02 && Math.abs(this.pitch - a.pitch) < 0.02 && (tick % 2 === 0 || !!this.heldWeapon(view)?.def.windupTicks)) {
        buttons |= BUTTON_FIRE;
        if (!this.popFired) this.minesPopped++;
        this.popFired = true;
      }
    } else this.popFired = false;

    // Reload: when empty; topping up only when nobody is in sight, or from behind cover.
    const held = this.heldWeapon(view);
    const inCoverHidden = !!this.cover && this.peekPhase === 'hide' && horizontalDistance(me.pos, this.cover.pos) < 0.8;
    if (held && held.def.magazine > 0 && held.reserve > 0 && !view.reloading) {
      if (held.mag === 0 || (!target && held.mag < held.def.magazine / 2) || (inCoverHidden && held.mag < held.def.magazine * 0.6)) buttons |= BUTTON_RELOAD;
    }
    // A melee weapon with a barrel (the Battle Axe's blunderbuss): swing within reach, fire the barrel at a
    // target a few steps beyond it, and load the barrel again when nobody is that close. A barrel that comes first
    // (AltFire.first: the Battle Axe is a shotgun first) fires at arm's length too, the swing for when it is empty.
    const barrel = held && held.def.kind === 'melee' && held.def.alt?.kind === 'hitscan' ? held.def.alt : null;
    if (held && barrel) {
      const loaded = (held.alt ?? 0) >= barrel.cost;
      const s = sol as AimSolution | null;
      const lined = !!s && Math.abs(angleDelta(this.yaw, s.yaw)) < s.halfAngle + 0.05 && Math.abs(this.pitch - s.pitch) < s.halfAngle + 0.08;
      if (wantFire && s && loaded && reacted && lined && !sprint && (!!barrel.first || s.dist > held.def.range + 0.6) && s.dist < barrelReach(barrel) && !view.reloading) {
        buttons |= BUTTON_ALT;
        buttons &= ~BUTTON_FIRE;
      }
      const near = !!target && horizontalDistance(me.pos, target.pos) < barrelReach(barrel) + 4;
      if (barrel.reload && !view.reloading && held.reserve > 0 && (held.alt ?? 0) < (barrel.max ?? 1) && (!target || (!near && !loaded))) buttons |= BUTTON_RELOAD;
    }
    // A spear (inHand): poke within reach; a target a few steps beyond, and the spear in hand, gets it thrown (its
    // second trigger; aim.ts lifts and leads for the throw). Picking it up again is the pickup goal's (lying spears).
    const spear = held && inHand(held.def) && held.def.alt?.kind === 'projectile' ? held.def.alt : null;
    if (held && spear && held.mag >= spear.cost) {
      const s = sol as AimSolution | null;
      const lined = !!s && Math.abs(angleDelta(this.yaw, s.yaw)) < s.halfAngle + 0.05 && Math.abs(this.pitch - s.pitch) < s.halfAngle + 0.08;
      if (wantFire && s && reacted && lined && !sprint && s.dist > held.def.range + 1 && s.dist < SPEAR_THROW_REACH && !view.reloading) {
        buttons |= BUTTON_ALT;
        buttons &= ~BUTTON_FIRE;
      }
    }
    // An oil slicker: puddles round the target first, then its igniter (the second trigger) sets them alight, about
    // once every three seconds of the fight (its puddles last far longer, so there is always some to light).
    const igniter = held && held.def.projectile?.zone?.kind === 'oil' && held.def.alt?.projectile?.ignites ? held.def.alt : null;
    if (igniter && pull && held!.mag >= igniter.cost && (tick + this.phase) % (TICK_RATE * 3) >= TICK_RATE * 2.2) buttons = (buttons & ~BUTTON_FIRE) | BUTTON_ALT;
    // A freeze blast (the Freeze Ray's second trigger): at a target up close who isn't frozen yet, whenever it is ready
    // (its own cooldown, the heat bar); then the beam on the one held in the ice.
    const blast = held && held.def.alt?.ammo === 'heat' && held.def.alt.projectile?.status?.kind === 'freeze' ? held.def.alt : null;
    if (blast && pull && target && !target.frozen && held!.altReady !== false && horizontalDistance(me.pos, target.pos) < FREEZE_BLAST_REACH) buttons = (buttons & ~BUTTON_FIRE) | BUTTON_ALT;
    // A shield on the off arm (the shield in hand, or beside a blade with no second trigger of its own: sim/offhand.ts):
    // raised in front while closing on a target within SHIELD_RAISE_REACH (rounds at its face mostly stop there), down
    // further off to sprint. Swings still go while it is up.
    if (held && target && !(buttons & BUTTON_ALT) && horizontalDistance(me.pos, target.pos) < SHIELD_RAISE_REACH && raisableShield(held.def, view.inventory.map((w) => w.def))) buttons |= BUTTON_ALT;
    // Dry up close: punch or kick (quick melee) rather than click an empty gun.
    if (target && held && held.def.kind !== 'melee' && !held.def.projectile?.disc && held.def.magazine > 0 && held.mag === 0 && held.reserve === 0 && horizontalDistance(me.pos, target.pos) < 2 && (tick + this.phase) % 12 === 0) {
      buttons |= BUTTON_MELEE;
      buttons &= ~BUTTON_FIRE;
    }
    if (view.reloading && !this.berserker && target && moveYaw === null) stance = Math.max(stance, 1) as Stance;
    // Badly hurt and hidden: lie flat.
    if (hurt && inCoverHidden && this.tactical > 0.5) stance = 2;

    // Under spawn protection: get your bearings first. Firing drops the shield, so a bot holds its fire (aiming on)
    // until the shield is about to go, unless someone is right on top of it.
    if (buttons & (BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE) && this.holdingForShield(me, target, tick)) buttons &= ~(BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE);
    if (pressNow) buttons |= BUTTON_USE;
    // At a zipline on the route: grab it (E once; the line does the rest).
    if (this.zipPress && !me.riding && tick - this.lastUseTick > 15) {
      buttons |= BUTTON_USE;
      this.lastUseTick = tick;
    }
    if (this.zipPress || me.riding) doing = 'zip';
    this.zipPress = false;
    // Beside an ammo box (a `box_` pickup, sim/resupply.ts) or at a Supply Buggy's tailgate (a `supply_` pickup:
    // Match.withSupplyStops) and short: E there resupplies (once a second while short).
    if (!me.riding && !pressNow && tick - this.lastUseTick > TICK_RATE && this.wantsResupply(view)) {
      const stop = view.pickups.find((p) => p.available && (p.id.startsWith('box_') || p.id.startsWith('supply_')) && Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z) < (p.id.startsWith('box_') ? AMMO_BOX_REACH - 0.2 : 1.3) && Math.abs(p.pos.y - me.pos.y) < 1.2);
      if (stop) {
        buttons |= BUTTON_USE | BUTTON_USE_HOLD;
        this.lastUseTick = tick;
      }
    }
    // In water that is over its eyes as it crouches or lies, not as it stands: up, or it would drown there, taking cover.
    if (stance > 0 && view.deepAt?.({ x: me.pos.x, y: me.pos.y + STANCES[stance].eye * (me.size ?? 1) - 1, z: me.pos.z })) stance = 0;
    // A tall body on a route under a low roof (no way round it: lowRoute) ducks where it can't stand, as a player does.
    // Only then: on every other route it goes round, and keeps its sprint (a carrier that crouched home lost captures).
    if (this.lowRoute && moveYaw !== null && this.mustDuck(view, moveYaw)) {
      stance = Math.max(stance, 1) as Stance;
      sprint = false;
      this.duckTicks++;
    }
    // Only the stances its body can take: a floater stays up, a glider goes prone or stands (sim/constants.ts stanceFor).
    stance = stanceFor(view.self.locomotion, stance);
    if (sprint && moveYaw !== null && forward > 0.3) buttons |= BUTTON_SPRINT;
    else if (stance === 2) buttons |= BUTTON_PRONE;
    else if (stance === 1) buttons |= BUTTON_CROUCH;
    this.sprintKept = (buttons & BUTTON_SPRINT) !== 0;
    // Straight out of a sprint, a crouch would slide (sim/moves.ts): only when the bot means to (inCover's slide); any
    // other crouch waits a tick, for the sprint to end.
    if (buttons & BUTTON_CROUCH && view.self.sprinting && !(tick < this.slideUntil)) buttons &= ~BUTTON_CROUCH;

    // Arena bots hop (harder to hit, faster through the air): on the Arena style all the time while they
    // strafe or run; ARENA characters on the Mixed style only in a fight, and less often (arenaHop).
    if (this.arena && me.grounded && stance === 0 && tick >= this.nextHop) {
      const fighting = !!target || underFire;
      const gap = arenaHop(this.profile.hop === 'always', fighting, strafe, forward > 0.6 && !sprint);
      if (gap) {
        this.jumpNext = true;
        this.nextHop = tick + Math.round(TICK_RATE * (gap[0] + this.rng() * (gap[1] - gap[0])));
      }
    }
    this.meantToMove = meaning && (forward !== 0 || right !== 0);
    // Crossing off a cut-off patch (planEscape): hop when the way across holds it up (a step too high to walk up, a lip).
    if (this.escape && moveYaw !== null) {
      doing = 'escape';
      if (this.meantToMove && me.grounded && this.pathIndex >= this.path.length - 1 && this.speed < 1.5 && tick - this.hopAt > 18) {
        this.jumpNext = true;
        this.hopAt = tick;
        // A jump clears about 1.1 m; tucking the legs up in the air (as players do) about 1.5 (ESCAPE_RISE).
        this.tuckHop = this.escape.across.y - me.pos.y > 1;
      }
    }
    // Over the rail before a ladder's ledge, or back from it (NavWorld.ledges), or at the head of one it goes down by (railAtHead): a hop as soon as the rail holds it up.
    if (this.headHop && (me.climbing || (me.grounded && tick - this.hopAt > 3))) this.headHop = null;
    if (moveYaw !== null && this.meantToMove && me.grounded && !this.escape && this.speed < 1.5 && tick - this.hopAt > 18) {
      this.headHop = this.railAtHead(view, moveYaw);
      if (this.headHop || (view.nav.ledges.length && this.overRail(view))) {
        this.jumpNext = true;
        this.hopAt = tick;
      }
    }
    if (me.grounded) {
      if (tick - this.hopAt > 2) this.tuckHop = false;
    } else if (this.tuckHop) buttons = (buttons & ~(BUTTON_SPRINT | BUTTON_PRONE)) | BUTTON_CROUCH;
    this.doing = doing;
    // (Not off a ladder in mid-air: letting go halfway up a tall one is a fall that hurts. Standing at its top or
    // foot, a hop is what gets you on or off it.)
    // (Strafing on the spot in a fight isn't being stuck: its runs reverse when something stops them, updateStrafe; a
    // stuck recovery there only threw away its cover and route. Going somewhere, or backing off, is judged.)
    if ((this.checkStuck(view, this.meantToMove && (moveYaw !== null || backOff), STANCES[stance].speed * PLAYER.runSpeed * Math.min(1, hypot(forward, right))) && (!me.climbing || me.grounded)) || this.jumpNext) {
      buttons |= BUTTON_JUMP;
      this.jumpNext = false;
    }
    const slab = this.underSlab(view);
    const rungs = me.climbing && me.grounded === false && !pk && view.ladders ? ladderAt(view.ladders, me.pos, true) : null;
    // (No keys into the wall while it pushes off: they outweigh the push.)
    if (slab === 'hold') [forward, right] = [Math.cos(angleDelta(this.yaw, this.slabYaw)), Math.sin(angleDelta(this.yaw, this.slabYaw))];
    else if (slab) [forward, right] = [slab === 'down' ? -1 : 0, 0];
    // On a ladder's rungs it goes on along its route wherever it looks: up when its next corner (none yet: its goal) is nearer the top's height than
    // the foot's (unless it looks well away from the rungs: nobody climbs up like that), down otherwise. (With that corner straight under it, or its
    // enemy beside it, its keys came out sideways or not at all, and it hung there; with no route yet it walked off them towards its goal.)
    else if (rungs && (this.path[this.pathIndex] || target || moveYaw !== null)) {
      const c = this.path[this.pathIndex] ?? (moveYaw === null ? null : this.goal);
      const up = !!c && c.y > rungs.pos.y + rungs.height / 2 && Math.cos(this.yaw - rungs.yaw) < 0.15 && this.pitch > -0.55;
      [forward, right] = rungKeys(rungs, me.pos, this.yaw, up);
    } else if (this.headHop) {
      // Over the rail at a ladder's head: it makes for just before the rungs and comes down there, where they catch it. (Off the ground
      // with the key held back, a plain jump: a mantle's push over the rail carries a body 3 m out, past them.)
      const l = this.headHop;
      const dx = l.pos.x + Math.sin(l.yaw) * RUNGS_CATCH - me.pos.x;
      const dz = l.pos.z + Math.cos(l.yaw) * RUNGS_CATCH - me.pos.z;
      const turn = angleDelta(this.yaw, Math.atan2(dx, dz));
      const key = tick - this.hopAt < 3 ? MANTLE.forward - 0.05 : Math.min(1, hypot(dx, dz) * 4);
      [forward, right] = [Math.cos(turn) * key, Math.sin(turn) * key];
    }
    if (slab === 'push') buttons |= BUTTON_JUMP;
    // A parkour link's own presses only (no shot, scope, stance or stray hop while it runs and jumps).
    if (pk) buttons = (buttons & ~(BUTTON_JUMP | BUTTON_CROUCH | BUTTON_PRONE | BUTTON_SPRINT | BUTTON_FIRE | BUTTON_ZOOM | BUTTON_ALT)) | pk.buttons;
    // Peeking round tall cover this tick: lean out that way (sim/moves.ts; the match keeps it off walls).
    else if (this.leanTick === tick) buttons |= this.leanSide > 0 ? BUTTON_LEAN_RIGHT : BUTTON_LEAN_LEFT;
    // Getting in: use when close enough to the planned mount.
    if (this.state === 'mount' && this.mountPlan) {
      const m = view.mounts?.find((x) => x.index === this.mountPlan!.index);
      // (The match's own rule: near its centre or its hull, sim/mounts.ts enterReach.)
      if (m && inBoardingReach(m, me.pos) && tick - this.lastUseTick > 20) {
        buttons |= BUTTON_USE;
        this.lastUseTick = tick;
        this.boardTry ??= { index: m.index, tick };
        this.boarding.tries++;
      }
    }
    // (Holding a target out of sight: it steers too, its look on where they were, no fire: a crowd's bots hold often.)
    this.steerable = aimedTarget && (wantFire || !!this.unseen) && !sprint && !dodge && !throwNow && !pressNow && !this.throwPlan && !this.pressPlan && !this.holdStill && this.state !== 'mount' && !this.link && !this.headHop && !me.holding;
    if (def?.projectile?.emp) {
      this.steerable = false;
      const at = sol as AimSolution | null;
      if (this.emp.trigger(view, ctx.eye, def, wantFire && at && !sprint ? at : null, this.yaw, this.pitch, reacted)) buttons |= BUTTON_FIRE;
    }
    const planting = this.plantStep(view, tick);
    if (planting) {
      // Bringing the shield up to set it down: nothing else on the trigger meanwhile.
      buttons &= ~(BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE | BUTTON_SPRINT);
      buttons |= planting.buttons;
    }
    const weapon = planting?.weapon ?? this.chooseWeapon(view, target);
    const input: PlayerInput = { seq, forward, right, yaw: this.yaw, pitch: this.pitch, buttons, weapon };
    // Switchable fire modes: a burst up close, single shots further out (bots/fireModePick.ts).
    const modeDef = (weapon ? view.inventory.find((w) => weaponCode(w.def) === weapon)?.def : undefined) ?? this.heldDef(view);
    if (modeDef?.fireModes) {
      const mode = botFireMode(modeDef, target ? horizontalDistance(me.pos, target.pos) : null, this.fireModes.get(modeDef.id) ?? 0);
      this.fireModes.set(modeDef.id, mode);
      input.fireMode = mode;
    }
    return input;
  }

  /**
   * A steering tick (big matches, a fighting bot between its full thinks:
   * Match.runBots): no new decisions or route, but perception runs when it is
   * due (so a bot notices as fast as when it thinks every tick), the aim keeps
   * tracking the target, the trigger discipline runs, and the move carries on
   * in the same direction over the ground. Null when the bot should think in
   * full: it wasn't simply aiming at its target, perception picked another
   * target or lost it, or a decision is due.
   */
  steer(view: BotWorldView): { forward: number; right: number; yaw: number; pitch: number; fire: boolean; zoom: boolean } | null {
    const me = view.self;
    if (!this.steerable || !me.alive || this.targetSlot === null) return null;
    const held = this.unseen;
    const tick = view.tick;
    this.nowTick = tick;
    if ((tick + this.slot) % DECIDE_TICKS === 0) return null;
    // Under fire or hurt: think it over (take cover, turn to the shooter).
    if (me.health < this.lastHealth || (view.shotAt && tick - view.shotAt.tick <= 1)) return null;
    if ((tick + this.slot) % this.difficulty.perceptionIntervalTicks === 0) {
      const was = this.targetSlot;
      this.perceive(view);
      if (this.targetSlot !== was || this.unseen !== held) return null;
    }
    if (held) {
      // Holding a target out of sight: the look stays on where they were, the move carries on, no fire.
      this.lookAt(view, held.pos, STANCES[held.stance ?? 0].height * 0.6);
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      return { forward: sin * this.moveX + cos * this.moveZ, right: cos * this.moveX - sin * this.moveZ, yaw: this.yaw, pitch: this.pitch, fire: false, zoom: false };
    }
    let target: CombatantView | undefined;
    for (const o of view.others) {
      if (o.slot === this.targetSlot) {
        target = o;
        break;
      }
    }
    if (!target?.alive) return null;
    const ctx = this.aimContext(view);
    const ta = simProfile.on ? performance.now() : 0;
    const aimed = this.aimed;
    aimed.slot = target.slot;
    aimed.pos = this.aimPos(ctx.weapon, target);
    aimed.stance = this.aimStance(ctx.weapon, target) ?? 0;
    aimed.size = target.size ?? 1;
    this.aim.track(ctx, aimed);
    const sol = this.aim.solve(ctx, aimed);
    this.turnToward(sol.yaw, sol.pitch);
    const fire = this.aim.trigger(ctx, sol, this.yaw, this.pitch, this.mayFire(view, target), this.shotCheck(view, ctx, sol, target)) && !this.holdingForShield(me, target, tick);
    if (simProfile.on) simProfile.add('botAim', performance.now() - ta);
    this.lastTargetTick = tick;
    // The same smoothed movement over the ground, seen from the new facing.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const def = ctx.weapon;
    return { forward: sin * this.moveX + cos * this.moveZ, right: cos * this.moveX - sin * this.moveZ, yaw: this.yaw, pitch: this.pitch, fire, zoom: !!(def?.view.zoomFov && !def.alt && sol.dist > 7) };
  }

  /**
   * Going for an objective at its last full thought (BotOrderGoal.push; a steering tick's view has no goal): it
   * neither runs between fights (its sprint is the push's own) nor holds a target out of sight (it carries on).
   */
  private onPush = false;

  /** Scratch for steer()'s aim target. */
  private readonly aimed: AimTarget = { slot: -1, pos: { x: 0, y: 0, z: 0 }, stance: 0, size: 1 };

  private sightCache = { tick: -Infinity, ok: false };

  /** Line of sight to a spot, rechecked a few times a second (it only steers the look). */
  private canSee(view: BotWorldView, eye: Vec3, p: Vec3): boolean {
    if (view.tick - this.sightCache.tick >= DECIDE_TICKS) {
      const at = { x: p.x, y: p.y + 1.2, z: p.z };
      this.sightCache = { tick: view.tick, ok: view.physics.lineOfSight(eye, at) && !(view.smoke && smokeBlocks(eye, at, view.smoke)) };
    }
    return this.sightCache.ok;
  }

  // ------------------------------------------------------------------ clear shot

  /** Trigger pulls held because the line was blocked (tests and the probe). */
  blockedShots = 0;
  /** Shots and throws held for a teammate in the way with friendly fire on (tests and the probe). */
  allyHeld = 0;
  /** No shooting from here: stand up / step aside to get a line on the target, until `until`. */
  private shotBlocked: { until: number; side: boolean } | null = null;
  private holdFireUntil = -Infinity;
  /** Last clear verdict: when, and the aim and position it was for. */
  private clearAt = { tick: -Infinity, yaw: 0, pitch: 0, x: 0, y: 0, z: 0 };
  private readonly clearCheck: () => boolean;
  private shotView: BotWorldView | null = null;
  private shotCtx: AimContext | null = null;
  private shotSol: AimSolution | null = null;
  private shotTarget: CombatantView | undefined = undefined;
  private readonly shotDir = { x: 0, y: 0, z: 0 };
  private readonly shotPoint = { x: 0, y: 0, z: 0 };

  /** The clear-shot check for this tick's trigger pull (asked by the aim model only when a round would go). */
  private shotCheck(view: BotWorldView, ctx: AimContext, sol: AimSolution, target: CombatantView | undefined): () => boolean {
    // A blast of force in hand: would it put them over an edge or into a hazard? (Then it fires from further out.)
    if (ctx.weapon?.cone) ctx.shove = !!target && this.shoveKills(view, ctx.eye, target, ctx.weapon);
    this.shotView = view;
    this.shotCtx = ctx;
    this.shotSol = sol;
    this.shotTarget = target;
    return this.clearCheck;
  }

  /** Where a shove now would leave `target` (shoveOutcome), worked out at most every SHOVE_EVERY ticks per target. */
  private shoveKills(view: BotWorldView, eye: Vec3, target: CombatantView, def: WeaponDefinition): boolean {
    const c = this.shoveSeen;
    if (c.slot === target.slot && view.tick - c.tick < SHOVE_EVERY) return c.kills;
    c.slot = target.slot;
    c.tick = view.tick;
    c.kills = shoveOutcome(view, eye, target, def.cone!, def.damage) !== null;
    if (c.kills) this.shovesSeen++;
    return c.kills;
  }
  private readonly shoveSeen = { slot: -1, tick: -Infinity, kills: false };
  /** Times it saw a shove that kills (measuring: tools/bots/repulsion.ts). */
  shovesSeen = 0;

  /** A teammate the blast would throw: in the cone (a little wider and longer than it reaches), in sight of the eye. */
  private allyInCone(view: BotWorldView, eye: Vec3, cone: NonNullable<WeaponDefinition['cone']>): boolean {
    const half = ((cone.angle / 2 + 8) * Math.PI) / 180;
    for (const a of view.allies!) {
      if (a.slot === view.self.slot || !a.alive) continue;
      const d = horizontalDistance(eye, a.pos);
      if (d > cone.range + 1 || d < 0.05) continue;
      if (Math.abs(angleDelta(this.yaw, Math.atan2(a.pos.x - eye.x, a.pos.z - eye.z))) > half) continue;
      if (view.physics.lineOfSight(eye, { x: a.pos.x, y: a.pos.y + 1.1, z: a.pos.z })) return true;
    }
    return false;
  }

  /**
   * Would a round fired now reach the target? One ray from the eye (where the
   * sim starts every shot) along the bot's aim, to just short of the aim
   * point. Blocked, the bot holds fire, and works out why with one or two more
   * rays: its wandering aim was on something beside or in front of a target in
   * the open (it corrects, as a person seeing their crosshair on a rock
   * would); only their upper body shows over low cover (it aims higher); or
   * nothing of them can be hit from here (it stands up, or steps aside, for a
   * moment). Lobbed rounds, melee, and shots at vehicles and gun emplacements
   * (their bodies are what it shoots) aren't checked.
   */
  private clearShot(): boolean {
    const view = this.shotView!;
    const ctx = this.shotCtx!;
    const sol = this.shotSol!;
    const target = this.shotTarget;
    const def = ctx.weapon;
    const proj = def?.projectile;
    if (!def || def.kind === 'melee') return true;
    const tick = view.tick;
    if (tick < this.holdFireUntil) return false;
    // A blast of force throws teammates too, friendly fire or not: one in the cone, and it holds its fire.
    if (def.cone && view.allies && view.allies.length > 1 && this.allyInCone(view, ctx.eye, def.cone)) {
      this.blockedShots++;
      this.allyHeld++;
      this.holdFireUntil = tick + BLOCKED_HOLD;
      return false;
    }
    // Friendly fire on: a teammate on the line, or by where a blast goes off, and it holds fire and steps aside.
    if (view.friendlyFire && view.allies && view.allies.length > 1 && this.allyInFire(view, ctx.eye, sol, proj)) {
      this.blockedShots++;
      this.allyHeld++;
      this.holdFireUntil = tick + BLOCKED_HOLD;
      this.clearAt.tick = -Infinity;
      this.steerable = false;
      this.shotBlocked = { until: tick + Math.round(TICK_RATE * (0.6 + (this.phase % 5) * 0.1)), side: true };
      return false;
    }
    if ((proj && proj.gravity > 0) || target?.mounted || target?.object) return true;
    const margin = target ? Math.max(CLEAR_MARGIN, (proj?.splashRadius ?? 0) * 0.7) : SUPPRESS_MARGIN;
    const reach = sol.dist - margin;
    if (reach < 1) return true;
    const eye = ctx.eye;
    const c = this.clearAt;
    if (tick - c.tick < CLEAR_TTL && Math.abs(angleDelta(c.yaw, this.yaw)) < 0.02 && Math.abs(c.pitch - this.pitch) < 0.02 && Math.abs(c.x - eye.x) + Math.abs(c.y - eye.y) + Math.abs(c.z - eye.z) < 0.25) return true;
    // A little under the aim: rounds spread, and a line that only just grazes the top of a wall puts some into it.
    const pitch = this.pitch - CLEAR_UNDER;
    const cp = Math.cos(pitch);
    const dir = this.shotDir;
    dir.x = Math.sin(this.yaw) * cp;
    dir.y = Math.sin(pitch);
    dir.z = Math.cos(this.yaw) * cp;
    if (simProfile.on) simProfile.count('botClearShot');
    if (view.physics.botShotHit(eye, dir, reach) === null) {
      c.tick = tick;
      c.yaw = this.yaw;
      c.pitch = this.pitch;
      c.x = eye.x;
      c.y = eye.y;
      c.z = eye.z;
      return true;
    }
    this.blockedShots++;
    this.holdFireUntil = tick + BLOCKED_HOLD;
    c.tick = -Infinity;
    // Think it over in full next tick (big matches steer between thinks).
    this.steerable = false;
    if (!target) return false;
    // Why: is their body itself behind something, or only the aim?
    const size = target.size ?? 1;
    const height = STANCES[target.stance ?? 0].height * size;
    const p = this.shotPoint;
    p.x = target.pos.x;
    p.z = target.pos.z;
    p.y = target.pos.y + height * 0.6;
    if (view.physics.botShotLine(eye, p)) {
      this.aim.correct();
      return false;
    }
    p.y = target.pos.y + height - 0.3 * size;
    if (view.physics.botShotLine(eye, p)) {
      // Only head and shoulders over the cover: aim there for a while (and, crouched or prone, stand up
      // for a clearer line over it).
      this.aim.raise(tick + TICK_RATE * 1.5);
      this.aim.correct();
      if ((view.self.stance ?? 0) !== 0) this.shotBlocked = { until: tick + Math.round(TICK_RATE * (0.8 + (this.phase % 5) * 0.1)), side: false };
      return false;
    }
    // Nothing of them to hit from here: up from a crouch first; already standing, step aside.
    this.shotBlocked = { until: tick + Math.round(TICK_RATE * (0.8 + (this.phase % 5) * 0.1)), side: (view.self.stance ?? 0) === 0 };
    return false;
  }

  /**
   * Friendly fire on (clearShot): would this shot hurt a teammate? Its line (along the aim, to the aim point) through a
   * teammate's body, or, for a weapon that blows up, a teammate within its blast of where it goes off: the first thing
   * the line strikes short of the aim point (a wall by them), or the aim point itself (a lobbed round lands about
   * there). One world ray, only for a blast with a teammate near the line's end; no allocation.
   */
  private allyInFire(view: BotWorldView, eye: Vec3, sol: AimSolution, proj: ProjectileSpec | undefined): boolean {
    const self = view.self.slot;
    const cp = Math.cos(this.pitch);
    const dx = Math.sin(this.yaw) * cp;
    const dy = Math.sin(this.pitch);
    const dz = Math.cos(this.yaw) * cp;
    const lobbed = !!proj && proj.gravity > 0;
    const blast = proj?.splashRadius ?? 0;
    const hh = dx * dx + dz * dz;
    let nearEnd = false;
    for (const a of view.allies!) {
      if (a.slot === self || !a.alive) continue;
      const size = a.size ?? 1;
      const height = STANCES[a.stance ?? 0].height * size;
      const px = a.pos.x - eye.x;
      const pz = a.pos.z - eye.z;
      if (!lobbed && hh > 1e-6) {
        // Closest approach in plan, and the line's height there against their body's.
        const t = (px * dx + pz * dz) / hh;
        if (t > 0.3 && t < sol.dist) {
          const ox = px - dx * t;
          const oz = pz - dz * t;
          const y = eye.y + dy * t;
          if (ox * ox + oz * oz < (ALLY_LINE_RADIUS * size + ALLY_LINE_SPREAD * t) ** 2 && y > a.pos.y - 0.1 && y < a.pos.y + height + 0.1) return true;
        }
      }
      if (blast > 0) {
        const ex = eye.x + dx * sol.dist - a.pos.x;
        const ez = eye.z + dz * sol.dist - a.pos.z;
        if (ex * ex + ez * ez < (blast + ALLY_BLAST_PAD + CLEAR_MARGIN) ** 2) nearEnd = true;
      }
    }
    if (!nearEnd) return false;
    // Where it goes off: the first thing the line strikes (a wall short of the aim point), else the aim point.
    let at = sol.dist;
    if (!lobbed) {
      const dir = this.shotDir;
      dir.x = dx;
      dir.y = dy;
      dir.z = dz;
      const hit = view.physics.botShotHit(eye, dir, sol.dist);
      if (hit) at = hit.dist;
    }
    const bx = eye.x + dx * at;
    const by = eye.y + dy * at;
    const bz = eye.z + dz * at;
    return this.allyNear(view, bx, by, bz, blast + ALLY_BLAST_PAD);
  }

  /** A living teammate (not itself) within `r` of a point (their body's middle; friendly fire's blasts). */
  private allyNear(view: BotWorldView, x: number, y: number, z: number, r: number): boolean {
    const self = view.self.slot;
    for (const a of view.allies ?? []) {
      if (a.slot === self || !a.alive) continue;
      const ax = a.pos.x - x;
      const ay = a.pos.y + 0.9 * (a.size ?? 1) - y;
      const az = a.pos.z - z;
      if (ax * ax + ay * ay + az * az < r * r) return true;
    }
    return false;
  }

  /**
   * How keen it is to run between fights, 0..1 (RUN): its aggression, its style (berserkers, arena and reckless
   * characters more; methodical ones, snipers and cowards less) and a draw of its own, so a side doesn't move alike.
   */
  private get runKeen(): number {
    const p = this.profile;
    let k = 0.5 + ((p.aggression - 50) / 100) * 0.6 + (this.runDraw - 0.5) * 0.4;
    if (this.berserker || this.arena || hasTag(p, 'RECKLESS')) k += 0.2;
    if (this.methodical || hasTag(p, 'SNIPER') || this.coward) k -= 0.2;
    return clamp(k, 0, 1);
  }

  /** How far (m) its way goes on nearly straight from here: to the first corner that turns more than RUN.bend, a climb, or its end (at most 40). */
  private legAhead(me: CombatantView): number {
    let prev = me.pos;
    let yaw: number | null = null;
    let d = 0;
    for (let i = this.pathIndex; i < this.path.length && d < 40; i++) {
      const c = this.path[i]!;
      const seg = horizontalDistance(prev, c);
      if (seg > 0.3) {
        // (A flight of stairs or a drop is where the next level shows: walked.)
        if (Math.abs(c.y - prev.y) > seg * 0.6) break;
        const y = Math.atan2(c.x - prev.x, c.z - prev.z);
        if (yaw !== null && Math.abs(angleDelta(yaw, y)) > RUN.bend) break;
        yaw = y;
      }
      d += seg;
      prev = c;
    }
    return d;
  }

  /**
   * Running between fights (RUN; owner, 2026-12-11: bots strolled between fights, sprinting 2-4 % of the time): on
   * its way with nobody in sight, a long open leg is run. Not for a while after contact (a target, a shot at it, a
   * hit), not to or from a fresh noise, not with an enemy half noticed (notice.ts) or a remembered spot of one near,
   * not on a ladder, in the air or on a parkour link; and it walks the last metres into a corner, a doorway (the
   * corner checks, which go before this) or its goal. It starts with stamina to spare and keeps some back, both by how
   * keen it is (runKeen): each bot runs in spells of its own length.
   */
  private travelRun(view: BotWorldView, moveYaw: number): boolean {
    const me = view.self;
    const tick = view.tick;
    const keen = this.runKeen;
    const wary = 1 - keen;
    // Going for an objective (a goal to keep to): its sprint is that rule's own (the long stretch there, a carrier's
    // run). With this one's running on top, Bunker Cross's flags were taken less often (163 against 151 over 42
    // matches with it off for them; with the hold off for them as well, 195, as before the fixes).
    if (this.onPush || !BOT_SWITCHES.travelRun) return false;
    if (me.grounded === false || me.climbing || me.chute || me.winded || this.link || this.pie || this.clearing || tick < this.noRunUntil) return false;
    // Running into something (under a walk's pace for a third of a second): it walks round it, and on for a while.
    this.runSlow = this.running && this.speed < PLAYER.runSpeed * 0.5 ? this.runSlow + 1 : 0;
    if (this.runSlow > TICK_RATE / 3) {
      this.runSlow = 0;
      this.noRunUntil = tick + TICK_RATE * RUN.bumped;
      return false;
    }
    const quiet = TICK_RATE * (RUN.quiet[0] + (RUN.quiet[1] - RUN.quiet[0]) * wary);
    if (tick - this.lastTargetTick < quiet || tick - this.underFireTick < quiet || tick - this.hurtTick < quiet) return false;
    if (this.heard && tick - this.heard.tick < TICK_RATE * RUN.noise) return false;
    if (this.noticing && this.glimpsed(view)) return false;
    const stamina = me.stamina ?? 1;
    const reserve = Math.max(SPRINT.restart, SLIDE.cost) + RUN.reserve[0] + (RUN.reserve[1] - RUN.reserve[0]) * wary;
    const from = Math.max(reserve + 0.1, RUN.from[0] + (RUN.from[1] - RUN.from[0]) * wary);
    if (stamina < (this.running ? reserve : from)) return false;
    if (this.legAhead(me) < (this.running ? RUN.keep : RUN.start)) return false;
    // A spot it remembers an enemy at, or last saw one, close by (asked every few ticks).
    if (tick - this.runNearAt >= 6) {
      this.runNearAt = tick;
      const lk = this.lastKnown;
      this.runNear = (!!lk && tick - lk.tick < this.memoryTicks && horizontalDistance(me.pos, lk.pos) < RUN.known) || !!this.remembered(view, RUN.known);
    }
    if (this.runNear) return false;
    // A teammate close ahead on its way: no running up their back (they'd queue at the next doorway).
    if (this.squadmateAhead(view, moveYaw, RUN.behind)) return false;
    this.running = true;
    return true;
  }

  /** Searching and clearing at a walk, not a run (berserkers don't bother). */
  private careful(): boolean {
    if (this.methodical) return true;
    return !this.berserker && !this.arena && this.tactical > 0.3;
  }

  /**
   * Keeping watch (owner, 2026-11-06: "why would some bots not be moving at all?"): a bot holding a spot on
   * purpose (a CTF defender by its flag, an escort by the carrier, a bot told to hold, a squad member waiting on
   * the squad's next goal) doesn't stand like a statue. Every few seconds it walks to another place round the
   * spot (in sight of its middle, toward where the enemy comes from), watches that way with a slow sweep and a
   * glance over its shoulder now and then, turns to a threat it knows of, and crouches and stands up again
   * (peeking). One nav lookup and one sight line per new place; nothing else per tick but a few sums.
   */
  private keepWatch(view: BotWorldView, g: { pos: Vec3; radius: number; watch?: Vec3 | null }, brisk = false): { moveYaw: number | null; moveScale: number; stance: Stance } {
    const me = view.self.pos;
    const tick = view.tick;
    let w = this.watch;
    if (!w || tick >= w.until || horizontalDistance(w.spot, g.pos) > g.radius + 0.5) w = this.watch = this.watchSpot(view, g, w, brisk);
    // Where to look: a threat it knows of (shot at, once its tier has turned to it; an enemy that slipped away, a
    // remembered spot: memory.ts; a noise), else a scan over the spot's angles (Phase D item 2: the way it watches, a
    // chokepoint hint near it, the most open ways), dwelling on each for its tier's scanDwell.
    const recent = (t: number) => tick - t < TICK_RATE * 12;
    const keep = this.memoryTicks;
    let look: number | null = null;
    const shotTurned = tick - this.underFireTick >= (this.difficulty.shotTurnMs / 1000) * TICK_RATE;
    if (this.threatFrom && recent(this.underFireTick) && shotTurned) look = Math.atan2(this.threatFrom.x - me.x, this.threatFrom.z - me.z);
    else if (this.lastKnown && recent(this.lastKnown.tick)) look = Math.atan2(this.lastKnown.pos.x - me.x, this.lastKnown.pos.z - me.z);
    else {
      const m = this.remembered(view);
      if (m && (m.source !== 'shot' || shotTurned)) look = Math.atan2(m.pos.x - me.x, m.pos.z - me.z);
      else if (this.heard && tick - this.heard.tick < keep) look = Math.atan2(this.heard.pos.x - me.x, this.heard.pos.z - me.z);
    }
    const t = tick + this.phase;
    let peeking = false;
    let known = true;
    if (look === null) {
      // The scan: one angle at a time; a peek out past cover when the way it watches is blocked.
      known = false;
      const k = Math.floor((tick - w.since) / w.dwell);
      look = w.looks[k % w.looks.length]!;
      peeking = !!w.peek && (tick - w.since) % (w.dwell * 3) < w.dwell;
      if (peeking) look = w.looks[0]!;
    }
    // Small shifts of the eyes on the angle it dwells on, and now and then a glance over the shoulder (its own time).
    // A partly noticed enemy (notice.ts): a look there ("huh?"), up or down as it is, over the scan.
    const seen = known ? null : this.glimpsed(view);
    if (seen) {
      const to = lookAngles({ x: me.x, y: me.y + PLAYER.eyeHeight, z: me.z }, seen);
      this.turnToward(to.yaw, to.pitch);
    } else {
      const gl = this.glanceAt(view, look, known ? 0.35 : 0.2, 1.4, false);
      const behind = (t % (TICK_RATE * 9)) < TICK_RATE * 0.8 && !known ? Math.PI * 0.7 * (this.beat === 1 ? 1 : -1) : 0;
      this.turnToward(gl.yaw + behind, gl.pitch);
    }
    const at = peeking ? w.peek! : w.spot;
    let moveYaw = horizontalDistance(me, at) > (peeking ? 0.3 : 0.5) ? (peeking && horizontalDistance(me, w.spot) < 2 ? Math.atan2(at.x - me.x, at.z - me.z) : this.followPathTo(view, w.spot, false)) : null;
    // No way to that place after all: another next time, and no standing about waiting for a route meanwhile.
    if (moveYaw === null && this.pathMiss) {
      w.until = tick;
      this.pathMiss = false;
      moveYaw = null;
    }
    // Crouched now and then (careful bots longer), standing up again to look over things.
    const period = TICK_RATE * (4 + this.beat);
    const down = t % period < period * (this.careful() ? 0.55 : 0.3);
    // (Never in the air: crouching under a canopy cuts it away.)
    return { moveYaw, moveScale: 0.5, stance: moveYaw === null && down && view.self.grounded !== false ? 1 : 0 };
  }

  /** The last outOfReach answer: for which goal, until when, and the stand-in (null: reachable). */
  private reachMemo: { goal: Vec3; until: number; near: Vec3 | null } | null = null;

  /**
   * A goal no route reaches from where the bot is, which is in the main area (nothing to get off first): the place
   * as near it as a route gets (NavWorld.standIn, known per component of routes and goal for the match). Null when
   * a route reaches it, or the bot is off the main area (followPathTo's escapes and stand-ins see to that). Asked at
   * most every second for the same goal.
   */
  private outOfReach(view: BotWorldView, goal: Vec3): Vec3 | null {
    const m = this.reachMemo;
    if (m && view.tick < m.until && horizontalDistance(m.goal, goal) < 1.5 && Math.abs(m.goal.y - goal.y) < 1.5) return m.near;
    const me = view.self.pos;
    const si = view.self.grounded !== false && view.nav.inMain(me) ? view.nav.standIn(me, goal) : null;
    const near = si && !si.exact && (horizontalDistance(si.pos, goal) > 0.5 || Math.abs(si.pos.y - goal.y) > 1.5) ? si.pos : null;
    this.reachMemo = { goal: { ...goal }, until: view.tick + TICK_RATE, near };
    return near;
  }

  /** Whether the way from `a` to `b` is at most `most` metres. */
  private shortWalk(view: BotWorldView, a: Vec3, b: Vec3, most: number): boolean {
    const path = view.nav.findPath(a, b);
    if (!path) return false;
    let d = 0;
    for (let i = 1; i < path.length; i++) d += horizontalDistance(path[i - 1]!, path[i]!);
    return d <= most;
  }

  /** The next place to keep watch from: inside the area, on its floor, in sight of its middle, not where it just was. */
  private watchSpot(view: BotWorldView, g: { pos: Vec3; radius: number; watch?: Vec3 | null }, prev: { spot: Vec3 } | null, brisk = false): WatchPlan {
    // (Gathering for a push: shifting about more, a short spell at each place.)
    const hold = brisk ? 1.5 + this.routeRng() * 2 : (this.methodical ? 6 : this.arena ? 2.5 : 4) + this.routeRng() * 5;
    const facing = g.watch ? Math.atan2(g.watch.x - g.pos.x, g.watch.z - g.pos.z) : null;
    let spot: Vec3 = { ...g.pos };
    let part: number | null | undefined;
    if (g.radius >= 1.5) {
      // Something solid stands on the middle (a monument, a pillar): the floor nearest it is the place to fall back on,
      // and a place round it counts when it is a short walk from there, as the middle itself sees nothing.
      const floor = view.nav.closestPoint(g.pos, { x: g.radius, y: 2, z: g.radius });
      const off = floor ? horizontalDistance(floor, g.pos) : 0;
      const beside = floor && off > SOLID_MIDDLE && off <= g.radius ? floor : null;
      if (beside) spot = { ...beside };
      for (let i = 0; i < 3; i++) {
        // Toward the way the enemy comes when there is one, else anywhere round it.
        const a = facing !== null ? facing + (this.routeRng() - 0.5) * Math.PI * 1.3 : this.routeRng() * Math.PI * 2;
        const r = g.radius * (0.3 + this.routeRng() * 0.6);
        const p = view.nav.closestPoint({ x: g.pos.x + Math.sin(a) * r, y: g.pos.y + 0.5, z: g.pos.z + Math.cos(a) * r }, { x: 1.5, y: 2, z: 1.5 });
        if (!p || horizontalDistance(p, g.pos) > g.radius || Math.abs(p.y - g.pos.y) > 2) continue;
        if (prev && horizontalDistance(p, prev.spot) < 1.5) continue;
        // On the goal's own part of the navmesh (a ledge or a roof in sight of it is no place to walk to).
        if (part === undefined) part = view.nav.partAt(beside ?? g.pos)?.id ?? null;
        if (view.nav.partAt(p)?.id !== part) continue;
        if (!view.physics.lineOfSight({ x: g.pos.x, y: g.pos.y + 1.2, z: g.pos.z }, { x: p.x, y: p.y + 1.2, z: p.z }) && !(beside && this.shortWalk(view, beside, p, g.radius * 3))) continue;
        spot = p;
        break;
      }
    }
    // Facing: the way the enemy comes, else outward from the middle, else the way it faces now.
    const yaw = facing ?? (horizontalDistance(spot, g.pos) > 0.5 ? Math.atan2(spot.x - g.pos.x, spot.z - g.pos.z) : this.yaw);
    const { looks, peek } = this.scanFrom(view, spot, yaw);
    const dwell = Math.max(TICK_RATE * 0.8, Math.round(TICK_RATE * this.difficulty.scanDwell * (0.75 + this.skillRng() * 0.5)));
    return { spot, until: view.tick + Math.round(TICK_RATE * hold), yaw, looks, since: view.tick, dwell, peek };
  }

  /**
   * The angles a bot holding `spot` scans (Phase D item 2): the way it watches first, then the chokepoint hints near it
   * (the map's: bots/hints.ts), then the two most open of eight ways (rays at eye height, once per spot), each at least
   * 50 degrees from the others. And a peek: when the way it watches is blocked within 2.5 m (a wall's corner), a step
   * of 1.2 m to the side from which it is open (stepping out to look, then back).
   */
  private scanFrom(view: BotWorldView, spot: Vec3, yaw: number): { looks: number[]; peek: Vec3 | null } {
    const looks = [yaw];
    const apart = (a: number) => looks.every((l) => Math.abs(angleDelta(l, a)) > 0.87);
    const eye = { x: spot.x, y: spot.y + PLAYER.eyeHeight, z: spot.z };
    for (const c of chokesNear(view.plan?.hints?.chokes ?? [], spot, 35)) {
      if (looks.length >= 3) break;
      if (horizontalDistance(c.pos, spot) < 2) continue;
      const a = Math.atan2(c.pos.x - spot.x, c.pos.z - spot.z);
      if (apart(a) && view.physics.lineOfSight(eye, { x: c.pos.x, y: c.pos.y + 1.2, z: c.pos.z })) looks.push(a);
    }
    const open: { a: number; d: number }[] = [];
    let ahead = 0;
    for (let k = 0; k < 8; k++) {
      const a = yaw + (k / 8) * Math.PI * 2;
      const d = view.physics.raycastWorld(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 40) ?? 40;
      if (k === 0) ahead = d;
      else open.push({ a, d });
    }
    open.sort((p, q) => q.d - p.d);
    for (const o of open) {
      if (looks.length >= 4) break;
      if (o.d >= 8 && apart(o.a)) looks.push(o.a);
    }
    let peek: Vec3 | null = null;
    if (ahead < 2.5) {
      for (const side of [1, -1]) {
        const p = view.nav.closestPoint({ x: spot.x + Math.cos(yaw) * 1.2 * side, y: spot.y + 0.5, z: spot.z - Math.sin(yaw) * 1.2 * side }, { x: 0.6, y: 1.5, z: 0.6 });
        if (!p || Math.abs(p.y - spot.y) > 0.6 || horizontalDistance(p, spot) < 0.6) continue;
        const pe = { x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z };
        if (!view.physics.lineOfSight({ x: spot.x, y: spot.y + 0.5, z: spot.z }, { x: p.x, y: p.y + 0.5, z: p.z })) continue;
        if ((view.physics.raycastWorld(pe, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, 12) ?? 12) < 6) continue;
        peek = p;
        break;
      }
    }
    return { looks, peek };
  }

  /** Where to retreat to: health close by, or the far side from the threat; re-picked only now and then. */
  private refuge(view: BotWorldView, threat: Vec3): Vec3 {
    const me = view.self.pos;
    const r = this.retreatGoal;
    if (!r || view.tick >= r.until || horizontalDistance(me, r.pos) < 1.5) {
      const pos = this.pickupGoal(view, 'health') ?? (view.lastLife ? this.wayOut(view, threat) : null) ?? farthest(view.spawnPoints, threat) ?? me;
      this.retreatGoal = { pos: { ...pos }, until: view.tick + Math.round(TICK_RATE * (3.5 + this.rng() * 2)) };
    }
    return this.retreatGoal!.pos;
  }

  /**
   * Strafing: commit to a direction for a while (shorter, with the odd quick
   * juke, for better bots), then usually reverse; turn round straight away
   * when blocked.
   */
  private updateStrafe(tick: number): void {
    const id = this.difficulty.id;
    if (tick - this.lastStrafeTick > TICK_RATE / 2) {
      // A fresh strafe: either way.
      this.strafeDir = this.rng() < 0.5 ? -1 : 1;
      this.nextStrafeFlip = tick + this.strafeRun(id);
      this.strafeStart = tick;
    } else if (tick >= this.nextStrafeFlip || (tick - this.strafeStart > 18 && this.speed < 0.8)) {
      // Run over (or up against something): reverse, mostly.
      const blocked = tick < this.nextStrafeFlip;
      if (blocked || this.rng() < (id === 'hard' ? 0.8 : 0.7)) this.strafeDir = -this.strafeDir;
      this.nextStrafeFlip = tick + this.strafeRun(id);
      this.strafeStart = tick;
    }
    this.lastStrafeTick = tick;
  }

  /** Length (ticks) of one strafe run. */
  private strafeRun(id: BotDifficulty['id']): number {
    if (id === 'hard' && this.rng() < 0.2) return Math.round(TICK_RATE * (0.25 + this.rng() * 0.15));
    const [lo, span] = id === 'hard' ? [0.5, 0.8] : id === 'easy' ? [0.8, 0.9] : [0.6, 1.0];
    return Math.round(TICK_RATE * (lo + this.rng() * span));
  }

  /**
   * Ease the movement intent in and out (in world space, so turning doesn't
   * smear it) rather than snapping between directions each tick: no
   * stutter-steps. Better bots change direction more sharply; out of a
   * fight the easing is slight, so the bot keeps to its route round corners.
   */
  private smoothMove(forward: number, right: number, fighting: boolean): [number, number] {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wx = sin * forward + cos * right;
    const wz = cos * forward - sin * right;
    const tau = !fighting ? 0.035 : this.difficulty.id === 'hard' ? 0.06 : this.difficulty.id === 'easy' ? 0.12 : 0.09;
    const k = 1 - Math.exp(-TICK_DT / tau);
    this.moveX += (wx - this.moveX) * k;
    this.moveZ += (wz - this.moveZ) * k;
    if (wx === 0 && wz === 0 && hypot(this.moveX, this.moveZ) < 0.08) this.moveX = this.moveZ = 0;
    // Out of a stop it builds up speed over a few tenths of a second (a person's first steps), out of a fight; its
    // way is followed as closely as before. Slowing is the pace's (easing into a stop) and the filter's.
    const want = hypot(wx, wz);
    const have = hypot(this.moveX, this.moveZ);
    const easing = !fighting && this.calm;
    this.ease = want <= this.ease || !easing ? want : this.ease + (want - this.ease) * EASE_IN_K;
    if (easing && have > this.ease && have > 1e-6) {
      const k = this.ease / have;
      return [(sin * this.moveX + cos * this.moveZ) * k, (cos * this.moveX - sin * this.moveZ) * k];
    }
    return [sin * this.moveX + cos * this.moveZ, cos * this.moveX - sin * this.moveZ];
  }

  /** May it fire at them: reacted to the sighting, and past the beat after they came back in sight (RESIGHT). */
  private mayFire(view: Pick<BotWorldView, 'tick'>, target: CombatantView): boolean {
    return this.reacted(view, target) && view.tick >= (this.refireAt.get(target.slot) ?? 0);
  }

  private reacted(view: Pick<BotWorldView, 'tick'>, target: CombatantView): boolean {
    const since = this.visibleSince.get(target.slot);
    if (since === undefined) return false;
    return view.tick >= (this.reactAt.get(target.slot) ?? since + this.reactionTicks());
  }

  /**
   * This sighting's reaction (ticks; Phase D item 3, skill tiers that feel human): its tier's and personality's
   * reaction, for a fresh contact up to `reactionSpread` longer, longer by `surprise` for someone showing
   * outside its view (behind or beside it), shorter by `prepared` for someone showing where it expected them (a
   * remembered spot at least a second old: memory.ts).
   */
  private reactAfter(o: CombatantView, outOfView: boolean, tick: number): number {
    const d = this.difficulty;
    const keep = this.memoryTicks;
    // A fresh contact (nobody it knew of) takes up to the spread longer (people's reaction times are skewed slow);
    // seen again after a moment out of sight, the tier's own reaction, as before.
    let f = this.enemies.knows(o.slot, tick, keep) ? 1 : 1 + d.reactionSpread * this.skillRng();
    if (outOfView) f *= 1 + d.surprise;
    else if (this.enemies.expected(o.pos, tick, keep)) f *= 1 - d.prepared;
    return Math.max(1, Math.ceil(this.reactionTicks() * f));
  }

  /**
   * Noticing over time (notice.ts; docs/BOTS.md, "Noticing"): an enemy in sight it hasn't noticed yet. At once when very
   * close, a vehicle or a machine, noticed and seen within its memory, firing within earshot of it, or just shot at it;
   * else its meter fills by how far, where in view (sideways and up or down), how much of them shows (head, chest, hips:
   * two more sight lines, cast again every NOTICE.shownEvery ticks), how they move, their stance, its tier and how
   * alert it is. Returns whether it is noticed now and the sight lines cast.
   */
  private noticeNow(view: BotWorldView, c: Candidate, eye: Vec3, head: Vec3): { noticed: boolean; rays: number } {
    const o = c.o;
    const tick = view.tick;
    const m = this.notice;
    const out = this.noticeOut;
    out.noticed = true;
    out.rays = 0;
    const gave = c.d <= NOTICE.instant || o.object || o.mounted || m.knownWithin(o.slot, tick, this.memoryTicks) ? GAVE_AWAY : this.gaveAway(view, o, head);
    if (gave === GAVE_AWAY) {
      m.full(o.slot, tick);
      return out;
    }
    const v = m.speed(o.slot, tick, o.pos.x, o.pos.y, o.pos.z);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const h = Math.hypot(c.dx, c.dz) || 1;
    const ahead = (c.dx * fx + c.dz * fz) / h;
    const flat = Math.hypot(head.x - eye.x, head.z - eye.z);
    const s = this.sighting;
    s.dist = c.d;
    s.off = Math.acos(Math.max(-1, Math.min(1, ahead)));
    s.outOfView = ahead < FOV_COS;
    s.rise = Math.atan2(head.y - eye.y, Math.max(0.1, flat)) - this.pitch;
    s.speed = Number.isNaN(v) ? (o.sprinting ? 6 : 1) : v;
    s.airborne = o.grounded === false && !o.climbing;
    s.stance = o.stance ?? 0;
    s.skill = this.difficulty.noticeRate ?? 1;
    s.alert = gave === GAVE_HEARD ? Math.max(LOUD.quietFill, this.alertness(view, o)) : this.alertness(view, o);
    const gap = this.difficulty.perceptionIntervalTicks;
    // How much of them shows: the head's line is clear (it got here); the chest's and the hips'. (Not cast when even the
    // head alone fills the meter this look: a crowd close by is noticed without the two more sight lines each. They still
    // count against its look's sight lines, so who it gets to look at is as if they were cast.)
    let shown = m.shownRecent(o.slot, tick);
    if (shown === undefined) {
      // The senses, cast with the share shown: how dark it is where they stand, and glass between (one more ray, only
      // on a map with panes).
      s.dark = BOT_SWITCHES.darkness && view.light ? view.light.darkness(o.pos.x, o.pos.y, o.pos.z, tick) : 0;
      s.glass = BOT_SWITCHES.glass && !!view.physics.glassPanes && view.physics.glassBetween(eye, head);
      if (s.glass) out.rays++;
      s.shown = 1 / (BODY_SHARES.length + 1);
      if (m.wouldFill(o.slot, tick, noticeRate(s), gap) >= 1) {
        shown = s.shown;
        out.rays += BODY_SHARES.length;
      }
    } else {
      s.dark = m.darkOf(o.slot);
      s.glass = m.glassOf(o.slot);
    }
    if (shown === undefined) {
      const eyeH = head.y - o.pos.y;
      const to = this.bodyTo;
      to.x = o.pos.x - c.dx * (o.object ? 0.8 : 0);
      to.z = o.pos.z - c.dz * (o.object ? 0.8 : 0);
      let clear = 1;
      for (const k of BODY_SHARES) {
        to.y = o.pos.y + eyeH * k;
        if (view.physics.lineOfSight(eye, to, view.self.hull)) clear++;
      }
      out.rays += BODY_SHARES.length;
      shown = clear / (BODY_SHARES.length + 1);
      m.setShown(o.slot, tick, shown, s.dark, s.glass);
    }
    s.shown = shown;
    const level = m.fill(o.slot, tick, noticeRate(s), gap);
    if (level >= 1) return out;
    out.noticed = false;
    if (level >= NOTICE.glance && (!this.glimpse || this.glimpse.tick !== tick || this.glimpse.level < level)) this.setGlimpse(head.x, head.y, head.z, tick, o.slot, level);
    return out;
  }

  /** The sighting noticeNow rates (scratch: one per bot, every field set each time). */
  private readonly sighting: NoticeSighting = { dist: 0, off: 0, outOfView: false, rise: 0, shown: 1, speed: 0, airborne: false, stance: 0, skill: 1, alert: 1, dark: 0, glass: true };

  /** A glimpse (the one object it keeps, written in place). */
  private readonly glimpseBuf = { pos: { x: 0, y: 0, z: 0 }, tick: 0, slot: -1, level: 0 };

  private setGlimpse(x: number, y: number, z: number, tick: number, slot: number, level: number): void {
    const g = this.glimpseBuf;
    g.pos.x = x;
    g.pos.y = y;
    g.pos.z = z;
    g.tick = tick;
    g.slot = slot;
    g.level = level;
    this.glimpse = g;
  }

  private readonly noticeOut = { noticed: true, rays: 0 };

  /**
   * Investigate, don't know (notice.ts NOTICE.check): an enemy's meter past half, not yet full, nothing in its sights and
   * nothing louder to go to: a short check, a point a few metres toward where they showed (CHECK_STEP; a noise to the
   * scored choices, so an objective, an order or a carrier's run still wins, choices.ts leaveCost), while the look goes
   * there (glimpsed). At most one every CHECK_EVERY; it fights only once the meter is full.
   */
  private considerCheck(view: BotWorldView): void {
    const tick = view.tick;
    const g = this.glimpse;
    // (A full meter is no longer "don't know": footsteps that filled it (hearSteps) leave a glimpse at 1, and the bot knows
    // of them, a memory spot it chases or waits on; a check then would only add a noise to its choices.)
    if (!g || tick < this.nextCheck || g.level < NOTICE.check || g.level >= 1 || tick - g.tick > this.difficulty.perceptionIntervalTicks) return;
    // (Not a hill keeper standing on its goal, OrderGoal.stand: it watches from there, the glance turning its look.)
    if (this.targetSlot !== null || view.orderGoal?.run || view.orderGoal?.stand || view.self.mounted || (this.heard && this.heard !== this.checkHeard && tick - this.heard.tick < TICK_RATE * 6)) return;
    this.nextCheck = tick + NOTICE.checkEvery * TICK_RATE;
    const me = view.self.pos;
    const dx = g.pos.x - me.x;
    const dz = g.pos.z - me.z;
    const d = Math.hypot(dx, dz);
    if (d < 2) return;
    const k = Math.min(1, NOTICE.checkStep / d);
    const p = view.nav.closestPoint({ x: me.x + dx * k, y: me.y + 0.5, z: me.z + dz * k }, { x: 2, y: 2, z: 2 });
    if (!p) return;
    this.heard = this.checkHeard = { pos: { ...p }, tick };
  }

  /** The last tick of gunfire it took in for firing spots (noteFiring). */
  private firedRead = -1;

  /**
   * Remembered firing spots (docs/BOTS.md, "Noticing"): gunfire within earshot from an enemy it has noticed (in sight
   * now or seen within its memory) marks where they fired from (memory.ts `fired`, its memory's time): a camper who
   * fires gives the spot away, and bots come for it the long way round (flankVia) or lob a grenade in (considerGrenade).
   */
  private noteFiring(view: BotWorldView, noises: readonly NoiseView[]): void {
    const tick = view.tick;
    const since = this.firedRead;
    this.firedRead = tick;
    const me = view.self.pos;
    // (In the order they were made: only the new ones. EnemyMemory.note copies the spot, so one scratch serves.)
    let i = noises.length;
    while (i > 0 && noises[i - 1]!.tick > since) i--;
    const at = this.firedAt;
    for (; i < noises.length; i++) {
      const n = noises[i]!;
      if (!n.shot || n.by < 0 || n.by === this.slot) continue;
      if (horizontalDistance(n.pos, me) + Math.abs(n.pos.y - me.y) > n.range) continue;
      if (!this.visibleSince.has(n.by) && !this.notice.knownWithin(n.by, tick, this.memoryTicks)) continue;
      at.x = n.pos.x;
      at.y = n.pos.y - PLAYER.eyeHeight;
      at.z = n.pos.z;
      this.enemies.note(n.by, at, n.tick, 'fired');
    }
  }

  /** Where a noise was fired from (noteFiring's scratch). */
  private readonly firedAt = { x: 0, y: 0, z: 0 };

  /** The way round to a remembered firing spot (flankVia): for which goal, the waypoint, and whether it is behind it. */
  private noticeFlank: { goal: Vec3; via: Vec3 | null } | null = null;

  /**
   * Going to a remembered firing spot FLANK_MIN m or more off (memory.ts `fired`, fresh): not straight up its line of
   * fire, but by a waypoint halfway there and off to one side (the side by its own draw), then on to it.
   * Returns where to go now.
   */
  private flankVia(view: BotWorldView, goal: Vec3): Vec3 {
    const tick = view.tick;
    let f = this.noticeFlank;
    if (!f || f.goal !== goal) {
      const spot = this.enemies.freshest('fired', tick, this.memoryTicks);
      const me = view.self.pos;
      const D = horizontalDistance(me, goal);
      let via: Vec3 | null = null;
      if (spot && horizontalDistance(spot.pos, goal) < 8 && D >= FLANK_MIN) {
        // Halfway there, off to one side (its own draw) by a third of the way (at most FLANK_SIDE m), on the ground.
        const side = (this.routeRng() < 0.5 ? -1 : 1) * Math.min(D / 3, FLANK_SIDE);
        const ux = (goal.x - me.x) / D;
        const uz = (goal.z - me.z) / D;
        via = view.nav.closestPoint({ x: me.x + (goal.x - me.x) * 0.5 + uz * side, y: me.y + 0.5, z: me.z + (goal.z - me.z) * 0.5 - ux * side }, { x: 4, y: 3, z: 4 });
        if (via) via = { ...via };
      }
      this.noticeFlank = f = { goal, via };
      if (via) this.flanks++;
    }
    if (f.via && horizontalDistance(view.self.pos, f.via) < 4) f.via = null;
    return f.via ?? goal;
  }

  /** Flanks taken toward remembered firing spots (measuring, tests). */
  flanks = 0;

  /** The last tick of footsteps it took in (hearSteps). */
  private stepsRead = -1;

  /**
   * Footsteps (notice.ts STEPS): an enemy's step within its range of it, not someone it is already tracking, fills
   * that enemy's meter by up to STEPS.fill (closer, more) and draws a look there. Heard enough, it knows of them (a
   * memory spot, and seen now they are noticed at once): it still has to see them to fight.
   */
  private hearSteps(view: BotWorldView, steps: readonly StepView[]): void {
    const tick = view.tick;
    const since = this.stepsRead;
    this.stepsRead = tick;
    const me = view.self.pos;
    let hostile: Set<number> | undefined;
    // (The list is in the order they were made: only the new ones, from the first after the last read.)
    let i = steps.length;
    while (i > 0 && steps[i - 1]!.tick > since) i--;
    for (; i < steps.length; i++) {
      const st = steps[i]!;
      if (st.by === this.slot || this.visibleSince.has(st.by)) continue;
      const d = horizontalDistance(st.pos, me) + Math.abs(st.pos.y - me.y) * 2;
      if (d >= st.range) continue;
      if (!(hostile ??= slotsOf(view.others)).has(st.by)) continue;
      // Through a wall or glass, less far (THROUGH_GLASS: a ray only for a step past THROUGH_GLASS.wall of its range).
      if (BOT_SWITCHES.glass && d > st.range * THROUGH_GLASS.wall && !this.hearsThrough(view, st.pos, d, st.range, 1.2)) continue;
      const level = this.notice.bump(st.by, tick, STEPS.fill * (1 - d / st.range));
      this.setGlimpse(st.pos.x, st.pos.y + 1.2, st.pos.z, tick, st.by, level);
      if (level >= 1) this.enemies.note(st.by, st.pos, tick, 'heard');
    }
  }

  /**
   * They gave themselves away: fired within earshot of it lately (a noise of theirs it is within range of), or a round
   * of theirs just passed it or hit it (the shot's origin within a couple of metres of them): GAVE_AWAY. A quiet shot
   * (notice.ts LOUD: a suppressed gun) gives them away at once only within LOUD.quietInstant of its range; further, in
   * range, GAVE_HEARD (the meter fills fast). Heard through glass (the last cast), its range is THROUGH_GLASS.hear of it.
   */
  private gaveAway(view: BotWorldView, o: CombatantView, head: Vec3): number {
    const tick = view.tick;
    const me = view.self.pos;
    const noises = view.noises;
    let heard = GAVE_NONE;
    if (noises) {
      const glass = BOT_SWITCHES.glass && this.notice.glassOf(o.slot) ? THROUGH_GLASS.hear : 1;
      // (Newest last: back from the end until they are too old.)
      for (let i = noises.length - 1; i >= 0; i--) {
        const n = noises[i]!;
        if (tick - n.tick > GAVE_AWAY_TICKS) break;
        if (n.by !== o.slot) continue;
        const d = horizontalDistance(n.pos, me) + Math.abs(n.pos.y - me.y);
        const range = n.range * glass;
        if (d > range) continue;
        if (!BOT_SWITCHES.quietGuns || (n.loud ?? 1) >= LOUD.loudEnough || d <= range * LOUD.quietInstant) return GAVE_AWAY;
        heard = GAVE_HEARD;
      }
    }
    const s = view.shotAt;
    if (s && tick - s.tick <= GAVE_AWAY_TICKS) {
      const dx = s.from.x - head.x;
      const dy = s.from.y - head.y;
      const dz = s.from.z - head.z;
      if (dx * dx + dy * dy + dz * dz < 2.5 * 2.5) return GAVE_AWAY;
    }
    return heard;
  }

  /**
   * A sound `d` m off (its range `range`; `lift` m over `at`: a step's feet to its chest, a shot's eye 0, an engine or a blast on the ground 1) heard past
   * THROUGH_GLASS.wall of its range: heard if the line from its ear to it is
   * clear (glass on it: within THROUGH_GLASS.hear of the range), not through a wall. One or two rays. `hull`: the vehicle the gun is on, never such a wall.
   */
  private hearsThrough(view: BotWorldView, at: Vec3, d: number, range: number, lift: number, hull?: NoiseView['hull']): boolean {
    const me = view.self.pos;
    const ear = this.earAt;
    ear.x = me.x;
    ear.y = me.y + 1.5;
    ear.z = me.z;
    const to = this.soundAt;
    to.x = at.x;
    to.y = at.y + lift;
    to.z = at.z;
    if (!view.physics.lineOfSight(ear, to, hull)) return false;
    return d <= range * THROUGH_GLASS.hear || !view.physics.glassPanes || !view.physics.glassBetween(ear, to);
  }

  private readonly earAt = { x: 0, y: 0, z: 0 };
  private readonly soundAt = { x: 0, y: 0, z: 0 };

  /** How alert it is (notice.ts NOTICE.fighting, heardShot, expected): the largest that applies, 1 when calm. */
  private alertness(view: BotWorldView, o: CombatantView): number {
    const tick = view.tick;
    const keep = this.memoryTicks;
    let a = 1;
    if (this.enemies.knows(o.slot, tick, keep) || this.enemies.expected(o.pos, tick, keep)) a = NOTICE.expected;
    const edge = NOTICE.edgeSeconds * TICK_RATE;
    if (this.targetSlot !== null || tick - this.underFireTick <= edge || tick - this.hurtTick <= edge) a = Math.max(a, NOTICE.fighting);
    if (this.heard && this.heard !== this.checkHeard && tick - this.heard.tick <= NOTICE.heardSeconds * TICK_RATE) a = Math.max(a, NOTICE.heardShot);
    return a;
  }

  /**
   * Its meter on that enemy now (notice.ts; the noticed cue, Match.noticedBy): 0..1, 1 while it knows of them (noticed
   * and seen within its memory). NPCs, which see at once, read 0.
   */
  noticeOf(slot: number, tick: number): number {
    if (!this.noticing) return 0;
    if (this.visibleSince.has(slot) || this.notice.knownWithin(slot, tick, this.memoryTicks)) return 1;
    return this.notice.level(slot, tick, this.difficulty.perceptionIntervalTicks);
  }

  /** Where a partly noticed enemy showed in its last look or two (notice.ts NOTICE.glance), or null. */
  private glimpsed(view: BotWorldView): Vec3 | null {
    const g = this.glimpse;
    return g && view.tick - g.tick <= this.difficulty.perceptionIntervalTicks * 2 ? g.pos : null;
  }

  /** How long (ticks) it remembers an enemy's spot, a shot or a callout (its tier's memorySeconds). */
  private get memoryTicks(): number {
    return this.difficulty.memorySeconds * TICK_RATE;
  }

  /**
   * Memory upkeep at each look about (memory.ts): old spots go, the dead are forgotten (once a second), and its side's
   * callouts since the last look, within its tier's calloutRange of it, come in.
   */
  private recall(view: BotWorldView): void {
    const tick = view.tick;
    const mem = this.enemies;
    if ((tick + this.slot) % TICK_RATE < this.difficulty.perceptionIntervalTicks) {
      mem.expire(tick, this.memoryTicks);
      for (let i = mem.spots.length - 1; i >= 0; i--) {
        const e = mem.spots[i]!;
        if (e.slot < 0) continue;
        let alive = false;
        for (const o of view.others) {
          if (o.slot === e.slot) {
            alive = o.alive;
            break;
          }
        }
        if (!alive) mem.forget(e.slot);
      }
      // Noticing: meters drained empty go (and the dead's: a respawn is someone new to notice).
      this.notice.sweep(tick, this.memoryTicks);
    }
    // Lost sight of someone who has died since (someone else's kill, or its own while it only steered, a big match's
    // between-thinks, so no After a kill): nothing there to go after (as for its own kills, not with an objective to
    // keep to). At every look, not once a second: a second late, a bot went on chasing where its target fell.
    const lk = this.lastKnownSlot;
    if (this.lastKnown && lk >= 0 && !this.afterKill && !view.orderGoal && (view.fallen ? view.fallen(lk) : !view.others.some((o) => o.slot === lk && o.alive))) this.lastKnown = null;
    const board = view.plan?.callouts;
    if (board) {
      // A teammate's sighting reaches it after its own news delay (fix 3): the callouts up to that long ago.
      const upTo = tick - this.newsTicks(tick, this.alertSlowness(tick));
      const since = this.calloutsRead < 0 ? upTo - TICK_RATE : this.calloutsRead;
      if (upTo > since) {
        this.calloutsRead = upTo;
        board.read(since, view.self.pos, this.difficulty.calloutRange, this.slot, (c) => {
          if (c.slot !== this.targetSlot) mem.note(c.slot, c.pos, c.tick, 'callout');
        }, upTo);
      }
    }
  }

  /** The remembered spot most worth a look (null: none, or a dead one), within `range` m. */
  private remembered(view: BotWorldView, range = 60): EnemySpot | null {
    return this.enemies.best(view.self.pos, view.tick, this.memoryTicks, range);
  }

  private wantsProne(view: BotWorldView, dist: number): boolean {
    const def = this.heldDef(view);
    const scoped = !!def?.view.zoomFov;
    // Snipers lie down at range; so do the most tactical bots with a scope on a long sightline.
    const sniper = hasTag(this.profile, 'SNIPER') || (this.methodical && this.tactical > 0.75 && scoped && dist > 28);
    return sniper && dist > 22 && (scoped || (def?.botRange[0] ?? 0) >= 10) && view.tick - this.underFireTick > TICK_RATE * 2;
  }

  /**
   * Behind cover: get there (sprinting if under fire), then alternate hiding
   * (crouched, reloading) and peeking (standing up over low cover or leaning
   * out past tall cover) to shoot.
   */
  private inCover(view: BotWorldView, threat: Vec3, def: WeaponDefinition | undefined): { moveYaw: number | null; sprint: boolean; stance: Stance; moveScale: number; shoot: boolean } {
    const me = view.self;
    const tick = view.tick;
    const c = this.cover!;
    const d = horizontalDistance(me.pos, c.pos);
    const underFire = tick - this.underFireTick < TICK_RATE * 1.2;
    if (d > 0.45 && !(this.peekPhase === 'peek' && c.peek !== 0 && d < 1.8)) {
      const moveYaw = this.followPathTo(view, c.pos, false);
      if (moveYaw === null) {
        this.cover = null;
        return { moveYaw: null, sprint: false, stance: 0, moveScale: 1, shoot: true };
      }
      // Sliding in: crouch held (the slide carries it on) until it ends or the spot is reached.
      if (tick < this.slideUntil && this.slidFor === c) return { moveYaw, sprint: false, stance: 1, moveScale: 1, shoot: false };
      const sprint = d > 2.5 && (underFire || this.hurt(view) || this.state === 'retreat');
      // The last few metres of a sprint into cover under fire: a slide (once per spot, if the stamina is there), as a
      // player would; it lands crouched behind the cover, which is where the hide phase wants it.
      if (sprint && underFire && me.sprinting && me.grounded && d > 3.4 && d < 7 && this.slidFor !== c && (me.stamina ?? 1) >= SLIDE.cost + 0.1) {
        this.slidFor = c;
        // (Not over a mine: a slide neither stops nor turns, and saw it only once it was under way. It goes off the way
        // it is moving, which after a turn isn't yet the way it wants.)
        if (this.rng() < 0.4 + this.tactical * 0.4 && !this.mineOnSlide(view, moveYaw) && !this.mineOnSlide(view, Math.atan2(this.moveX, this.moveZ))) {
          this.slideUntil = tick + Math.round(TICK_RATE * SLIDE.maxSeconds);
          return { moveYaw, sprint: false, stance: 1, moveScale: 1, shoot: false };
        }
      }
      return { moveYaw, sprint, stance: 0, moveScale: 1, shoot: !sprint };
    }
    // At cover: alternate hiding and peeking. Shorter peeks while under fire.
    if (tick >= this.phaseUntil) {
      const aggr = this.profile.aggression / 100;
      if (this.peekPhase === 'hide') {
        this.peekPhase = 'peek';
        this.peeks++;
        this.phaseUntil = tick + Math.round(TICK_RATE * (0.7 + this.rng() * 0.9 + aggr * 0.6) * (underFire ? 0.75 : 1));
      } else {
        this.peekPhase = 'hide';
        this.phaseUntil = tick + Math.round(TICK_RATE * (0.6 + this.rng() * 0.8 + (1 - aggr) * 0.6));
      }
    }
    // Several peeks without sight of anyone: they've moved; go and look.
    if (tick - this.lastTargetTick > TICK_RATE * 2 && this.peeks > 2 && !underFire) {
      this.cover = null;
      return { moveYaw: null, sprint: false, stance: 0, moveScale: 1, shoot: false };
    }
    const reloading = !!view.reloading;
    const held = this.heldWeapon(view);
    const empty = !!held && held.def.magazine > 0 && held.mag === 0;
    const sniping = this.wantsProne(view, horizontalDistance(me.pos, threat)) && c.low;
    if (this.peekPhase === 'hide' || reloading || empty) {
      // Hidden: crouch behind low cover (it hides a crouched body); behind tall cover (it hides a standing one: the
      // spot was judged so) stand.
      return { moveYaw: d > 0.35 ? this.followPathTo(view, c.pos, false) : null, sprint: false, stance: c.stand ? 0 : 1, moveScale: 0.5, shoot: false };
    }
    // Peek.
    if (c.low) return { moveYaw: null, sprint: false, stance: sniping ? 1 : 0, moveScale: 1, shoot: true };
    if (c.peek !== 0) {
      const tx = c.threat.x - c.pos.x;
      const tz = c.threat.z - c.pos.z;
      const l = hypot(tx, tz) || 1;
      // A shorter step out, and a lean (peek) the same way the rest of the 1.1 m the spot was judged at: the head and
      // gun come out round the edge, as a player's do (its right, facing the threat, is the spot's +1 side).
      const lean = { x: c.pos.x + (tz / l) * c.peek * 1.1, y: c.pos.y, z: c.pos.z - (tx / l) * c.peek * 1.1 };
      const moveYaw = horizontalDistance(me.pos, lean) > 0.3 ? Math.atan2(lean.x - me.pos.x, lean.z - me.pos.z) : null;
      this.leanSide = c.peek;
      this.leanTick = tick;
      return { moveYaw, sprint: false, stance: 0, moveScale: 0.8, shoot: true };
    }
    // Hide-only spot: step out to fight when the peek comes round.
    this.cover = null;
    void def;
    return { moveYaw: null, sprint: false, stance: 0, moveScale: 1, shoot: true };
  }

  /** Fire at a spot where an enemy went out of sight (suppression). */
  private suppress(view: BotWorldView, pos: Vec3, ctx: AimContext): AimSolution | null {
    const aimAt = { x: pos.x, y: pos.y + 1.0, z: pos.z };
    const want = lookAngles(ctx.eye, aimAt);
    // Spray around the spot rather than at a point.
    const wob = 0.04 * Math.sin(view.tick * 0.21 + this.phase);
    const sol = { yaw: want.yaw + wob, pitch: want.pitch + wob * 0.3, dist: distance(ctx.eye, aimAt), halfAngle: 0.08, spray: true };
    this.turnToward(sol.yaw, sol.pitch);
    return sol;
  }

  // ------------------------------------------------------------------ corners and rooms

  /**
   * Before going round a corner or through a doorway the bot slows and looks
   * into the space beyond, sweeping across it ("pieing" the corner); once
   * through, it checks the room's corners in turn. Spaces it went through
   * recently are not re-checked.
   */
  private checkCorners(view: BotWorldView): { pause?: number; look?: Vec3 } {
    const me = view.self;
    const tick = view.tick;
    if (this.pie) {
      const p = this.pie;
      if (tick >= p.until) {
        this.pie = null;
        this.clearing = { corner: p.corner, yaw: Math.atan2(p.points[1]!.x - p.corner.x, p.points[1]!.z - p.corner.z), points: [], start: 0, until: tick + TICK_RATE * 6 };
      } else {
        // Sweep the points in turn, one side across to the other.
        const per = Math.max(1, (p.until - p.start) / p.points.length);
        const idx = clamp(Math.floor((tick - p.start) / per), 0, p.points.length - 1);
        const d = horizontalDistance(me.pos, p.corner);
        return { pause: d > 2 ? 0.3 : 0, look: p.points[idx] };
      }
    }
    if (this.clearing) {
      const c = this.clearing;
      if (c.points.length === 0) {
        // Wait until through the doorway / round the corner, then check the room.
        const d = horizontalDistance(me.pos, c.corner);
        const ahead = (me.pos.x - c.corner.x) * Math.sin(c.yaw) + (me.pos.z - c.corner.z) * Math.cos(c.yaw);
        if (tick > c.until || d > 8) {
          this.clearing = null;
          return {};
        }
        if (ahead < 0.6) return {};
        const eye = { x: me.pos.x, y: me.pos.y + 1.4, z: me.pos.z };
        const pts = fanPoints(view.physics, eye, c.yaw, 1.3, 4, 16);
        // The room's far corners first, then the near ones.
        c.points = [pts[0]!, pts[3]!, pts[1]!, pts[2]!];
        c.start = tick;
        c.until = tick + Math.round(TICK_RATE * (0.8 + this.tactical * 0.8));
      }
      if (tick < c.until) {
        const per = Math.max(1, (c.until - c.start) / c.points.length);
        const i = clamp(Math.floor((tick - c.start) / per), 0, c.points.length - 1);
        return { pause: 0.6, look: c.points[i] };
      }
      this.clearing = null;
      return {};
    }
    if (!this.careful() || (tick + this.slot) % 4 !== 0) return {};
    const c = this.path[this.pathIndex];
    if (!c) return {};
    const dc = horizontalDistance(me.pos, c);
    if (dc < 0.5) return {};
    const dirX = (c.x - me.pos.x) / dc;
    const dirZ = (c.z - me.pos.z) / dc;
    let at: Vec3 | null = null;
    let yawIn = 0;
    // A doorway a couple of metres ahead that opens into a space (not just a corridor).
    const probeD = Math.min(dc, 2.4);
    const probe = { x: me.pos.x + dirX * probeD, y: me.pos.y, z: me.pos.z + dirZ * probeD };
    const beyond = { x: probe.x + dirX * 1.8, y: probe.y, z: probe.z + dirZ * 1.8 };
    const doorKey = `d${Math.round(probe.x / 2)},${Math.round(probe.y)},${Math.round(probe.z / 2)}`;
    if (!this.recentlyChecked(doorKey, tick) && isDoorway(view.physics, probe, dirX, dirZ, 2.3) && !isDoorway(view.physics, beyond, dirX, dirZ, 2.8)) {
      this.markChecked(doorKey, tick);
      at = probe;
      yawIn = Math.atan2(dirX, dirZ);
    } else {
      // A sharp turn at the next corner of the route.
      const next = this.path[this.pathIndex + 1];
      const k = key(c);
      if (next && dc < 3.2 && !this.recentlyChecked(k, tick) && turnAngle(me.pos, c, next) > 0.75) {
        this.markChecked(k, tick);
        at = c;
        yawIn = Math.atan2(next.x - c.x, next.z - c.z);
      }
    }
    if (!at) return {};
    // Somewhere it has just been: no need to check again.
    const into = { x: at.x + Math.sin(yawIn) * 4, y: at.y, z: at.z + Math.cos(yawIn) * 4 };
    if (this.memory.ageSeconds(into, tick) < 20) return {};
    const pts = fanPoints(view.physics, { x: at.x, y: at.y + 1.4, z: at.z }, yawIn, 0.85, 4, 16);
    // Start from the side we can see least of from here.
    const side = Math.sign(angleDelta(Math.atan2(at.x - me.pos.x, at.z - me.pos.z), yawIn)) || 1;
    if (side > 0) pts.reverse();
    this.pie = { start: tick, until: tick + Math.round(TICK_RATE * (0.6 + this.tactical * 0.9)), points: pts, corner: { ...at } };
    return { pause: 0.3, look: pts[0] };
  }

  private recentlyChecked(k: string, tick: number): boolean {
    const last = this.checked.get(k);
    return last !== undefined && tick - last < TICK_RATE * 25;
  }

  private markChecked(k: string, tick: number): void {
    this.checked.set(k, tick);
    if (this.checked.size > 48) this.checked.delete(this.checked.keys().next().value!);
  }

  // ------------------------------------------------------------------ grenades

  /**
   * Throw a grenade to flush an enemy out of cover (last seen moments ago,
   * now hidden, in throwing range) or into a room it is about to clear where
   * an enemy was heard. The throw is solved so it lands there, not at the
   * door frame or the enemy's face.
   */
  private considerGrenade(view: BotWorldView, target: CombatantView | undefined): void {
    const tick = view.tick;
    if (this.throwPlan || tick < this.nextThrow || !(view.throwables ?? 0) || !view.throwable || view.throwable === 'mine' || view.throwable === 'inverter' || view.throwable === 'rewind' || view.throwable === 'sandbag' || view.throwable === 'smoke') return;
    if (this.rng() > 0.25 + this.tactical * 0.5) return;
    const me = view.self;
    const eye = ownEye(me);
    // A walker (the sheep) goes its own way: thrown short, it waddles the rest of the way to them.
    const walking = THROWABLE_DEFS[view.throwable].projectile;
    if (walking.airstrike) return this.considerAirstrike(view, target, eye, walking, walking.airstrike);
    if (walking.walker) return this.considerWalker(view, target, eye, walking);
    let at: Vec3 | null = null;
    if (!target && this.lastKnown && tick - this.lastKnown.tick > TICK_RATE * 0.6 && tick - this.lastKnown.tick < TICK_RATE * 5) {
      const d = horizontalDistance(me.pos, this.lastKnown.pos);
      if (d > 7 && d < 24 && !view.physics.lineOfSight(eye, { x: this.lastKnown.pos.x, y: this.lastKnown.pos.y + 1, z: this.lastKnown.pos.z })) at = this.lastKnown.pos;
    } else if (!target && this.heard && tick - this.heard.tick < TICK_RATE * 6 && this.pie) {
      const d = horizontalDistance(me.pos, this.heard.pos);
      if (d > 5.5 && d < 22) at = this.heard.pos;
    } else if (target && this.targetMount?.kind === 'vehicle' && (this.targetMount.speed ?? 0) < 3 && THROWABLE_DEFS[view.throwable].projectile.splashDamage >= ANTI_VEHICLE_SPLASH) {
      // An enemy vehicle stopped (or crawling) within throwing range: a grenade under it.
      const d = horizontalDistance(me.pos, this.targetMount.pos);
      if (d > 8 && d < 22) at = this.targetMount.pos;
    } else if (target && this.cover && this.peekPhase === 'hide') {
      // Pinned behind cover: lob one at them.
      const d = horizontalDistance(me.pos, target.pos);
      if (d > 9 && d < 22 && this.rng() < 0.15) at = target.pos;
    }
    // A remembered firing spot (noticing: memory.ts `fired`), 7-24 m off, out of sight from here: one lobbed in.
    if (!at && !target && this.noticing) {
      const f = this.enemies.freshest('fired', tick, FIRED_GRENADE_TICKS);
      const d = f ? horizontalDistance(me.pos, f.pos) : 0;
      // (Worth one first: no sight line cast for a grenade it would keep.)
      if (f && d > 7 && d < 24 && grenadeWorthIt(view.throwables ?? 0, false, this.tactical) && !view.physics.lineOfSight(eye, { x: f.pos.x, y: f.pos.y + 1, z: f.pos.z })) at = f.pos;
    }
    if (!at || !grenadeWorthIt(view.throwables ?? 0, !!target, this.tactical)) return;
    const spec = THROWABLE_DEFS[view.throwable].projectile;
    const sol = solveThrow(view.physics, eye, at, spec);
    if (!sol) {
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    // Friendly fire on: not where a teammate stands (or is about to: a little past the blast).
    if (view.friendlyFire && this.allyNear(view, sol.impact.x, sol.impact.y, sol.impact.z, spec.splashRadius + ALLY_BLAST_PAD)) {
      this.allyHeld++;
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    // Don't throw if it would land close to ourselves; a big blast with a long fuse (the holy bomb: its 9 m blast is
    // as far as it can be thrown) lands at least half its blast away, and the thrower then runs clear of it.
    const near = horizontalDistance(sol.impact, me.pos);
    if (near < spec.splashRadius + 0.5) {
      if (spec.fuseSeconds < 2.5 || near < spec.splashRadius * 0.5) return;
      this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: tick + TICK_RATE, clear: sol.impact, fuse: spec.fuseSeconds };
      return;
    }
    this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: tick + TICK_RATE };
  }

  /**
   * An airstrike (a kill streak's; one is all there ever is, so it is never kept as "the last one"): called on an enemy
   * in sight, or seen a moment ago, as soon as one is far enough off. Its bombs fall in a line along the throw, so the
   * marker may lie short of them (its throw carries some 14 m). Only under open sky, with the nearest bomb clear of
   * itself and none by a teammate, whatever friendly fire says. Then it backs off while the flare burns: on its way on, it
   * walked into its own bombs (three strikes in ten).
   */
  private considerAirstrike(view: BotWorldView, target: CombatantView | undefined, eye: Vec3, spec: ProjectileSpec, strike: NonNullable<ProjectileSpec['airstrike']>): void {
    const tick = view.tick;
    const me = view.self;
    const goal = target?.pos ?? (this.lastKnown && tick - this.lastKnown.tick < TICK_RATE * 5 ? this.lastKnown.pos : null);
    if (!goal) return;
    const half = ((strike.count - 1) / 2) * strike.spacing;
    const blast = strike.bomb.splashRadius;
    const clear = half + blast + 0.5;
    const d = horizontalDistance(me.pos, goal);
    if (d < clear || d > STRIKE_THROW + half + blast / 2) return;
    const k = Math.min(1, STRIKE_THROW / d);
    const at = { x: me.pos.x + (goal.x - me.pos.x) * k, y: goal.y, z: me.pos.z + (goal.z - me.pos.z) * k };
    const sol = solveThrow(view.physics, eye, at, spec);
    const from = sol?.impact;
    const [fx, fz] = [(goal.x - me.pos.x) / d, (goal.z - me.pos.z) / d];
    const bombs = Array.from({ length: strike.count }, (_, i) => i * strike.spacing - half);
    if (
      !from ||
      horizontalDistance(from, me.pos) < clear ||
      !view.physics.lineOfSight({ x: from.x, y: from.y + 1, z: from.z }, { x: from.x, y: from.y + strike.height, z: from.z }) ||
      bombs.some((o) => this.allyNear(view, from.x + fx * o, from.y, from.z + fz * o, blast + ALLY_BLAST_PAD))
    ) {
      this.nextThrow = tick + TICK_RATE / 2;
      return;
    }
    this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: tick + TICK_RATE, clear: from, fuse: spec.fuseSeconds };
  }

  /**
   * A walker (the sheep: it lands, waddles on the way it was thrown, hops over low things and goes off on the first
   * enemy it meets) at an enemy in sight, or seen a moment ago, 6-20 m off across open ground: thrown short along the
   * line to them (its slow throw carries 5-6 m), it walks the rest before its fuse runs out.
   */
  private considerWalker(view: BotWorldView, target: CombatantView | undefined, eye: Vec3, spec: ProjectileSpec): void {
    const tick = view.tick;
    const me = view.self;
    const goal = target?.pos ?? (this.lastKnown && tick - this.lastKnown.tick < TICK_RATE * 3 ? this.lastKnown.pos : null);
    if (!goal || !grenadeWorthIt(view.throwables ?? 0, !!target, this.tactical)) return;
    const d = horizontalDistance(me.pos, goal);
    if (d < 6 || d > 20 || Math.abs(goal.y - me.pos.y) > 1.2) return;
    const reach = Math.min(d - 2, ((spec.speed * spec.speed) / spec.gravity) * 0.8);
    if (reach < 2.5 || (d - reach) / spec.walker!.speed > spec.fuseSeconds - 1.5) return;
    const land = { x: me.pos.x + ((goal.x - me.pos.x) / d) * reach, y: me.pos.y, z: me.pos.z + ((goal.z - me.pos.z) / d) * reach };
    // Open ground the whole way: a knee-high line from where it lands to them (it turns at walls, round nothing).
    if (!view.physics.lineOfSight({ x: land.x, y: land.y + 0.4, z: land.z }, { x: goal.x, y: goal.y + 0.4, z: goal.z })) {
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    const sol = solveThrow(view.physics, eye, land, spec, 1.5);
    if (!sol) {
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: tick + TICK_RATE };
  }

  /**
   * A smoke screen (a smoke grenade carried): caught in the open by an enemy 10-45 m off (no cover, and hurt or shot
   * at), the bot throws one a few metres out toward it, so the cloud stands between them while it moves on or back:
   * the enemy loses sight of it (bots and turrets alike; rounds still pass). Tactical bots do it more. Bounding cover
   * to cover (Phase B, boundPhase), the moving half sends one ahead before it crosses open ground (docs/BOTS.md, "Smoke").
   */
  private considerSmoke(view: BotWorldView, target: CombatantView | undefined): void {
    const tick = view.tick;
    if (view.throwable !== 'smoke' || !(view.throwables ?? 0) || this.throwPlan || tick < this.nextThrow || !target || this.cover) return;
    // Its half on the move with no cover round it (it left cover for one further on, or there is none): smoke first, so
    // the open ground it crosses is out of the enemy's sight. (No dice: bounding, a bot carrying smoke always uses it.)
    if (this.bound === 'move' && !view.reloading) {
      this.smokeScreen(view, target.pos);
      return;
    }
    const me = view.self;
    const shot = !!view.shotAt && tick - view.shotAt.tick < TICK_RATE * 1.5;
    if (me.health >= 70 && !shot) return;
    if (this.rng() > 0.3 + this.tactical * 0.5) return;
    this.smokeScreen(view, target.pos);
  }

  /** Throw smoke a few metres out toward `threat` (the cloud's middle between the bot and it); false when it can't. */
  smokeScreen(view: BotWorldView, threat: Vec3): boolean {
    const me = view.self;
    const d = horizontalDistance(me.pos, threat);
    if (view.throwable !== 'smoke' || !(view.throwables ?? 0) || d < 10 || d > 45) return false;
    const k = 5.5 / d;
    const at = { x: me.pos.x + (threat.x - me.pos.x) * k, y: me.pos.y, z: me.pos.z + (threat.z - me.pos.z) * k };
    const eye = ownEye(me);
    const sol = solveThrow(view.physics, eye, at, THROWABLE_DEFS.smoke.projectile, 2.5);
    if (!sol) {
      this.nextThrow = view.tick + TICK_RATE;
      return false;
    }
    this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: view.tick + TICK_RATE };
    return true;
  }

  /**
   * Gravity Inverters (docs/BOTS.md, "Mines"): whoever steps on one floats up helpless for 2 s, an easy shot. Chased (an
   * enemy in sight 7-14 m off and closer than at its last decision), it drops one on the line between them, just out of
   * its own reach, and backs off; holding a spot (an objective to stand on, a post, cover) with nobody in sight but an
   * enemy seen or heard lately off that way, it lays one 4-6.5 m out toward them, in a doorway where the line crosses
   * one. Never by a teammate, nor on its own way out (one under its feet would lift it).
   */
  private considerInverter(view: BotWorldView, target: CombatantView | undefined, underFire: boolean, holding: boolean, running = false): void {
    const tick = view.tick;
    const me = view.self;
    const was = this.chase;
    this.chase = target ? { slot: target.slot, dist: horizontalDistance(me.pos, target.pos), tick } : null;
    if ((view.throwable !== 'inverter' && view.throwable !== 'rewind') || !(view.throwables ?? 0) || this.throwPlan || tick < this.nextThrow || me.grounded === false || me.climbing) return;
    const rewind = view.throwable === 'rewind';
    if (rewind && (view.mines?.filter((m) => m.rewinds && m.own).length ?? 0) >= REWIND_EACH) return;
    const spec = THROWABLE_DEFS[view.throwable].projectile;
    const eye = ownEye(me);
    let at: Vec3 | null = null;
    let backOff = false;
    if (target && was && was.slot === target.slot && tick - was.tick < TICK_RATE) {
      const d = this.chase!.dist;
      // (On the run with a flag it needn't be gained on, nor does it leave it to chance: 3 s are worth most there.)
      const flee = rewind && running;
      const closing = was.dist - d > 0.25 || flee;
      const healed = rewind && tick - (view.struck?.(target.slot) ?? -Infinity) < REWIND_HURT;
      if (closing && !healed && d >= INVERTER_CHASED[0] && d <= INVERTER_CHASED[1] && !target.mounted && Math.abs(target.pos.y - me.pos.y) < 1.2 && (flee || this.rng() < 0.35 + this.tactical * 0.5)) {
        // Just out of its own reach on the line to them: they arrive after it arms.
        const k = (rewind ? REWIND_DROP : INVERTER_DROP) / d;
        at = { x: me.pos.x + (target.pos.x - me.pos.x) * k, y: me.pos.y, z: me.pos.z + (target.pos.z - me.pos.z) * k };
        backOff = true;
      }
    } else if (!target && !underFire && holding && this.rng() < 0.2 + this.tactical * 0.4) {
      const seen = this.lastKnown && tick - this.lastKnown.tick < TICK_RATE * 20 ? this.lastKnown.pos : this.heard && tick - this.heard.tick < TICK_RATE * 10 ? this.heard.pos : null;
      const d = seen ? horizontalDistance(me.pos, seen) : 0;
      if (seen && d > INVERTER_LAY[1] + 2 && d < 40) {
        const dx = (seen.x - me.pos.x) / d;
        const dz = (seen.z - me.pos.z) / d;
        // Along the line toward them, the first doorway it crosses; else the far end of the reach. (A wall short of it: no.)
        const wall = view.physics.raycastWorld({ x: eye.x, y: me.pos.y + 0.5, z: eye.z }, { x: dx, y: 0, z: dz }, INVERTER_LAY[1] + 1);
        const reach = Math.min(INVERTER_LAY[1], (wall ?? Infinity) - 1);
        if (reach >= INVERTER_LAY[0]) {
          let pick = reach;
          for (let r = INVERTER_LAY[0]; r <= reach; r += 0.5) {
            if (isDoorway(view.physics, { x: me.pos.x + dx * r, y: me.pos.y, z: me.pos.z + dz * r }, dx, dz)) {
              pick = r;
              break;
            }
          }
          at = { x: me.pos.x + dx * pick, y: me.pos.y, z: me.pos.z + dz * pick };
        }
      }
    }
    if (!at) return;
    // Not by a teammate, nor one of its side's mines already there.
    // (Nor where a teammate is about to lay one: two in a doorway decided at the same moment, neither seeing the other's.)
    const side = rewind ? view.plan?.claims : null;
    if (this.allyNear(view, at.x, at.y + 0.9, at.z, spec.mine!.triggerRadius + 1.5) || view.mines?.some((m) => m.ours && horizontalDistance(m.pos, at!) < 3) || side?.mineNear(at, 3, me.slot, tick)) {
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    const sol = solveThrow(view.physics, eye, at, spec, 1.2);
    if (!sol || horizontalDistance(sol.impact, me.pos) < spec.mine!.triggerRadius + 0.8) {
      this.nextThrow = tick + TICK_RATE;
      return;
    }
    // Chased: it backs off the way it came while the mine arms (the dodge runs it clear of where it landed).
    this.throwPlan = { yaw: sol.yaw, pitch: sol.pitch, until: tick + TICK_RATE, ...(backOff ? { clear: sol.impact, fuse: spec.mine!.armSeconds } : {}) };
    side?.layMine(sol.impact, me.slot, tick);
    if (rewind) this.rewindsLaid++;
    else this.invertersLaid++;
  }

  // ------------------------------------------------------------------ turrets and vehicles

  /** Can hurt a tank's crew (through the tank): something that hurts vehicles, carried or the seat's gun. */
  private armedVsTanks(view: BotWorldView): boolean {
    return (!!view.seat?.weapon && antiVehicle(view.seat.weapon) && view.seat.shells !== 0) || this.canHurtVehicles(view);
  }

  /**
   * Carries something that hurts vehicles properly: a launcher with rounds, or a grenade with a big blast. With an
   * enemy tank about (armourAbout) grenades don't count: two frags barely mark one (100 x 1.25 of its 1200 each).
   */
  private canHurtVehicles(view: BotWorldView): boolean {
    if (this.hasLauncher(view)) return true;
    if (this.armourAbout(view.tick)) return false;
    const t = view.throwable;
    return !!t && t !== 'mine' && t !== 'sandbag' && (view.throwables ?? 0) > 0 && THROWABLE_DEFS[t].projectile.splashDamage >= ANTI_VEHICLE_SPLASH;
  }

  /** Carries a weapon that hurts vehicles (antiVehicle: a rocket or grenade launcher) with rounds left. */
  private hasLauncher(view: BotWorldView): boolean {
    for (const w of view.inventory) if (antiVehicle(w.def) && w.mag + w.reserve > 0) return true;
    return false;
  }

  /**
   * An enemy tank about (any armoured vehicle with an enemy aboard, alive, within ARMOUR_ALERT_RANGE): remembered for
   * VEHICLE_MEMORY s, as an enemy vehicle seen (fetchLauncher), even while its sealed crew isn't the target.
   */
  private watchArmour(view: BotWorldView): void {
    const mounts = view.mounts;
    if (!mounts?.length) return;
    const me = view.self.pos;
    const hostile = slotsOf(view.others);
    let best: MountView | null = null;
    let bestD = ARMOUR_ALERT_RANGE;
    for (const m of mounts) {
      if (m.kind !== 'vehicle' || !m.alive || !(m.armoured || m.sealed)) continue;
      const d = horizontalDistance(me, m.pos);
      if (d >= bestD) continue;
      let enemy = false;
      for (const s of m.seats) if (s.by !== undefined && hostile.has(s.by)) enemy = true;
      if (!enemy) continue;
      best = m;
      bestD = d;
    }
    if (!best) return;
    this.armourMount = best;
    this.armourSeenTick = view.tick;
    this.vehicleSeenTick = view.tick;
  }

  /** An enemy tank was about lately (watchArmour). */
  private armourAbout(tick: number): boolean {
    return tick - this.armourSeenTick <= TICK_RATE * VEHICLE_MEMORY;
  }

  /**
   * An enemy vehicle seen lately (or in sight, not too close) and nothing
   * that hurts it: go for a launcher lying close by (further with a tank
   * about). True when it set off.
   */
  private fetchLauncher(view: BotWorldView, target: CombatantView | undefined): boolean {
    const tick = view.tick;
    if (tick - this.vehicleSeenTick > TICK_RATE * VEHICLE_MEMORY || view.orderGoal) return false;
    // Fighting someone on foot, or a vehicle right on top of us: fight (or dodge) first.
    // (An open vehicle's driver and riders are exposed (Match.openHull): fight them with what it has.)
    if (target && (this.targetMount?.kind !== 'vehicle' || !target.sheltered || horizontalDistance(view.self.pos, target.pos) < 15)) return false;
    const p = this.pickupGoal(view, 'weapon', this.armourAbout(tick) ? ARMOUR_LAUNCHER_DETOUR : LAUNCHER_DETOUR, antiVehicle);
    if (!p) return false;
    this.roamGoal = p;
    this.gunNearby = p;
    this.via = null;
    return true;
  }

  /** How long (ticks) this bot takes to react to something it sees. */
  private reactionTicks(): number {
    return (this.difficulty.reactionMs / 1000) * TICK_RATE * (1.5 - this.profile.reactionSpeed / 100);
  }

  /**
   * An enemy vehicle bearing down on the bot (driven at it, or just coming
   * its way): step out of its path, after its reaction time, if it notices
   * at all (easier bots often don't). Arithmetic only, at decision rate; one
   * sight ray when a dodge starts, to pick a side with room.
   */
  private watchTraffic(view: BotWorldView): void {
    const tick = view.tick;
    if (this.dodge && tick >= this.dodge.until) this.dodge = null;
    const mounts = view.mounts;
    if (!mounts?.length) {
      this.roadkill = null;
      return;
    }
    const me = view.self;
    const hostile = slotsOf(view.others);
    let worst: MountView | null = null;
    let hit: { eta: number; away: number } | null = null;
    for (const m of mounts) {
      if (m.kind !== 'vehicle' || !m.alive || (m.speed ?? 0) < ROADKILL_SPEED) continue;
      let enemyAboard = false;
      for (const s of m.seats) if (s.role === 'driver' && s.by !== undefined && hostile.has(s.by)) enemyAboard = true;
      if (!enemyAboard) continue;
      const h = inVehiclePath(m, me.pos);
      if (h && (!hit || h.eta < hit.eta)) {
        worst = m;
        hit = h;
      }
    }
    if (!worst || !hit) {
      this.roadkill = null;
      return;
    }
    if (this.roadkill?.index !== worst.index) this.roadkill = { index: worst.index, since: tick, notice: this.rng() < 0.4 + 0.6 * this.difficulty.tactics };
    if (!this.roadkill.notice || tick - this.roadkill.since < this.reactionTicks()) return;
    let yaw = hit.away;
    if (!this.dodge && hit.eta > 1.5) {
      // A wall that side: the other side, while there is time to cross.
      const chest = { x: me.pos.x, y: me.pos.y + 1, z: me.pos.z };
      if (!view.physics.lineOfSight(chest, { x: chest.x + Math.sin(yaw) * 3, y: chest.y, z: chest.z + Math.cos(yaw) * 3 })) yaw += Math.PI;
    } else if (this.dodge) yaw = this.dodge.yaw;
    this.dodge = { yaw, until: tick + Math.round(TICK_RATE * DODGE_SECONDS), sprint: hit.eta < DODGE_SPRINT_ETA };
  }

  /**
   * An enemy's wail (a blast of force winding up, a quarter second) with it in the cone: once its reaction time has
   * run, if it reacts at all (WAIL_REACT by difficulty), it runs out of the cone, sideways and a little away
   * (WAIL_ESCAPE off the line of the blast), for WAIL_DODGE seconds (`dodge`, as from a vehicle).
   */
  private hearWails(view: BotWorldView): void {
    const tick = view.tick;
    const me = view.self.pos;
    for (const w of view.wails ?? []) {
      const key = w.by * 100000 + w.tick;
      if (this.wailsHeard.includes(key)) continue;
      this.wailsHeard.push(key);
      if (this.wailsHeard.length > 8) this.wailsHeard.shift();
      const d = horizontalDistance(w.pos, me);
      const bearing = Math.atan2(me.x - w.pos.x, me.z - w.pos.z);
      const off = angleDelta(w.yaw, bearing);
      if (d > w.reach + 1.5 || Math.abs(off) > w.half + 0.25) continue;
      if (this.rng() >= WAIL_REACT[this.difficulty.id]) continue;
      const side = Math.abs(off) > 0.05 ? Math.sign(off) : this.rng() < 0.5 ? -1 : 1;
      this.wailDodge = { start: w.tick + Math.min(WAIL_DELAY_MAX, Math.round(this.reactionTicks())), yaw: w.yaw + side * WAIL_ESCAPE };
      this.wailsDodged++;
    }
    const wd = this.wailDodge;
    if (wd && tick >= wd.start) {
      this.dodge = { yaw: wd.yaw, until: tick + Math.round(TICK_RATE * WAIL_DODGE), sprint: true };
      this.wailDodge = null;
    }
  }
  private readonly wailsHeard: number[] = [];
  private wailDodge: { start: number; yaw: number } | null = null;
  /** Times it heard a wail in front of it and stepped out (measuring: tools/bots/repulsion.ts). */
  wailsDodged = 0;

  /**
   * Worth a shell (limited mounted ammunition, the Tank's cannon): a vehicle, a turret or a sentry always; someone on
   * foot only far enough off that the blast spares the tank, and then while there are shells to spare (over
   * SHELL_RESERVE of the load) or with another enemy beside them. Never with none left.
   */
  private worthShell(view: BotWorldView, shells: number, max: number, t: CombatantView): boolean {
    if (shells <= 0) return false;
    if (t.mounted || t.object) return true;
    if (horizontalDistance(view.self.pos, t.pos) < SHELL_MIN_RANGE) return false;
    if (shells > Math.ceil(max * SHELL_RESERVE)) return true;
    for (const o of view.others) if (o !== t && o.alive && horizontalDistance(o.pos, t.pos) < 5) return true;
    return false;
  }

  /**
   * Where a bot at the wheel goes to refill its vehicle's limited gun (the Tank's cannon: its own, driverFires, or a
   * crewmate's), or null: out of shells, an ammo pickup within AMMO_DETOUR; low (AMMO_LOW_SHARE) with no target, or
   * already on its way and not yet full, within AMMO_LOW_DETOUR.
   */
  private resupplyFor(view: BotWorldView, m: MountView, seat: SeatView, target: CombatantView | undefined): Vec3 | null {
    const gun = seat.shells !== undefined ? seat : m.seats.find((s) => s.shells !== undefined && s.maxShells);
    if (gun?.shells === undefined || !gun.maxShells) return null;
    if (gun.shells === 0) return this.ammoPickupFor(view, m.pos, gun.refills, AMMO_DETOUR);
    if (gun.shells >= gun.maxShells) return null;
    if (this.tankResupply || (!target && gun.shells <= gun.maxShells * AMMO_LOW_SHARE)) return this.ammoPickupFor(view, m.pos, gun.refills, AMMO_LOW_DETOUR);
    return null;
  }

  /** One of the pickups that refill the gun (`refills`, SeatAmmo.pickups: the Ammo Box) that is up, within `reach` of `from` (a tank short of shells drives over it), or null. */
  private ammoPickupFor(view: BotWorldView, from: Vec3, refills: readonly string[] | undefined, reach = AMMO_DETOUR): Vec3 | null {
    if (!refills?.length) return null;
    let best: Vec3 | null = null;
    let bestD = reach;
    for (const p of view.pickups) {
      if (!p.available || !refills.includes(p.item.id)) continue;
      if ((this.ammoSkip.get(`${p.pos.x},${p.pos.z}`) ?? -1) > view.tick) continue;
      const d = horizontalDistance(p.pos, from) + Math.abs(p.pos.y - from.y) * 3;
      if (d < bestD) {
        best = p.pos;
        bestD = d;
      }
    }
    return best;
  }

  /** Explosives at an enemy in a vehicle go at the hull (low), not at the head poking out of it. */
  private aimStance(def: WeaponDefinition | undefined, t: CombatantView): Stance | undefined {
    return def && this.targetMount && t.slot === this.targetSlot && (antiVehicle(def) || (def.projectile?.emp && this.targetMount.kind === 'vehicle')) ? 2 : t.stance;
  }

  private hullAim: Vec3 = { x: 0, y: 0, z: 0 };

  /**
   * Where to aim at `t`: a weapon that hurts vehicles at an enemy in a vehicle goes at the middle of its hull (a tank's
   * crew can't be hit and its turret isn't solid: a rocket at the gunner flies over the deck), with aimStance's low aim
   * point (prone: 0.6 of 0.8 m up) landing on the box's centre. Anyone else: where they stand.
   */
  private aimPos(def: WeaponDefinition | undefined, t: CombatantView): Vec3 {
    const m = this.targetMount;
    if (!def || !m || m.kind !== 'vehicle' || t.slot !== this.targetSlot || !(antiVehicle(def) || def.projectile?.emp)) return t.pos;
    const h = this.hullAim;
    if (def.projectile?.emp) {
      // (The aim model leads by part of the flight itself: here the rest of it.)
      const eye = this.eyeAt;
      const p = vehicleAhead(m, eye, (distance(eye, m.pos) / def.projectile.speed) * (0.65 - 0.5 * this.difficulty.aim.prediction));
      h.x = p.x;
      h.y = p.y - STANCES[2].height * 0.6 * (t.size ?? 1);
      h.z = p.z;
      return h;
    }
    h.x = m.pos.x;
    h.y = m.pos.y + (m.half?.[1] ?? 0.8) - STANCES[2].height * 0.6 * (t.size ?? 1);
    h.z = m.pos.z;
    return h;
  }

  /**
   * Leave mount `index` alone for a while (stuck in it, couldn't reach it, couldn't get in): each time it gives up on
   * the same one it stays away twice as long (avoidSeconds), so a vehicle nobody can use stops drawing it back.
   */
  private giveUpOn(index: number, tick: number): void {
    // Already leaving it alone (the stuck checks run every tick until it is out): once per give-up.
    if ((this.avoidMounts.get(index) ?? -Infinity) > tick) return;
    const n = (this.giveUps.get(index) ?? 0) + 1;
    this.giveUps.set(index, n);
    this.avoidMounts.set(index, tick + Math.round(TICK_RATE * avoidSeconds(n)));
    this.boardFails.delete(index);
    if (this.boardTry?.index === index) this.boardTry = null;
    this.boarding.gaveUp++;
  }

  private considerMount(view: BotWorldView, target: CombatantView | undefined): void {
    const mounts = view.mounts;
    if (!mounts?.length || this.mountPlan || this.fitCheck || hasTag(this.profile, 'NPC') || view.tick < this.nextMountTick) return;
    if ((view.tick + this.slot * 7) % (TICK_RATE / 2) >= DECIDE_TICKS) return;
    const me = view.self;
    // A teammate driving by with a seat free: hop in (unless on station somewhere it was sent, or in a close fight).
    const g = view.orderGoal;
    const onStation = !!g && horizontalDistance(me.pos, g.pos) < g.radius + 8;
    const ride = view.allies?.length ? rideFor(mounts, me.pos, me.slot, view.allies, RIDE_REACH, this.skipMount) : null;
    if (ride && !(onStation && horizontalDistance(g!.pos, ride.pos) > g!.radius + 4)) {
      const close = target && horizontalDistance(me.pos, target.pos) < 12 && horizontalDistance(me.pos, ride.pos) > 6;
      if (!close && this.rng() < 0.6 + (this.profile.teamLoyalty / 100) * 0.4) {
        this.mountPlan = { index: ride.index, until: view.tick + TICK_RATE * 8, drive: false, ride: true };
        if (this.giveUps.has(ride.index)) this.boarding.back++;
        this.state = 'mount';
        return;
      }
    }
    const enemy = target?.pos ?? (this.lastKnown && view.tick - this.lastKnown.tick < TICK_RATE * 4 ? this.lastKnown.pos : null);
    if (enemy) {
      // A turret covering the enemy, closer to us than they are.
      if (target && horizontalDistance(me.pos, target.pos) < 12) return;
      const m = turretFor(mounts, me.pos, enemy, Math.min(14, horizontalDistance(me.pos, enemy) * 0.6), this.skipMount);
      if (m && this.rng() < 0.4 + this.tactical * 0.6) {
        this.mountPlan = { index: m.index, until: view.tick + TICK_RATE * 6, drive: false };
        if (this.giveUps.has(m.index)) this.boarding.back++;
        this.state = 'mount';
      }
      return;
    }
    // Worth a drive only for a long trip: the current goal if it is far, else the push to the far side. With a vantage
    // spot to go to or to hold, only a far spot. (It left the spot it held for a car beside it, or drove off to the goal
    // it had before and walked back.)
    const spot = this.vantage?.pos;
    if (spot && horizontalDistance(me.pos, spot) < VEHICLE_TRIP) return;
    let goal = spot ?? this.roamGoal ?? view.orderGoal?.pos ?? null;
    if (!spot && !view.orderGoal && (!goal || horizontalDistance(me.pos, goal) < VEHICLE_TRIP)) {
      // A gun close by comes first.
      if (bestLoadedDesirability(view.inventory) <= SIDEARM && this.pickupGoal(view, 'weapon', GUN_DETOUR)) return;
      goal = farthest(view.spawnPoints, me.pos) ?? goal;
    }
    if (!goal) return;
    const v = vehicleFor(mounts, me.pos, goal, 22, this.skipMount);
    if (v && this.rng() < 0.5) {
      // Drive only along an open route (no long detours).
      // A boat (a vehicle that rides on water) may head straight across instead (see thinkMounted).
      const miss = this.driveMiss;
      if (miss && miss.index === v.index && view.tick < miss.until && distance(miss.goal, goal) < 8) return;
      const route = view.nav.findPath(v.pos, goal);
      if ((!route || pathLength(route) > horizontalDistance(v.pos, goal) * DRIVE_DETOUR) && !v.floats) {
        this.driveMiss = { index: v.index, goal: { ...goal }, until: view.tick + TICK_RATE * NO_FIT_SECONDS };
        return;
      }
      // Only where it fits: the route is for people, and a vehicle wedges in their passages (or plugs a door). Checked
      // over as many ticks as it takes (fix 8: the tick's share of physics calls; carryOnFit), not all at once.
      if (route) {
        this.narrow = null;
        this.fitCheck = { check: new FitCheck(view.physics, v, route, Infinity, mounts), index: v.index, at: { ...v.pos }, goal: { ...goal }, route, gone: view.nav.goneVersion, until: view.tick + TICK_RATE * FIT_CHECK_SECONDS };
        this.carryOnFit(view);
        return;
      }
      this.boardToDrive(view.tick, v.index, goal);
    }
  }

  /** Off to drive vehicle `index` to `goal`. */
  private boardToDrive(tick: number, index: number, goal: Vec3): void {
    this.roamGoal = { ...goal };
    this.via = null;
    this.mountPlan = { index, until: tick + TICK_RATE * 8, drive: true };
    if (this.giveUps.has(index)) this.boarding.back++;
    this.state = 'mount';
  }

  /**
   * A vehicle fit check under way (fix 8): on with it as far as the tick's allowance goes. It fits: off to drive it. It
   * doesn't: the next way that keeps off the narrow place is checked (roundNarrow), and with none that vehicle is left
   * alone NO_FIT_SECONDS. Dropped when it no longer makes sense (a fight, a plan of its own, the vehicle gone or moved,
   * taken too long).
   */
  private carryOnFit(view: BotWorldView): void {
    const f = this.fitCheck;
    if (!f) return;
    const tick = view.tick;
    const m = view.mounts?.find((x) => x.index === f.index);
    if (this.mountPlan || this.targetSlot !== null || view.seat || tick > f.until || !m || horizontalDistance(m.pos, f.at) > 1.5) {
      this.fitCheck = null;
      return;
    }
    const left = view.nav.fitAllowance;
    if (left <= 0) return;
    const before = f.check.calls;
    const fits = f.check.run(left);
    view.nav.spendFit(f.check.calls - before);
    if (fits === undefined) return;
    this.fitCheck = null;
    if (!fits) {
      const round = this.roundNarrow(view, m, f.goal, f.check.shut.at);
      if (round) {
        this.fitCheck = { ...f, check: new FitCheck(view.physics, m, round, Infinity, view.mounts), route: round, until: tick + TICK_RATE * FIT_CHECK_SECONDS };
        return;
      }
      // (Not a give-up: another goal may give it a route that fits. Looked at again in NO_FIT_SECONDS.)
      this.avoidMounts.set(f.index, tick + TICK_RATE * NO_FIT_SECONDS);
      return;
    }
    this.boardedFit = { index: f.index, at: f.at, goal: f.goal, route: f.route, line: f.check.shut.line, gone: f.gone, tick };
    this.boardToDrive(tick, f.index, f.goal);
  }

  /** The way to drive `m` to `goal`: the shortest, but off what stood in its way (narrow; `full`: by both of NavWorld.findPathClear's searches, else the quick one alone). */
  private driveWay(view: BotWorldView, m: MountView, goal: Vec3, full: boolean): Vec3[] | null {
    const discs = this.narrow?.index === m.index ? this.narrow.discs : [];
    return discs.length ? view.nav.findPathClear(m.pos, goal, discs, 0, 0, false, false, full ? 'shorter' : false) : view.nav.findPath(m.pos, goal);
  }

  /**
   * The way to `goal` is too narrow for `m`, for what stands at `at`: the next one, which keeps off it, or null (there
   * is none, it is too long a way round, or it has looked for `most` of them). The navmesh's shortest way is a
   * person's: at St. Jasper's a buggy's driver got out before a gap 3 m wide, the road round it open.
   */
  private roundNarrow(view: BotWorldView, m: MountView, goal: Vec3, at: Vec3 | undefined, most = NARROW_TRIES): Vec3[] | null {
    if (!at || (this.narrow?.index === m.index && this.narrow.tries >= most)) return null;
    this.keepOff(view, m, at).tries++;
    view.nav.spendLongSearch();
    const way = this.driveWay(view, m, goal, true);
    return way && way.length > 1 && pathLength(way) <= horizontalDistance(m.pos, goal) * DRIVE_DETOUR ? way : null;
  }

  /**
   * `m`'s ways keep off what stands at `at` from now on (driveWay): by its half width, and further each time it is the
   * same thing again (a long hull swings over what its middle goes round).
   */
  private keepOff(view: BotWorldView, m: MountView, at: Vec3): NonNullable<BotBrain['narrow']> {
    if (this.narrow?.index !== m.index) this.narrow = { index: m.index, discs: [], tries: 0 };
    const { discs } = this.narrow;
    const room = (m.routeHalfWidth ?? 0) + NARROW_CLEAR;
    // A parked vehicle is gone round whole (by places on it, each of its corners took a try).
    const parked = view.mounts?.find((o) => o.index !== m.index && (o.alive || o.wreck) && (o.speed ?? 0) < 1 && onFootprint(o, at, 0.5));
    const again = discs.filter((d) => (parked ? d.of === parked.index : d.of === undefined && distance(d.pos, at) < NARROW_CLEAR));
    const swing = Math.max(0, (m.half?.[2] ?? 0) - (m.routeHalfWidth ?? 0));
    for (const d of again) d.r = Math.min(d.r + NARROW_CLEAR, d.r0 + swing);
    // (Afloat it was looked for at the water's height: the ways run on the bed.)
    if (!again.length) for (const d of parked ? circlesRound(parked, room) : [{ pos: at, r: room }]) discs.push({ ...d, r0: d.r, pos: m.afloat ? { ...d.pos, y: view.nav.groundAt(d.pos) ?? d.pos.y } : d.pos, ...(parked ? { of: parked.index } : {}) });
    while (discs.length > NARROW_KEPT) discs.shift();
    return this.narrow;
  }

  /**
   * Stuck and backing out: what stopped it is in its way, whatever the fit check made of it (a kerb or a flower bed it
   * sees no wall in, a post beside the line it was to pass a little off): out of there, its way is one that keeps off it.
   * (It went for its route's last point as the crow flies, into the next thing.)
   */
  private markBump(view: BotWorldView, m: MountView): void {
    this.keepOff(view, m, bumpedInto(view.physics, m));
    this.drive.bumped = true;
  }

  /**
   * `route` as far as `m` fits along it (`along`, FitCheck.shut), with its nose short of the narrow place, for a goal it
   * can't drive to (in a building): the rest is a short walk. Null where that is too far, or it stands there already.
   */
  private driveShort(m: MountView, route: readonly Vec3[], along: number | undefined): DriveShort | null {
    if (along === undefined || m.sealed) return null;
    const drive = along - Math.max(m.half?.[0] ?? 0, m.half?.[2] ?? 0) - 1;
    const walk = pathLength(route) - drive;
    if (walk > WALK_ON || drive < 8) return null;
    const way = trimRouteEnd(route, walk);
    // (On foot it takes some three times as long.)
    return way.length > 1 ? { way, cost: drive + walk * 3 } : null;
  }

  /**
   * A new route for the vehicle at the wheel, its fit known (thinkMounted): an ammo pickup it can't drive to (on a
   * gallery, through a door) is left alone a while (it isn't a reason to get out: next time round the goal is the next
   * one, or where it was going); otherwise it takes the route if it fits, or if it has none to keep to (then, not
   * fitting, it gets out: routeTooNarrow).
   */
  private settleRoute(next: Vec3[], fits: boolean, resupply: Vec3 | null, tick: number): void {
    if (!fits && resupply) this.ammoSkip.set(`${resupply.x},${resupply.z}`, tick + TICK_RATE * NO_FIT_SECONDS * 3);
    else if (fits || this.path.length < 2) {
      this.path = next;
      this.pathIndex = 1;
      this.routeTooNarrow = !fits;
    }
  }

  /**
   * On with a mounted route's fit check (`allowance` physics calls): timed and counted on their own (simProfile
   * `mountFit`, `mountFitCalls`; `kind` counts the checks finished at entry and at a refresh), apart from route search
   * (`nav`), and charged to the tick's fit allowance.
   */
  private runMountedFit(view: BotWorldView, check: FitCheck, allowance: number, kind: 'mountFitEntry' | 'mountFitRefresh'): boolean | undefined {
    const before = check.calls;
    const t0 = simProfile.on ? performance.now() : 0;
    const fits = check.run(allowance);
    const spent = check.calls - before;
    if (simProfile.on) {
      simProfile.add('mountFit', performance.now() - t0);
      simProfile.count('mountFitCalls', spent);
      if (fits !== undefined) simProfile.count(kind);
    }
    view.nav.spendFit(spent);
    return fits;
  }

  /**
   * Just in at the wheel: does boarding's passed check (boardedFit) cover the route `next` to `goal`? Only for the same
   * vehicle, still within 1.5 m of where it was checked (as boarding's own check is dropped past that: carryOnFit), the
   * same goal, the ground unchanged, within the boarding's time, and the same route but for where it starts (each
   * corner within half a metre). Boarding checked it to its end, so the first FIT_AHEAD m are known to fit.
   */
  private boardedRouteHolds(b: NonNullable<BotBrain['boardedFit']>, view: BotWorldView, m: MountView, goal: Vec3, next: Vec3[], tick: number): boolean {
    if (b.index !== m.index || b.gone !== view.nav.goneVersion || tick - b.tick > TICK_RATE * 10) return false;
    if (horizontalDistance(m.pos, b.at) > 1.5 || horizontalDistance(goal, b.goal) > 0.5) return false;
    if (next.length !== b.route.length) return false;
    for (let i = 1; i < next.length; i++) if (distance(next[i]!, b.route[i]!) > 0.5) return false;
    return true;
  }

  /** At the wheel, a route's check under way (mountedFit): on with it, or dropped when it no longer makes sense. */
  private carryOnMountedFit(view: BotWorldView, m: MountView, tick: number): void {
    const f = this.mountedFit!;
    if (f.mount !== m.index || view.nav.goneVersion !== f.gone || tick > f.until || horizontalDistance(m.pos, f.at) > MOUNTED_FIT_DRIFT) {
      this.mountedFit = null;
      // (Ground gone, or far along: planned again next tick rather than at the next refresh.)
      if (f.mount === m.index && tick <= f.until) this.lastPathTick = -Infinity;
      if (simProfile.on) simProfile.count('mountFitDropped');
      return;
    }
    const left = view.nav.fitAllowance;
    if (left <= 0) return;
    const fits = this.runMountedFit(view, f.check, left, f.entry ? 'mountFitEntry' : 'mountFitRefresh');
    if (fits === undefined) return;
    this.mountedFit = null;
    if (fits || f.resupply) {
      // (The way its hull takes along it; on to the route's end, where the check stopped short of an ammo pickup.)
      const line = fits ? f.check.shut.line : undefined;
      const end = f.next[f.next.length - 1]!;
      this.settleRoute(line ? (horizontalDistance(line[line.length - 1]!, end) > 0.1 ? [...line, end] : line) : f.next, fits, f.resupply, tick);
      return;
    }
    // Its own way has no room any more: the one just found is next, before anything else is tried. (That one was dropped, though it
    // had room: beside St. Jasper's road a driver went on along its old way, into a notice board.)
    if (f.other) {
      this.mountedFit = { ...f, check: new FitCheck(view.physics, m, f.other, FIT_AHEAD, view.mounts), next: f.other, other: null, until: tick + TICK_RATE * FIT_CHECK_SECONDS };
      return;
    }
    const part = this.driveShort(m, f.next, f.check.shut.along);
    const short = part && (!f.short || part.cost < f.short.cost) ? part : (f.short ?? null);
    // Round the narrow place; with no way round it, as far as it can drive; with that too far off, out here. On a way
    // of its own it keeps that, unless the place is close to its goal or it is off that way (a corner, a wall between):
    // the check is a careful one, and it gets through more often than not (looking for another at every no, it turned
    // back at full speed on Iron Maw's ramps).
    const off = !f.entry && !!this.path[this.pathIndex] && !this.openTo(view, m, this.path[this.pathIndex]!);
    const round = f.entry || part || off ? this.roundNarrow(view, m, f.goal, f.check.shut.at, f.entry ? NARROW_TRIES : NARROW_TRIES_ON) : null;
    if (round) this.mountedFit = { ...f, check: new FitCheck(view.physics, m, round, FIT_AHEAD, view.mounts), next: round, until: tick + TICK_RATE * FIT_CHECK_SECONDS, short };
    else if (short) {
      this.settleRoute(short.way, true, null, tick);
      this.goal = { ...short.way[short.way.length - 1]! };
      this.driveEnd = { at: { ...this.goal }, of: this.driveEnd?.of ?? { ...f.goal } };
    } else this.settleRoute(f.next, false, null, tick);
  }

  /** In a turret or vehicle. */
  private thinkMounted(view: BotWorldView, seq: number, target: CombatantView | undefined, ctx: AimContext): PlayerInput {
    const tick = view.tick;
    const seat = view.seat!;
    const m = view.mounts?.find((x) => x.index === seat.mount);
    if (this.state !== 'mounted') {
      this.state = 'mounted';
      this.mountedSince = tick;
      // In: whatever it tried before at this one worked in the end.
      this.boardTry = null;
      this.boardFails.delete(seat.mount);
      this.giveUps.delete(seat.mount);
      this.drive = freshDrive();
      this.waterRound = { tries: 0, to: null, until: 0 };
      this.useLatch = true;
      this.path = [];
      this.goal = null;
      this.moveX = this.moveZ = 0;
      this.rideIdleSince = this.noDriverSince = -Infinity;
      this.bailDelay = Math.round(TICK_RATE * (0.35 + this.rng() * 0.5));
      this.riderHeadway = { pos: null, tick: 0 };
      this.driveLeft = { left: Infinity, tick };
      this.dodge = null;
      this.roadkill = null;
      // (A trip for shells belongs to the tank it was made in: not carried into the next seat.)
      this.tankResupply = false;
      this.mountedFit = null;
      this.driveEnd = null;
    }
    this.mountPlan = null;
    let forward = 0;
    let right = 0;
    let buttons = 0;
    let leave = false;
    // Wants out but brakes first (BAIL_SPEED): `leave` stays true, the use button waits.
    let slowing = false;
    const gunCtx: AimContext = { ...ctx, weapon: seat.weapon ?? ctx.weapon, steady: !!seat.weapon, speed: 0, stance: 0, reach: null };
    const armed = !!seat.weapon || seat.role === 'passenger';
    const inSeatArc = (p: Vec3) => !m || inArc(m, seat, p) || (!seat.weapon && seat.role === 'passenger');
    let fireAt: CombatantView | undefined = target && armed && inSeatArc(target.pos) ? target : undefined;
    // Limited shells (the Tank's cannon): only at targets worth one.
    const worth = !target || seat.shells === undefined || this.worthShell(view, seat.shells, seat.maxShells ?? seat.shells, target);
    if (!worth) fireAt = undefined;
    if (seat.role === 'driver' && m) {
      // Out of shells, or low on them out of a fight, with an ammo pickup close by: go and drive over it (it refills
      // them all). The driver's own gun (driverFires), or the cannon a crewmate mans.
      const resupply = this.resupplyFor(view, m, seat, target);
      const bound = resupply ?? this.roamGoal ?? view.orderGoal?.pos ?? farthest(view.spawnPoints, m.pos) ?? m.pos;
      // (To where it can drive, for a goal it can't drive to: driveShort.)
      if (this.driveEnd && horizontalDistance(this.driveEnd.of, bound) > 3) this.driveEnd = null;
      const goal = this.driveEnd?.at ?? bound;
      const left = horizontalDistance(m.pos, goal);
      // Backing out of something: no way is looked for from a place it is leaving. Out: one round that (markBump).
      const backing = this.drive.bumped && tick < this.drive.reverseUntil;
      const backedOut = this.drive.bumped && !backing;
      if (!backing && (backedOut || !this.goal || horizontalDistance(this.goal, goal) > 3 || tick - this.lastPathTick > TICK_RATE * 2)) {
        this.drive.bumped = false;
        this.goal = { ...goal };
        // (A new search supersedes a check under way: GPT audit S04.)
        this.mountedFit = null;
        // (On its way round a narrow place: another is looked for by the quick search only, and with none from here it keeps to the one it has.)
        const round = this.narrow?.index === m.index && this.path.length > 1;
        if (backedOut && round) view.nav.spendLongSearch();
        const found = this.driveWay(view, m, goal, !round || backedOut);
        // (Held still for its check, as when it got in: the way it had leads into what it backed out of.)
        if (backedOut && found) this.path = [];
        if (this.narrow) this.narrow.tries = 0;
        let next = found ?? [];
        // The way it is on, while that is about as short: with two ways round a post, as long, it changed over at every
        // look, at 17 m/s, and drove into the post between them (the flagpole behind St. Jasper's gate).
        const on = this.path.length > 1 && !m.afloat && horizontalDistance(this.path[this.path.length - 1]!, goal) < 3 ? [{ ...m.pos }, ...this.path.slice(this.pathIndex)] : [];
        if (on.length > 1 && (!found || pathLength(on) < pathLength(next) + KEEP_WAY) && view.nav.walkable(m.pos, on[1]!)) next = on;
        // On water the navmesh has no route (or only the long way round the shore): straight across, then up the bank.
        // (Ashore only where nothing stands in that line: a hovercraft in the town went straight for its goal, into the
        // houses, and circled there.)
        const across = m.floats && (next.length < 2 || pathLength(next) > left * 1.5) && (m.afloat || openWay(view.physics, m, goal));
        if (across) next = [];
        this.lastPathTick = tick;
        // A route through somewhere it doesn't fit (a door, a passage between pillars, stairs under a beam): it keeps
        // the route it has (that one fitted: where it set off for), or with none, and none round that place, gets out here and goes on foot,
        // rather than steering in and wedging or plugging it. (Getting out wherever a new route didn't fit left
        // vehicles parked at the foot of the narrow bit, in everyone's way.)
        // (An ammo box is a solid crate, sim/resupply.ts: the vehicle refills pulled up beside it, so the route only has to
        // fit up to a stop short of it.)
        const fitPath = resupply && next.length >= 2 ? trimRouteEnd(next, Math.max(m.half?.[0] ?? 0, m.half?.[2] ?? 0) + 1.2) : next;
        const boarded = this.boardedFit;
        this.boardedFit = null;
        if (!next.length && round && !across) {
          // (None from here: on along the one it has.)
        } else if (fitPath.length < 2) this.settleRoute(next, true, resupply, tick);
        else if (this.path.length < 2 && boarded && this.boardedRouteHolds(boarded, view, m, goal, next, tick)) {
          // Just in, on the route boarding checked to its end (the same vehicle, hardly moved, the same goal and route,
          // the ground unchanged): known to fit, not checked again (GPT audit S04).
          if (simProfile.on) simProfile.count('mountFitReused');
          this.settleRoute(boarded.line ?? next, true, resupply, tick);
        } else {
          // Checked over ticks on the tick's fit allowance (GPT audit S04), not thousands of rays and boxes in this one.
          // A refresh keeps to the route it has meanwhile and takes the new one once it fits; with none to keep to (just
          // in, or none found last time) it holds where it is till the check ends (an unchecked route is never driven),
          // then takes the route, or, not fitting, one round the narrow place, or gets out (routeTooNarrow).
          const entry = this.path.length < 2;
          const other = next === on && found && found.length > 1 ? found : null;
          this.mountedFit = { check: new FitCheck(view.physics, m, fitPath, FIT_AHEAD, view.mounts), mount: m.index, next, other, goal: { ...goal }, resupply: resupply ? { ...resupply } : null, at: { ...m.pos }, gone: view.nav.goneVersion, until: tick + TICK_RATE * FIT_CHECK_SECONDS, entry };
        }
      }
      if (this.mountedFit) this.carryOnMountedFit(view, m, tick);
      // Look ahead along the route.
      if (this.path.length > 1) this.pathIndex = nextPoint(this.path, this.pathIndex, m, (to) => this.openTo(view, m, to), (to) => roomTo(view.physics, m, to));
      // A route or road running our way (not for boats): drive along it, a point ahead on the line.
      const guided = view.guides?.length && !m.floats && tick >= this.offRoad ? followGuide(view.guides, m.pos, m.yaw, goal, m.speed ?? 0) : null;
      const off = guided?.aim ?? this.roundOnWater(view, m, this.path[this.pathIndex] ?? goal, tick);
      const along = off || !this.path[this.pathIndex] ? null : aimAlong(this.path, this.pathIndex, m, (to) => roomTo(view.physics, m, to));
      const aimPt = off ?? along?.to ?? goal;
      // Holding for the first route's check (mountedFit.entry): still, and not counted as stuck or as getting nowhere.
      const holding = !!this.mountedFit?.entry;
      if (holding) {
        this.drive.slow = 0;
        this.drive.anchor = null;
        this.drive.last = { ...m.pos };
        this.driveLeft = { left: Infinity, tick };
      }
      const backOuts = this.drive.unstick;
      let ctl = holding ? { forward: 0, right: 0 } : steer(this.drive, tick, m, aimPt, left, along?.keep);
      // Stopped by an EMP: it waits for the power, not stuck and not getting nowhere (steer's watch starts again after).
      const waiting = !!m.stopped;
      // Its speed hint: off the throttle above it.
      if (guided?.speed && (m.speed ?? 0) > guided.speed) ctl = { ...ctl, forward: Math.min(ctl.forward, 0) };
      // A gun ahead on board: its own (or the empty cannon seat's, driverFires), or a crewmate's in a forward arc.
      const crewGun = m.seats.some((x, i) => i !== seat.seat && x.weapon && x.arc !== undefined && !x.free && x.by !== view.self.slot);
      const engaging = !!target && (seat.weapon ? worth : crewGun) && horizontalDistance(m.pos, target.pos) < (m.sealed ? 60 : 45);
      if (engaging && m.sealed) {
        // A tank fights at a stand-off: it closes to TANK_STANDOFF, then holds there turning its hull (and so its
        // gun) onto the target, on the spot if it can pivot. (Holding still isn't stuck: the drive watch restarts.)
        const d = horizontalDistance(m.pos, target!.pos);
        if (d > TANK_STANDOFF) ctl = steer(this.drive, tick, m, target!.pos, 30);
        else {
          const err = angleDelta(m.yaw, Math.atan2(target!.pos.x - m.pos.x, target!.pos.z - m.pos.z));
          ctl = { forward: d < TANK_TOO_CLOSE ? -0.4 : Math.abs(err) > 0.5 && !m.pivots ? 0.3 : 0, right: clamp(err * 2.5, -1, 1) };
          this.drive.slow = 0;
          this.drive.anchor = null;
          this.drive.last = { ...m.pos };
          this.driveLeft = { left: Infinity, tick };
        }
        fireAt = seat.weapon && worth && inArc(m, seat, target!.pos) ? target : undefined;
      } else if (seat.weapon && target && horizontalDistance(m.pos, target.pos) < 45) {
        // An armed pilot (forward guns) turns onto targets in front.
        ctl = steer(this.drive, tick, m, target.pos, 30);
        fireAt = worth && inArc(m, seat, target.pos) ? target : undefined;
      }
      forward = ctl.forward;
      right = ctl.right;
      if (this.drive.unstick > backOuts && m.routeHalfWidth && !m.afloat) {
        this.markBump(view, m);
        // (A road's line knows nothing of what stands on it: one of Iron Maw's goes into a hall, beside its door.)
        if (guided) this.offRoad = tick + TICK_RATE * OFF_ROAD_SECONDS;
      }
      if (!fireAt) {
        const a = Math.atan2(aimPt.x - m.pos.x, aimPt.z - m.pos.z);
        this.turnToward(a, 0);
      }
      // Getting nowhere while moving (circling a spot it can't drive out of, a shore a boat can't climb): the route
      // left must shrink by DRIVE_MIN_PROGRESS m every DRIVE_PROGRESS_SECONDS, or it gives up like a stuck one. (The
      // stuck check only catches a vehicle standing or grinding in place; riders now stay aboard, so a circling
      // driver would take them round and round.)
      // (What is left from the vehicle along its route, from the next point on: not the whole stored route from its first
      // point, which doesn't shrink while it drives on a route it keeps, every refresh not fitting, so a tank closing on
      // its goal read as getting nowhere.)
      const ahead = Math.min(Math.max(this.pathIndex, 1), this.path.length - 1);
      const routeLeft = this.path.length > 1 ? horizontalDistance(m.pos, this.path[ahead]!) + pathLength(this.path.slice(ahead)) : left;
      if (waiting) {
        this.drive = freshDrive();
        this.driveLeft = { left: Infinity, tick };
      } else if (tick - this.driveLeft.tick >= TICK_RATE * DRIVE_PROGRESS_SECONDS) {
        if (!fireAt && !engaging && routeLeft > this.driveLeft.left - DRIVE_MIN_PROGRESS) this.drive.stuck = true;
        this.driveLeft = { left: routeLeft, tick };
      } else if (this.driveLeft.left === Infinity) this.driveLeft = { left: routeLeft, tick };
      // Get out: arrived (and not fighting from it), about to blow (or on fire), stuck for good (a back-out didn't free
      // it), or a fight with no gun (not from a sealed one: inside is the safest place there is).
      if (((left < (this.driveEnd ? SHORT_NEAR : GOAL_NEAR) || (this.driveEnd && horizontalDistance(m.pos, bound) < GOAL_NEAR)) && !engaging && !resupply) || aboutToBlow(m) || this.drive.stuck || (target && !seat.weapon && !m.sealed && horizontalDistance(m.pos, target.pos) < 22)) leave = true;
      if (waiting) leave = aboutToBlow(m);
      // (Not over water, or off the walkable ground: out there it would only have to swim back. On it drives till it is.)
      if (this.routeTooNarrow && !engaging && !waiting) {
        leave = true;
        this.avoidMounts.set(m.index, tick + TICK_RATE * NO_FIT_SECONDS);
      }
      // Getting out at speed (not when it burns or is about to blow): brake first, out once under BAIL_SPEED. Jumping
      // out flat out left the vehicle to coast on into whatever was ahead (a door it then blocked).
      if (leave && !aboutToBlow(m) && (m.speed ?? 0) > BAIL_SPEED) {
        forward = m.reversing ? 1 : -1;
        slowing = true;
      } else if (leave && !aboutToBlow(m) && this.overWater(view, m, tick)) slowing = true;
      // Don't climb straight back into the one that got stuck.
      if (this.drive.stuck) this.giveUpOn(m.index, tick);
      if (m.sealed) {
        if (tick === this.mountedSince) {
          this.tankLog.drives++;
          this.tankUnstick = 0;
          this.tankResupply = false;
        }
        if (this.drive.unstick > this.tankUnstick) this.tankLog.backOuts += this.drive.unstick - this.tankUnstick;
        this.tankUnstick = this.drive.unstick;
        if (resupply && !this.tankResupply) this.tankLog.resupply++;
        this.tankResupply = !!resupply;
        if (leave && !slowing && this.drive.stuck && tick - this.mountedSince > TICK_RATE && !this.useLatch) {
          this.tankLog.stuck++;
          this.tankLog.stuckAt.push([Math.round(m.pos.x), Math.round(m.pos.y), Math.round(m.pos.z)]);
        }
        else if (leave && aboutToBlow(m) && tick - this.mountedSince > TICK_RATE && !this.useLatch) this.tankLog.bails++;
      }
    } else if (m && m.kind === 'vehicle') {
      // Riding along: stay while a teammate drives; get out when they do, when it is about to blow (or on fire),
      // when a bot at the wheel has got it stuck, or when it has sat parked a while with nothing to shoot.
      if (fireAt) this.lastTargetTick = tick;
      const driver = m.seats.find((s) => s.role === 'driver')?.by;
      const ally = driver !== undefined && driver !== view.self.slot ? view.allies?.find((a) => a.slot === driver) : undefined;
      const driven = !!ally;
      if (driven) this.noDriverSince = -Infinity;
      else if (this.noDriverSince === -Infinity) this.noDriverSince = tick;
      if ((m.speed ?? 0) > 0.5 || fireAt) this.rideIdleSince = -Infinity;
      else if (this.rideIdleSince === -Infinity) this.rideIdleSince = tick;
      // (rideIdleSince is -Infinity while it moves: only a vehicle that has actually stood still 8 s is parked. Testing
      // the gap alone read every moving vehicle as parked for good, and riders got out as soon as the driver set off.)
      const parked = this.rideIdleSince !== -Infinity && tick - this.rideIdleSince > TICK_RATE * RIDE_PARKED_SECONDS && tick - this.lastTargetTick > TICK_RATE * 4;
      // (A human at the wheel may stop on purpose; a bot driver never parks with riders.)
      const stuck = !m.stopped && driven && !ally.human && noHeadway(this.riderHeadway, m.pos, tick, RIDER_STUCK_TICKS, RIDER_MIN_PROGRESS);
      if (stuck) this.giveUpOn(m.index, tick);
      // Stopped by an EMP: it waits for the power with whoever is aboard, unless the thing is about to blow.
      if (m.stopped) {
        this.riderHeadway = { pos: null, tick: 0 };
        this.rideIdleSince = this.noDriverSince = -Infinity;
        if (aboutToBlow(m)) leave = true;
      } else if ((!driven && tick - this.noDriverSince >= this.bailDelay) || aboutToBlow(m) || parked || stuck) leave = true;
      // Still going fast with nobody braking it for us: wait till it slows (an empty one brakes on its own: idleBrake).
      if (leave && !aboutToBlow(m) && ((m.speed ?? 0) > BAIL_SPEED || this.overWater(view, m, tick))) slowing = true;
      // (Out over its own gun: a Gunship's door gunner looked ahead along the craft, past the end of its gun's arc.)
      if (!fireAt) this.turnToward(m.yaw + (seat.facing ?? 0), 0);
    } else if (m) {
      // Gunner: stay while there is something to shoot.
      if (fireAt) this.lastTargetTick = tick;
      const idle = tick - Math.max(this.lastTargetTick, this.mountedSince) > TICK_RATE * 7;
      const flanked = target && !inSeatArc(target.pos) && horizontalDistance(m.pos, target.pos) < 12;
      if (idle || m.health < 0.3 || flanked) leave = true;
      if (!fireAt) this.turnToward(m.yaw + (seat.facing ?? 0), 0);
    }
    // Got in with an EMP in hand: a normal gun out, for from here it would stop what it rides in.
    const swap = !seat.weapon && ctx.weapon?.projectile?.emp ? this.chooseWeapon(view, target) : 0;
    if (fireAt) {
      const sol = this.aim.solve(gunCtx, { slot: fireAt.slot, pos: this.aimPos(gunCtx.weapon, fireAt), stance: this.aimStance(gunCtx.weapon, fireAt) });
      this.turnToward(sol.yaw, sol.pitch);
      const cool = !seat.overheated && seat.heat < 0.85 && !(seat.weapon && m?.offFor);
      if (cool && !swap && this.aim.trigger(gunCtx, sol, this.yaw, this.pitch, this.reacted(view, fireAt))) buttons |= BUTTON_FIRE;
    }
    if (m?.offFor) {
      this.deadSince = Math.min(this.deadSince, tick);
      if (quitsDeadGun(m, seat, target, tick - this.deadSince, this.reactionTicks())) leave = true;
    } else this.deadSince = Infinity;
    if (leave && !slowing && tick - this.mountedSince > TICK_RATE && !this.useLatch) buttons |= BUTTON_USE;
    this.useLatch = (buttons & BUTTON_USE) !== 0;
    if (leave) this.nextMountTick = tick + TICK_RATE * 10;
    // In a standing place (a flatbed, a roof gun): duck while rounds are coming in, up again to shoot (the tick it
    // fires, and RIDE_DUCK_UP after, so a gunner on a target keeps firing) and once it has been quiet for RIDE_DUCK.
    if (buttons & BUTTON_FIRE) this.rideFiredTick = tick;
    const incoming = tick - Math.max(this.underFireTick, this.hurtTick) < RIDE_DUCK;
    if (seat.ducks && incoming && tick - this.rideFiredTick > RIDE_DUCK_UP && !(buttons & BUTTON_USE)) buttons |= BUTTON_CROUCH;
    return { seq, forward, right, yaw: this.yaw, pitch: this.pitch, buttons, ...(swap ? { weapon: swap } : {}) };
  }

  private nextMountTick = 0;
  /** What it sits in has been without power (an EMP) since then. */
  private deadSince = Infinity;
  /** At the wheel on water: the back-outs answered so far, and the point steered for to get round what was in the way. */
  private waterRound: { tries: number; to: Vec3 | null; until: number } = { tries: 0, to: null, until: 0 };

  /** Is the way open from where `m` is straight to `to`: over ground it can cross; on water, with nothing standing in it? */
  private openTo(view: BotWorldView, m: MountView, to: Vec3): boolean {
    return m.afloat ? openWay(view.physics, m, to) : view.nav.walkable(m.pos, to);
  }

  /**
   * On water there is no road round a dock on the way: straight for the goal, back out, and straight into it again, then
   * out into the water. So after a back-out the open way nearest the one it was going comes first, for WATER_ROUND m
   * (`to`: its route's next point, or the goal; rays at the hull's middle and sides), then on as before. Null: nothing in
   * the way so far, or that point is reached.
   */
  private roundOnWater(view: BotWorldView, m: MountView, to: Vec3, tick: number): Vec3 | null {
    const w = this.waterRound;
    if (!m.afloat) return null;
    if (this.drive.unstick > w.tries && tick >= this.drive.reverseUntil) {
      w.tries = this.drive.unstick;
      w.to = null;
      const ahead = Math.atan2(to.x - m.pos.x, to.z - m.pos.z);
      for (let off = 30; off <= 150 && !w.to; off += 15)
        for (const yaw of [ahead + (off * Math.PI) / 180, ahead - (off * Math.PI) / 180]) {
          const at = { x: m.pos.x + Math.sin(yaw) * WATER_ROUND, y: m.pos.y, z: m.pos.z + Math.cos(yaw) * WATER_ROUND };
          if (!openWay(view.physics, m, at)) continue;
          w.to = at;
          w.until = tick + TICK_RATE * WATER_ROUND_SECONDS;
          break;
        }
    }
    if (w.to && (tick > w.until || horizontalDistance(m.pos, w.to) < 4)) w.to = null;
    return w.to;
  }

  /**
   * A drive looked at and turned down (no route from the vehicle, or a long detour): the same vehicle for about the
   * same goal isn't searched for again until `until`. (Before, a far goal up on a roof or an upper floor, fix 6, had
   * its vehicle route searched every half second for nothing: the worst ticks.)
   */
  private driveMiss: { index: number; goal: Vec3; until: number } | null = null;
  /** When it began waiting to get out until it is over walkable ground (overWater), or -1. */
  private outWaitSince = -1;

  /**
   * Wanting out of `m` on or over water (a hovercraft on the harbour, a flyer over the sea): it
   * stays aboard (a while: EXIT_GROUND_WAIT), as out there it only swims and gets stuck at the quay. Before, bots
   * jumped out of a sinking dropship over Midnight Keel's moat and were stuck in it by the wall.
   */
  private overWater(view: BotWorldView, m: MountView, tick: number): boolean {
    if (!m.overWater) return false;
    if (this.outWaitSince < 0 || tick - this.outWaitSince > TICK_RATE * (EXIT_GROUND_WAIT + 2)) this.outWaitSince = tick;
    return tick - this.outWaitSince < TICK_RATE * EXIT_GROUND_WAIT;
  }

  /** At the wheel: the current route goes somewhere the vehicle doesn't fit (vehicleRouteFits), so the bot gets out. */
  private routeTooNarrow = false;

  // ------------------------------------------------------------------ weapons and items

  private heldCache: { view: SteerView | null; w: InventoryView | undefined } = { view: null, w: undefined };

  private heldWeapon(view: SteerView): InventoryView | undefined {
    if (this.heldCache.view !== view) this.heldCache = { view, w: view.inventory.find((w) => weaponCode(w.def) === view.held) };
    return this.heldCache.w;
  }

  /**
   * Best owned weapon with ammo for the current distance: data-driven via each
   * weapon's desirability and range band, nudged by personality (range
   * preference, explosives fans, favourite weapons) and avoiding splash
   * damage up close. An empty gun in a close fight: draw another rather than
   * reload in the open.
   */
  /**
   * A plant under way (plantUntil): the shield in hand, then Reload pressed (a press every few ticks: the match plants
   * on a press). Once it has left the inventory it stands in front: the bot takes the spot it planted from as its cover,
   * judged from the physics as any spot is (bots/cover.ts assessSpot: behind the Riot Shield's tall middle, hidden
   * standing, stepping out to shoot; behind a wing, low cover), else low.
   */
  private plantStep(view: BotWorldView, tick: number): { weapon: number; buttons: number } | null {
    if (tick >= this.plantUntil) return null;
    const shield = view.inventory.find((w) => w.def.deploy);
    if (!shield) {
      this.plantUntil = -1;
      if (this.plantThreat) {
        const pos = { ...view.self.pos };
        const spot = assessSpot(view.physics, pos, this.plantThreat, view.self.size ?? 1);
        this.cover = { pos, low: spot?.low ?? true, peek: spot?.peek ?? 0, threat: this.plantThreat, stand: spot ? !spot.low : false };
      }
      if (this.cover) {
        this.peekPhase = 'hide';
        this.peeks = 0;
        this.phaseUntil = tick + Math.round(TICK_RATE * (0.4 + this.rng() * 0.6));
      }
      this.plantThreat = null;
      return null;
    }
    const code = weaponCode(shield.def);
    return { weapon: code, buttons: view.held === code && tick % 4 === 0 ? BUTTON_RELOAD : 0 };
  }

  /** The last weapon choice and what it was made from (chooseWeapon: weighed again only when one of these changes). */
  private gunPick = { tick: -Infinity, held: -1, mag: -1, guns: -1, target: -2, vehicle: false, emp: false, best: 0 };
  /** Weapon choices weighed in full, and ones answered from the last (measuring). */
  gunWeighs = 0;
  gunKept = 0;

  /**
   * The gun to hold, asked every tick. Weighing every gun it owns is the costliest thing a bot did each tick (a tenth
   * of its thinking, as much as all its decisions), and the answer only moves with the distance, so it is weighed again
   * every GUN_WEIGH_TICKS, and at once when what it holds, its magazine (a shot, a reload), its
   * guns, its target or a vehicle to fight changes.
   */
  private chooseWeapon(view: BotWorldView, target: CombatantView | undefined): number {
    const g = this.gunPick;
    const tick = view.tick;
    const mag = this.heldWeapon(view)?.mag ?? -1;
    const slot = target ? target.slot : -1;
    const vehicle = target ? this.targetMount?.kind === 'vehicle' : this.armourAbout(tick);
    if (BOT_SWITCHES.gunCache && g.held === view.held && g.mag === mag && g.guns === view.inventory.length && g.target === slot && g.vehicle === vehicle && g.emp === !!this.emp.plan && tick - g.tick < GUN_WEIGH_TICKS) {
      this.gunKept++;
      return g.best;
    }
    g.tick = tick;
    g.held = view.held;
    g.mag = mag;
    g.guns = view.inventory.length;
    g.target = slot;
    g.vehicle = vehicle;
    g.emp = !!this.emp.plan;
    this.gunWeighs++;
    return (g.best = this.weighWeapons(view, target, vehicle));
  }

  private weighWeapons(view: BotWorldView, target: CombatantView | undefined, vehicle: boolean): number {
    const dist = target ? distance(view.self.pos, target.pos) : this.lastKnown ? Math.min(30, distance(view.self.pos, this.lastKnown.pos)) : 15;
    const others = view.inventory.filter((w) => w.def.magazine === 0 || w.mag > 0).length;
    // (`vehicle`: fighting someone in a vehicle, or nobody in sight with an enemy tank about: a launcher in hand.)
    let best = view.held;
    let bestScore = -Infinity;
    for (const w of view.inventory) {
      // A blast of force that would put them over an edge or into a hazard: worth drawing.
      const shove = !!w.def.cone && !!target && dist <= w.def.cone.range * SHOVE_REACH && (w.mag > 0 || w.def.magazine === 0) && this.shoveKills(view, this.aimContext(view).eye, target, w.def);
      // (The EMP kills nobody: in hand only while there is something to fire it at.)
      if (w.def.projectile?.emp) {
        if (this.emp.plan) return weaponCode(w.def);
        if (view.inventory.length > 1) continue;
      }
      const score = weaponScore(w, { dist, target, held: weaponCode(w.def) === view.held, loadedElsewhere: others - (w.def.magazine === 0 || w.mag > 0 ? 1 : 0) > 0, profile: this.profile, vehicle, shove });
      if (score > bestScore) {
        bestScore = score;
        best = weaponCode(w.def);
      }
    }
    return best;
  }

  /**
   * The most worthwhile available pickup, if any is worth the detour. Value
   * depends on need (health/armor missing, weapon not owned, ammo low) and the
   * bot's item greed, discounted by distance.
   */
  private pickupGoal(view: BotWorldView, only?: 'health' | 'weapon', within = Infinity, weapons?: (def: WeaponDefinition) => boolean, reach = Infinity): Vec3 | null {
    for (let tries = 0; tries < 3; tries++) {
      const pick = this.bestPickup(view, only, within, weapons, reach);
      // One no route gets within reach of (on a crate, on a ledge): left alone for a good while, and the next best.
      if (!pick || this.collectable(view, pick.pos)) return pick?.pos ?? null;
      this.losePickup(view, pick.pos);
    }
    return null;
  }

  /**
   * Whether a route gets the bot within reach of picking up what's at `pos` (on a crate it can't climb: beside it, close
   * enough), and back: not one in a trap seen from the main area (a perch a jump pad throws you onto with no way down,
   * Skyward's and Sky Islands'; a pit), where the bot would stand for the rest of its life.
   */
  private collectable(view: BotWorldView, pos: Vec3): boolean {
    const si = view.nav.standIn(view.self.pos, pos);
    // (Off the navmesh: no telling from here; the route's own checks see to it.)
    if (si?.exact && !view.nav.inMain(pos) && view.nav.inMain(view.self.pos)) return false;
    if (!si) return true;
    // A spear or disc (Match.retrieve): only for who carries one with a throw to spare, and from the ground nearest it, a
    // body's width off the wall it is stuck in.
    const lying = view.pickups.find((p) => p.reach !== undefined && p.pos.x === pos.x && p.pos.y === pos.y && p.pos.z === pos.z);
    if (lying) {
      const e = lying.item.effect;
      if (e.kind === 'weapon' && !view.inventory.some((w) => w.def.id === e.weapon && w.mag < w.def.magazine)) return false;
      const feet = si.exact ? view.nav.nearestPoly(pos)?.point : si.pos;
      if (feet && Math.hypot(Math.min(horizontalDistance(feet, pos), PLAYER.radius), feet.y - pos.y) > lying.reach!) return false;
    }
    return si.exact || (horizontalDistance(si.pos, pos) < STEP_OFF && Math.abs(si.pos.y - pos.y) < 1.4);
  }

  /**
   * The best pickup worth its trip: within `within` m (height counted double), and past `reach` m only one it really
   * needs (pickupUrgent; fix 4). One CLAIMS_PER_PICKUP teammates already go for is left to them (unless it really needs
   * it and is within CLAIMED_CLOSE), and each teammate going for one makes it worth less (CLAIMED_WORTH).
   */
  private bestPickup(view: BotWorldView, only?: 'health' | 'weapon', within = Infinity, weapons?: (def: WeaponDefinition) => boolean, reach = Infinity): { pos: Vec3; score: number } | null {
    const me = view.self;
    let best: { pos: Vec3; score: number } | null = null;
    const claims = BOT_SWITCHES.pickupClaims ? (view.plan?.claims ?? null) : null;
    const owned = new Map(view.inventory.map((w) => [w.def.id, w]));
    const bestOwned = bestLoadedDesirability(view.inventory);
    let armour: boolean | undefined;
    for (const p of view.pickups) {
      // Arena bots time the respawns: head for an item that will be back by the time they get there.
      const timed = this.arena && p.respawnIn !== undefined && p.respawnIn < horizontalDistance(me.pos, p.pos) / 5 + 1;
      if (!p.available && !timed) continue;
      if (this.lostPickups.length && this.pickupLost(p.pos)) continue;
      const e = p.item.effect;
      if (only && e.kind !== only) continue;
      if (weapons && (e.kind !== 'weapon' || !weapons(getWeapon(e.weapon)))) continue;
      const raw = pickupNeed(e, me, view.inventory, owned, view.throwables ?? 0, view.throwable ?? null);
      if (raw <= 0) continue;
      let need = raw;
      // A new gun is worth what it adds: a rifle to a bot holding a pistol, far more than a second SMG.
      if (e.kind === 'weapon' && !owned.has(e.weapon)) need *= clamp(1 + (getWeapon(e.weapon).botDesirability - bestOwned) * 2.5, 0.4, 2);
      // An enemy tank about and nothing that hurts it: a launcher (or rounds for an empty one) is worth far more.
      if ((armour ??= this.armourAbout(view.tick) && !this.canHurtVehicles(view)) && this.fightsArmour(e, view.inventory)) need *= ARMOUR_PICKUP_BOOST;
      const greed = 0.3 + (this.profile.itemGreed / 100) * 1.2;
      const d = horizontalDistance(me.pos, p.pos) + Math.abs(me.pos.y - p.pos.y) * 2;
      if (d > within) continue;
      const urgent = pickupUrgent(e, raw, me, bestOwned);
      if (d > reach && !urgent) continue;
      // Teammates already on their way to it (its own claim aside): left to them, or worth less.
      const taken = claims ? claims.others(p.id, me.slot, view.tick) : 0;
      if (taken >= CLAIMS_PER_PICKUP && !(urgent && d <= CLAIMED_CLOSE)) {
        claims!.skipped++;
        continue;
      }
      const score = ((p.item.botValue * need * greed) / (1 + d / 20)) * (taken ? CLAIMED_WORTH ** taken : 1);
      if (score > 0.12 && (!best || score > best.score)) best = { pos: p.pos, score };
    }
    return best ? { pos: { ...best.pos }, score: best.score } : null;
  }

  /** Pickup effect `e` gives something that hurts vehicles: a launcher, or ammo for an empty one carried. */
  private fightsArmour(e: ItemEffect, inventory: readonly InventoryView[]): boolean {
    if (e.kind === 'weapon') return antiVehicle(getWeapon(e.weapon));
    if (e.kind !== 'ammo') return false;
    for (const w of inventory) if (antiVehicle(w.def) && w.def.magazine > 0 && w.mag + w.reserve <= 0 && (e.ammo === undefined || e.ammo === w.def.ammo)) return true;
    return false;
  }

  /** How far (m, bestPickup's measure) a roaming bot goes for a pickup it merely wants (fix 4): less in a squad; any distance in Arena style (it times the items). */
  private pickupReach(view: BotWorldView): number {
    if (this.arena || !BOT_SWITCHES.pickupClaims) return Infinity;
    if (this.lifeTick < 0) this.lifeTick = view.tick;
    if (view.tick - Math.max(this.lastTargetTick, this.lifeTick) > PICKUP_REACH_QUIET * TICK_RATE) return Infinity;
    const cl = view.plan?.cluster;
    if (!cl) return PICKUP_REACH;
    return cl.leader === view.self.slot ? PICKUP_REACH_LEADER : PICKUP_REACH_SQUAD;
  }

  /**
   * Its side's claim on the pickup it goes for (fix 4; pickupClaims.ts): `going`, renewed (made when it set out for a
   * new one, the old one dropped); otherwise dropped. Bots without a side (no plan, free-for-all) claim nothing.
   */
  private keepClaim(view: BotWorldView, going: boolean): void {
    const claims = view.plan?.claims;
    const c = this.claimed;
    if (!claims) {
      this.claimed = null;
      return;
    }
    const at = going ? this.pickupAt : null;
    if (c && c.at !== at) {
      claims.release(c.id, view.self.slot);
      this.claimed = null;
    }
    if (!at) return;
    if (!this.claimed) {
      let id: string | null = null;
      for (const p of view.pickups) {
        if (horizontalDistance(p.pos, at) < 0.5 && Math.abs(p.pos.y - at.y) < 1.5) {
          id = p.id;
          break;
        }
      }
      if (!id) return;
      this.claimed = { id, at };
    }
    claims.claim(this.claimed.id, view.self.slot, view.tick);
  }

  /** `goal` is a pickup this bot can't get to (stuck on the way, or no way there): leave it alone for a good while. */
  private losePickup(view: BotWorldView, goal: Vec3, seconds = PICKUP_GIVE_UP_SECONDS): void {
    if (!view.pickups.some((p) => horizontalDistance(p.pos, goal) < 0.5)) return;
    if (this.lostPickups.length >= 8) this.lostPickups.shift();
    this.lostPickups.push({ pos: { ...goal }, until: view.tick + TICK_RATE * seconds });
  }

  /**
   * The route's next leg is a ladder (within LADDER_LOOK m of its near end, not on it yet) with LADDER_BUSY or more
   * teammates already at that end or on its rungs. Bodies don't block each other, so nobody waits for long; but a
   * line of bots going up one ladder for one item is a herd, and the item is worth less with them all ahead.
   */
  ladderBusy(view: BotWorldView): boolean {
    if (view.self.climbing || !view.allies?.length) return false;
    const me = view.self.pos;
    const i = this.pathIndex;
    const a = this.path[i];
    const b = this.path[i + 1];
    if (!a || !b || horizontalDistance(me, a) > LADDER_LOOK || Math.abs(me.y - a.y) > 1.5) return false;
    const rise = Math.abs(b.y - a.y);
    if (rise < 1.5 || rise < horizontalDistance(a, b) * 1.5) return false;
    let n = 0;
    for (const o of view.allies) {
      if (o.slot === view.self.slot || !o.alive) continue;
      const atEnd = horizontalDistance(o.pos, a) < 2.5 && Math.abs(o.pos.y - a.y) < 1.5 && horizontalDistance(o.pos, a) < horizontalDistance(me, a);
      const onIt = !!o.climbing && horizontalDistance(o.pos, a) < 2.5 && o.pos.y >= Math.min(a.y, b.y) - 0.5 && o.pos.y <= Math.max(a.y, b.y) + 0.5;
      if ((atEnd || onIt) && ++n >= LADDER_BUSY) return true;
    }
    return false;
  }

  /** Within pickup reach of an item still lying at `pos`: the match already offered it and it wasn't taken. */
  private refused(view: BotWorldView, pos: Vec3): boolean {
    const me = view.self.pos;
    if (horizontalDistance(me, pos) > PICKUP_RADIUS || Math.abs(me.y - pos.y) > 1.5) return false;
    return view.pickups.some((p) => p.available && horizontalDistance(p.pos, pos) < 0.5);
  }

  /** A pickup at `pos` this bot gave up on (stuck going for it) and still leaves alone. */
  private pickupLost(pos: Vec3): boolean {
    const list = this.lostPickups;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i]!.until <= this.lastThinkTick) list.splice(i, 1);
      else if (horizontalDistance(list[i]!.pos, pos) < 1.5) return true;
    }
    return false;
  }

  /**
   * Where to advance next: in team modes the enemy's side of the map (by one
   * of several routes, so teammates spread out); otherwise the places it
   * hasn't checked lately.
   */
  /**
   * How much this bot values reachable high ground in its own goal picks (fix 6, 0..1): lone wolves, snipers and
   * campers between posts most, tactical bots and natural marksmen and campers next, everyone else a little;
   * berserkers and reckless bots not at all. A tactically sharper bot values it more.
   */
  highTaste(role: string | undefined, job: ArmsJob | null = null): number {
    const p = this.profile;
    if (hasTag(p, 'BERSERKER') || hasTag(p, 'RECKLESS')) return 0;
    const base = role === 'lone_wolf' || role === 'sniper' || role === 'camper' || job?.job === 'recon' ? 1 : hasTag(p, 'TACTICAL') || hasTag(p, 'SNIPER') || hasTag(p, 'CAMPER') ? 0.8 : job?.job === 'support' ? 0.4 : 0.25;
    return base * (0.6 + p.tacticalAwareness / 250);
  }

  private pickAdvanceGoal(view: BotWorldView): void {
    // Only somewhere a route gets to from here (a region's spot on a roof, an enemy spawn up a one-way drop: another
    // pick), and a lane waypoint only if a route gets to it too. (Before, such goals were searched for, failed and
    // were dropped a think later, or stood at.)
    const me = view.self.pos;
    for (let tries = 0; tries < 3; tries++) {
      this.pickAdvanceGoalNow(view);
      if (!this.roamGoal || view.nav.reachable(me, this.roamGoal)) break;
    }
    if (this.via && !view.nav.reachable(me, this.via)) this.via = null;
  }

  private pickAdvanceGoalNow(view: BotWorldView): void {
    const me = view.self;
    const pts = view.spawnPoints;
    const places = view.nav.mainPlaces();
    this.via = null;
    this.roamRoute = null;
    const plan = view.plan;
    if (plan?.regions && !view.orderGoal) {
      // The side's knowledge: regions nobody has been to lately, toward the enemy, not crowded with teammates;
      // each bot its own taste (explorers range far, lone wolves keep away from the rest) and its own route.
      const role = this.roleIn(plan);
      const lone = role === 'lone_wolf';
      const explore = this.profile.exploration / 100;
      // Its job (weaponRole.ts): recon after high ground, assault pushing (close quarters by the flanks), support less.
      const job = this.jobIn(plan);
      // (High ground over the fight, by taste: lone wolves, snipers and campers between posts, recon, tactical bots;
      // less with enemies close by.)
      const high = this.highTaste(role, job);
      const recent = (t: { tick: number } | null) => !!t && view.tick - t.tick < TICK_RATE * 5;
      const o = { from: me.pos, tick: view.tick, rng: this.routeRng, ideal: 25 + explore * 50 + (lone ? 20 : 0), novelty: hasTag(this.profile, 'EXPLORER') ? 2 : 0.7 + explore, crowd: lone ? 2.5 : hasTag(this.profile, 'GRUNT') ? 0.2 : 0.8, towards: plan.towards, push: lone ? 1 : 1.7 - explore * 0.6, contact: lone ? 0.3 : 1 - explore * 0.4, memory: this.memory, high, near: recent(this.lastKnown) || recent(this.heard) };
      // Team modes: often (more often the more aggressive) straight for the enemy's side, as before, by its own route;
      // otherwise somewhere the side hasn't been. Fights keep happening; the map gets used.
      const push = !lone && !!plan.towards?.length && this.routeRng() < (0.3 + this.profile.aggression / 250) * (job ? JOB_PUSH[job.job] : 1);
      // Now and then (by taste; not with enemies close by) straight for the best free high ground over the fight.
      const perchNow = !push && high >= PERCH_TASTE && !o.near && this.routeRng() < PERCH_CHANCE * high;
      let pick = push ? { pos: { ...plan.towards![Math.floor(this.routeRng() * plan.towards!.length)]! }, region: -1 } : ((perchNow ? plan.regions.pickPerch(o) : null) ?? plan.regions.pick(o));
      const av = this.avoid;
      if (pick && av && view.tick < av.until && horizontalDistance(pick.pos, av.pos) < 6) pick = plan.regions.pick(o);
      if (pick) {
        this.roamGoal = pick.pos;
        // High ground: the side's other bots leave this perch to it for a while, and it holds it a spell on arrival.
        if (pick.region >= 0 && high >= PERCH_TASTE && plan.regions.heightOf(pick.region) >= HIGH_GROUND) {
          plan.regions.perch(pick.region, view.tick + TICK_RATE * 40);
          const hold = (PERCH_HOLD[0] + this.routeRng() * (PERCH_HOLD[1] - PERCH_HOLD[0])) * (1.2 - this.profile.aggression / 200);
          this.perch = { pos: pick.pos, arrived: -1, hold: Math.round(TICK_RATE * hold) };
          return;
        }
        // Straight for the enemy's side: by the cheapest corridor of the side's trip there now (teammates on it, and
        // deaths and sightings near it, priced in: loose bots spread over the ways by themselves).
        // (Close quarters, an SMG or a shotgun: the cheapest way but the main one, a flank, where the trip has one.)
        const route = push ? cheapestRoute(plan.trips, pick.pos, this.routeRng, !!job?.close) : null;
        if (route) {
          this.roamRoute = { c: route, goal: { ...pick.pos } };
          return;
        }
        const r = this.routeRng();
        // Lone wolves flank wide; close-quarters assault takes the left or the right (a wide flank, as lone wolves', cut
        // St. Jasper's kills a minute at 64 bots: docs/bots/2026-12-11-roles.md); the rest the left, the right or straight.
        const lane = lone ? (r < 0.5 ? -1.6 : 1.6) : job?.close ? (r < 0.5 ? -1 : 1) : r < 0.35 ? -1 : r < 0.7 ? 1 : 0;
        if (lane !== 0) this.via = laneWaypoint(places, me.pos, pick.pos, lane);
        return;
      }
    }
    if (this.rng() * 100 < this.profile.exploration * 0.6 || pts.length === 0) {
      this.roamGoal = pickExploreGoal(places, pts, me.pos, this.memory, view.tick, this.rng, this.profile.exploration) ?? { ...(pts[0] ?? me.pos) };
    } else {
      this.roamGoal = { ...pts[Math.floor(this.rng() * pts.length)]! };
    }
    // Spread over the routes: a lane per bot.
    const lane = (this.slot % 3) - 1;
    if (lane !== 0 && this.roamGoal) this.via = laneWaypoint(places, me.pos, this.roamGoal, lane);
  }

  // ------------------------------------------------------------------ perception

  private perceive(view: BotWorldView): void {
    this.lastPerceiveTick = view.tick;
    if (!simProfile.on) return this.perceiveNow(view);
    const t0 = performance.now();
    this.perceiveNow(view);
    simProfile.add('botPerceive', performance.now() - t0);
    simProfile.count('botPerceive');
  }

  private perceiveNow(view: BotWorldView): void {
    const me = view.self;
    const tick = view.tick;
    const myEye = this.eyeAt;
    myEye.x = me.pos.x;
    myEye.y = me.pos.y + STANCES[me.stance ?? 0].eye * eyeScaleOf(me.size ?? 1, !!me.mounted);
    myEye.z = me.pos.z;
    // Leaning, its eye is out round the corner (sim/moves.ts eyePoint), as the match has it.
    if (me.lean) Object.assign(myEye, eyePoint(me.pos, me.yaw ?? 0, me.stance ?? 0, me.lean, me.size ?? 1));
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    this.memory.mark(me.pos, tick);
    // Who could be seen (in range, in view or close enough to hear, not hidden in a bush), nearest first. A sniper on
    // its spot with the scope up: further, within the scope's view.
    const live = this.live;
    live.length = 0;
    const held = this.post?.kind === 'sniper' ? this.heldDef(view) : undefined;
    const sight = held && this.sniping(view, held) ? Math.max(SIGHT_RANGE, Math.min(SCOPE_SIGHT, botBand(held)[1])) : SIGHT_RANGE;
    const spotter = !!held && !!view.plan?.callouts && this.jobIn(view.plan)?.job === 'recon' && this.posted(me.pos);
    let armedVsTanks: boolean | undefined;
    // Not whoever shares its vehicle (in a free-for-all a crewmate is nobody's ally): a tank's driver turned to face
    // its own gunner and stood there.
    const aboard = view.seat ? view.mounts?.find((x) => x.index === view.seat!.mount)?.seats : undefined;
    for (const o of view.others) {
      if (!o.alive) {
        // (Someone respawning is someone new to notice.)
        if (this.noticing) this.notice.forget(o.slot);
        // (And no contact to hold through a moment out of sight.)
        if (this.visibleSince.delete(o.slot)) {
          this.reactAt.delete(o.slot);
          this.refireAt.delete(o.slot);
          this.confirmed.delete(o.slot);
        }
        continue;
      }
      if (aboard?.some((s) => s.by === o.slot)) continue;
      const ox = o.pos.x - me.pos.x;
      const oy = o.pos.y - me.pos.y;
      const oz = o.pos.z - me.pos.z;
      const d2 = ox * ox + oy * oy + oz * oz;
      if (d2 >= sight * sight) continue;
      const d = Math.sqrt(d2);
      const range = sight * STANCE_SIGHT[o.stance ?? 0];
      if (d > range && !this.visibleSince.has(o.slot)) continue;
      const dx = ox / (d || 1);
      const dz = oz / (d || 1);
      const ahead = dx * fx + dz * fz;
      const inFov = ahead >= FOV_COS * Math.sqrt(dx * dx + dz * dz);
      if (!inFov && d > HEARING_RANGE) continue;
      if (d > SIGHT_RANGE && ahead < SCOPE_COS * Math.sqrt(dx * dx + dz * dz)) continue;
      // Someone hiding in a bush is only spotted close by (a little further once already being tracked).
      if (o.concealed && d > (this.visibleSince.has(o.slot) ? CONCEAL_TRACK : CONCEAL_SPOT)) continue;
      const c = this.pool[live.length] ?? (this.pool[live.length] = { o, dx: 0, dz: 0, d: 0, score: 0, checked: false });
      c.o = o;
      c.dx = dx;
      c.dz = dz;
      c.d = d;
      // Stick with the current target unless another is much closer. Someone shut in a tank only when there's no one
      // else, unless it has something that hurts vehicles (bullets can't reach them).
      c.score = d * (o.slot === this.targetSlot ? 0.7 : 1) * (o.sheltered && !(armedVsTanks ??= this.armedVsTanks(view)) ? SHELTERED_TARGET_SCALE : 1) * (o.shielded ? SHIELDED_TARGET_SCALE : 1) * (o.frozen ? FROZEN_TARGET_SCALE : 1);
      c.checked = false;
      live.push(c);
    }
    if (live.length > 1) live.sort(byScore);
    // Sight lines, nearest first: the first one clear is the target. A crowd costs a ray each, so
    // after the target only a few more (enemies already tracked keep their reaction time),
    // and without one at most SIGHT_SEARCH.
    let best: Candidate | null = null;
    let rays = 0;
    const theirEye = this.eyeTo;
    for (const c of live) {
      if (view.crowded && rays >= (best ? SIGHT_TRACK : SIGHT_SEARCH)) break;
      const o = c.o;
      theirEye.x = o.pos.x;
      theirEye.y = o.pos.y + STANCES[o.stance ?? 0].eye * eyeScaleOf(o.size ?? 1, !!o.mounted);
      theirEye.z = o.pos.z;
      // Someone leaning round a corner shows their head there: seen there (fair both ways).
      if (o.lean) Object.assign(theirEye, eyePoint(o.pos, o.yaw ?? 0, o.stance ?? 0, o.lean, o.size ?? 1));
      rays++;
      c.checked = true;
      let clear: boolean;
      if (o.object) {
        // Check the sight line to just in front of it, not to a point inside its own body.
        theirEye.x -= c.dx * 0.8;
        theirEye.z -= c.dz * 0.8;
        clear = view.physics.lineOfSight(myEye, theirEye, me.hull);
      } else {
        clear = view.sight ? view.sight.lineOfSight(tick, me.slot, myEye, o.slot, theirEye, me.hull, o.hull) : view.physics.lineOfSight(myEye, theirEye, me.hull, o.hull);
        // Their eye hidden, someone it is tracking: a second line, to the chest (a head behind a beam or a branch
        // isn't a person gone). Only then: a contact still has to start with the eye's line, and it costs a ray.
        if (!clear && BOT_SWITCHES.holdTarget && !o.mounted && this.visibleSince.has(o.slot)) {
          theirEye.x = o.pos.x;
          theirEye.y = o.pos.y + (theirEye.y - o.pos.y) * CHEST_SHARE;
          theirEye.z = o.pos.z;
          rays++;
          this.chestRays++;
          clear = view.physics.lineOfSight(myEye, theirEye, me.hull);
          if (clear) this.chestSeen++;
        }
      }
      // Behind smoke: hidden (it doesn't stop rounds, so a bot already firing keeps its aim only while it sees).
      if (clear && view.smoke && smokeBlocks(myEye, theirEye, view.smoke)) clear = false;
      if (!clear) continue;
      // Behind bulletproof glass: seen, but not worth a bullet.
      if (view.physics.armorGlass && !view.physics.botShotLine(myEye, theirEye, me.hull, o.hull)) continue;
      if (!this.visibleSince.has(o.slot)) {
        // Not noticed yet: its meter fills (notice.ts); the sighting counts only once it is full.
        if (this.noticing) {
          const n = this.noticeNow(view, c, myEye, theirEye);
          rays += n.rays;
          if (!n.noticed) continue;
        }
        this.visibleSince.set(o.slot, tick);
        this.reactAt.set(o.slot, tick + this.reactAfter(o, c.dx * fx + c.dz * fz < FOV_COS, tick));
      }
      // Back in sight after a look or more without them (held meanwhile): a beat before it fires again (RESIGHT).
      // (Its fire only: it has taken them in already, so its state and its look stay on them.)
      const last = this.confirmed.get(o.slot);
      if (last !== undefined && tick - last > this.difficulty.perceptionIntervalTicks + 1) this.refireAt.set(o.slot, tick + Math.ceil(this.reactionTicks() * RESIGHT));
      this.confirmed.set(o.slot, tick);
      if (this.noticing) this.notice.full(o.slot, tick);
      this.enemies.note(o.slot, o.pos, tick, 'seen');
      // Recon on its spot spots for the team: everyone it sees is called out, not only whom it aims at (the board
      // keeps one call per enemy every 2 s).
      if (spotter && best) view.plan!.callouts!.post(this.slot, o.slot, o.pos, tick);
      if (!best) best = c;
    }
    // Lost from sight: checked and blocked, or gone from view. Tracked enemies not checked this
    // time (further off than the ones that were) stay tracked while seen in the last half second.
    for (const c of live) if (!c.checked) this.unchecked.set(c.o.slot, tick);
    // Nor going for an objective: it carries on as soon as nobody is in sight (BotOrderGoal.push), rather than keep
    // its gun on a corner for half a second each time (with the running, 151 flags taken over 42 Bunker Cross matches
    // against 195 before).
    const hold = BOT_SWITCHES.holdTarget && !view.seat && !me.mounted && !this.onPush;
    for (const [slot] of this.visibleSince) {
      const at = this.confirmed.get(slot) ?? -Infinity;
      if (at === tick || (this.unchecked.get(slot) === tick && tick - at <= TRACK_UNCHECKED_TICKS)) continue;
      // Out of sight for a moment (a post between them, a step behind a corner and back): still its contact, with the
      // reaction it had, for its hold time (Holding a target). Not from a seat: a mounted gun's own rules.
      if (hold && tick - at <= this.holdTicks) {
        this.heldLooks++;
        continue;
      }
      this.visibleSince.delete(slot);
      this.reactAt.delete(slot);
      this.refireAt.delete(slot);
      this.confirmed.delete(slot);
    }

    if (this.noticing && view.steps) this.hearSteps(view, view.steps);
    if (this.noticing && !best) this.considerCheck(view);
    if (this.noticing && view.noises) this.noteFiring(view, view.noises);
    if (best) {
      this.targetSlot = best.o.slot;
      this.unseen = null;
      const t = best.o;
      this.lastKnown = { pos: { ...t.pos }, tick };
      this.lastKnownSlot = t.slot;
      this.noteLost(view, t);
      // A callout: teammates hear where it is (memory.ts CalloutBoard; once every 2 s per enemy at most).
      view.plan?.callouts?.post(this.slot, t.slot, t.pos, tick);
    } else if (!this.holdTarget(view)) {
      this.targetSlot = null;
      this.unseen = null;
    }
    this.recall(view);
    // Hearing: gunfire and explosions from enemies we can't see.
    if (view.noises?.length && !best) {
      const hostile = slotsOf(view.others);
      let loud: { pos: Vec3; tick: number; d: number; floor?: number } | null = null;
      // Through a wall or glass a sound carries less far (notice.ts THROUGH_GLASS): one heard only past THROUGH_GLASS.wall of its range
      // (the nearest such, when nothing nearer is heard plainly) is checked with a ray from its ear, once a look.
      const walls = BOT_SWITCHES.glass;
      let far: NoiseView | null = null;
      let farD = Infinity;
      for (const n of view.noises) {
        if (n.by >= 0 && !hostile.has(n.by)) continue;
        const d = horizontalDistance(n.pos, me.pos) + Math.abs(n.pos.y - me.pos.y) * 2;
        if (d > n.range || d < 3) continue;
        if (this.unreachable && view.tick < this.unreachable.until && horizontalDistance(n.pos, this.unreachable.pos) < 8) continue;
        if (walls && d > n.range * THROUGH_GLASS.wall) {
          if (d < farD) {
            far = n;
            farD = d;
          }
          continue;
        }
        if (!loud || d < loud.d) loud = { pos: n.pos, tick: n.tick, d, floor: n.floor };
      }
      if (!loud && far && this.hearsThrough(view, far.pos, farD, far.range, far.shot ? 0 : 1, far.hull)) loud = { pos: far.pos, tick: far.tick, d: farD, floor: far.floor };
      // A fight plenty of the side are already in (four or more within 12 m of it) is theirs, unless it's close. (At every
      // match size since 2026-12-11's fix 3; before, only in big matches, and a shot pulled in everyone in earshot.)
      if (loud && loud.d > 18) {
        let there = 0;
        const near = view.alliesGrid ? view.alliesGrid.near(loud.pos.x, loud.pos.z, 12, this.nearScratch) : view.allies;
        if (near) {
          for (const a of near) {
            if (a.slot !== me.slot && a.alive && horizontalDistance(a.pos, loud.pos) < 12 && ++there >= 4) break;
          }
        }
        if (there >= 4) loud = null;
      }
      const due = this.heardNews;
      if (loud && (!this.heard || loud.tick > this.heard.tick + TICK_RATE) && (!due || loud.tick > due.tick + TICK_RATE)) {
        // Roughly where it came from (hearing isn't exact).
        const err = Math.min(4, loud.d * 0.08);
        const p = view.nav.closestPoint({ x: loud.pos.x + (this.rng() * 2 - 1) * err, y: (loud.floor ?? loud.pos.y) + 0.5, z: loud.pos.z + (this.rng() * 2 - 1) * err }, { x: 3, y: 3, z: 3 });
        if (p) {
          // Close by, at once (as a shot at it is); further off, after its own news delay (fix 3).
          const wait = loud.d < NEWS_NOW_RANGE ? 0 : this.newsTicks(tick, this.alertSlowness(tick, loud.d));
          this.heardNews = { pos: p, tick: loud.tick, at: tick + wait };
          if (!wait) this.takeNews(tick);
        }
      }
    }
  }

  /**
   * Holding a target (core-feel review 2026-12-11, B2: bots lost and found the same target about twice a second, and
   * changed state with every flicker): nobody in sight at this look, and its target is still a contact (out of sight
   * for less than its hold time, alive, on foot): it stays the target, as last seen and where they were then
   * (`unseen`: a copy, its place frozen at the last sighting). Nothing here or after reads where they are now, so the
   * aim, the cover and the spacing can't follow someone through a wall. Returns whether it holds.
   */
  private holdTarget(view: BotWorldView): boolean {
    const slot = this.targetSlot;
    if (slot === null || !this.visibleSince.has(slot)) return false;
    if (this.unseen?.slot === slot) return true;
    const lk = this.lastKnown;
    if (!lk || this.lastKnownSlot !== slot) return false;
    const o = view.others.find((x) => x.slot === slot);
    if (!o || !o.alive || o.mounted || o.object) return false;
    this.unseen = { ...o, pos: { ...lk.pos } };
    return true;
  }

  /**
   * On stairs or a steep slope now (owner, 2026-11-29: "some bots navigate stairs by walking backwards on the 2nd half
   * going down"): its own height changing while on the ground, or the next corner well above or below. A switchback's
   * open well and the flight above are the "more open side" a glance picks, so without this the look (and the body
   * with it) turned back up the stairs while it walked down.
   */
  private onStairs(view: BotWorldView, corner: Vec3): boolean {
    const me = view.self;
    const tick = view.tick;
    // (Asked twice in a tick, the corner checks and the look: the same answer.)
    if (tick === this.stairTick) return tick < this.stairUntil;
    const dt = tick - this.stairTick;
    let stepping = false;
    if (dt > 0 && dt <= MAX_THINK_GAP) {
      const dx = me.pos.x - this.stairX;
      const dz = me.pos.z - this.stairZ;
      const h = Math.hypot(dx, dz);
      const rise = Math.abs(me.pos.y - this.stairY);
      // Walking up or down a flight: on the ground, its height changing as steeply as a stair's (not a hillside's).
      if (me.grounded !== false && !me.climbing && rise > STAIR_DY_TICK * dt && h > 0.005 * dt && rise > STAIR_SLOPE * h) {
        stepping = true;
        this.stairUntil = tick + STAIR_HOLD_TICKS;
        this.stairDown = me.pos.y < this.stairY;
      }
      this.stairWay = h > 0.01 * dt ? Math.atan2(dx, dz) : NaN;
    } else this.stairWay = NaN;
    this.stairY = me.pos.y;
    this.stairX = me.pos.x;
    this.stairZ = me.pos.z;
    this.stairTick = tick;
    // (Or about to: the next corner close by and a stair's slope above or below, the foot or head of a flight.)
    const dy = Math.abs(corner.y - me.pos.y);
    const hc = horizontalDistance(me.pos, corner);
    if (dy > 0.5 && hc < STAIR_AHEAD && dy > STAIR_SLOPE * Math.max(0.5, hc)) {
      // (Up one flight and straight down the next: the way it last went is no guide, only a step it takes now is.)
      if (!stepping) this.stairDown = corner.y < me.pos.y;
      this.stairUntil = Math.max(this.stairUntil, tick + 1);
    }
    return tick < this.stairUntil;
  }

  private lookAlongPath(view: BotWorldView): void {
    const corner = this.path[this.pathIndex];
    if (!corner) return;
    const me = view.self;
    const a = lookAngles({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z }, { x: corner.x, y: corner.y + PLAYER.eyeHeight, z: corner.z });
    // On a ladder's rungs, or at its end about to take it (the leg to this corner is too steep to walk): the look keeps
    // straight to the way it goes, no glances or pre-aims. A ladder takes a body from the ground only when it walks in
    // facing it (movement.ts LADDER_FACING, 2026-12-11), and on the rungs a look away climbs back down: a bot glancing
    // about at the foot of Iron Maw's pit ladder got on and off it three times.
    if ((me.climbing || this.onSteepLeg()) && horizontalDistance(me.pos, corner) > 0.3) {
      this.turnToward(a.yaw, clamp(a.pitch * 0.3, -0.4, 0.4));
      return;
    }
    // Behind a ladder's rungs or beside them, on its way to their front (followPathNow): it turns to them as it goes, so that they take it there.
    const up = horizontalDistance(me.pos, corner) < RUNGS_NEAR ? this.ladderUpFrom(view, this.pathIndex) : null;
    if (up && !beforeRungs(up, me.pos)) {
      this.turnToward(up.yaw + Math.PI, 0);
      return;
    }
    // On stairs the look keeps to the way it goes (STAIR_LOOK_RAD): glances and pre-aims stay small.
    const stairs = this.onStairs(view, corner);
    // On the way, an angle where it remembers an enemy close by (seen, a shot from it, a callout: memory.ts) is checked
    // (pre-aimed) while it is within 75 degrees of the way it goes: a player watches where trouble was. Not a carrier.
    // A partly noticed enemy (notice.ts): a glance there ("huh?"), up or down as it is, while it is within 100 degrees of
    // the way it goes. Not a carrier, not on stairs.
    const gl = view.orderGoal?.run || stairs ? null : this.glimpsed(view);
    if (gl) {
      const to = lookAngles({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z }, gl);
      if (Math.abs(angleDelta(a.yaw, to.yaw)) < GLIMPSE_LOOK_RAD) {
        this.turnToward(to.yaw, to.pitch);
        return;
      }
    }
    const m = view.orderGoal?.run ? null : this.remembered(view, 30);
    if (m && m.source !== 'heard') {
      const to = lookAngles({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z }, { x: m.pos.x, y: m.pos.y + 1.2, z: m.pos.z });
      if (Math.abs(angleDelta(stairs && !Number.isNaN(this.stairWay) ? this.stairWay : a.yaw, to.yaw)) < (stairs ? STAIR_LOOK_RAD : 1.3)) {
        this.turnToward(to.yaw, to.pitch);
        return;
      }
    }
    // Near a corner, the look goes on round it, into the opening it leads to.
    let yaw = a.yaw;
    const next = this.path[this.pathIndex + 1];
    const d = horizontalDistance(me.pos, corner);
    if (next && d < LOOK_ROUND && Math.abs(next.y - corner.y) < 1.5) {
      const ny = Math.atan2(next.x - me.pos.x, next.z - me.pos.z);
      yaw += angleDelta(yaw, ny) * (1 - d / LOOK_ROUND) * 0.8;
    }
    // Glances about now and then (careful bots more often): at a noise, where an enemy was, an opening beside the way.
    const careful = this.careful();
    const g = this.glanceAt(view, yaw, careful ? 1.2 : 0.6, careful ? 1 : 0.45, true);
    // (Kept to the way its own steps go, which on a stair can be well off the line to the corner: a landing's corner.)
    const way = Number.isNaN(this.stairWay) ? a.yaw : this.stairWay;
    const gy = stairs ? way + clamp(angleDelta(way, g.yaw), -STAIR_LOOK_RAD, STAIR_LOOK_RAD) : g.yaw;
    this.turnToward(gy, a.pitch * 0.3 + g.pitch);
  }

  /**
   * Glance and dwell (docs/BOTS.md, "Moving like people"): the look stays on `base` (the way it goes or watches), and
   * now and then (every few seconds, sooner by `rate`) goes to something real for a moment: a noise it heard, where an
   * enemy was, the more open of the ways beside it (a doorway, a side street), or, with nothing there, a small shift
   * of the eyes. Dwells there (0.4-1.2 s), comes back. Returns where to look this tick (yaw and a pitch offset). Two
   * sight rays at a new glance, nothing else per tick.
   */
  private glanceAt(view: BotWorldView, base: number, wide: number, rate: number, targets: boolean): { yaw: number; pitch: number } {
    const tick = view.tick;
    const out = this.glanceOut;
    if (tick >= this.glanceNext) {
      const r = this.moveRng;
      this.glanceAbs = false;
      this.glanceYaw = (r() * 2 - 1) * Math.min(0.35, wide);
      this.glancePitch = (r() * 2 - 1) * 0.04;
      let dwell = 0.3 + r() * 0.4;
      if (targets) {
        const me = view.self.pos;
        const keep = this.memoryTicks;
        const m = this.remembered(view, 40);
        const heard = this.heard && tick - this.heard.tick < keep ? this.heard.pos : null;
        const at = heard ?? (m ? m.pos : null);
        if (at && horizontalDistance(me, at) > 2) {
          this.glanceYaw = Math.atan2(at.x - me.x, at.z - me.z);
          this.glanceAbs = true;
          dwell = 0.6 + r() * 0.6;
        } else if (r() < 0.7) {
          // The more open side (a doorway, a crossing): the longer of two sight lines aside.
          const eye = { x: me.x, y: me.y + PLAYER.eyeHeight, z: me.z };
          const off = 0.9 + r() * 0.7;
          let best = 0;
          let bestD = 6;
          for (const side of SIDES) {
            const a = base + side * off;
            const d0 = view.physics.raycastWorld(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 25) ?? 25;
            if (d0 > bestD) {
              bestD = d0;
              best = side;
            }
          }
          if (best) {
            this.glanceYaw = best * Math.min(off, wide + 0.6);
            dwell = 0.4 + r() * 0.8;
          }
        }
      }
      this.glanceUntil = tick + Math.round(TICK_RATE * dwell);
      this.glanceNext = this.glanceUntil + Math.round(TICK_RATE * (1.5 + r() * 3) / Math.max(0.2, rate));
    }
    if (tick < this.glanceUntil) {
      out.yaw = this.glanceAbs ? this.glanceYaw : base + this.glanceYaw;
      out.pitch = this.glancePitch;
    } else {
      // Between glances the eyes still move a little (a small shift every half second or so): nobody stares like a
      // statue (the scorecard's "frozen").
      if (tick >= this.microNext) {
        this.microYaw = (this.moveRng() * 2 - 1) * MICRO_RAD;
        this.microNext = tick + Math.round(TICK_RATE * (0.45 + this.moveRng() * 0.6));
      }
      out.yaw = base + this.microYaw;
      out.pitch = 0;
    }
    return out;
  }

  private readonly glanceOut = { yaw: 0, pitch: 0 };

  private lookAt(view: BotWorldView, p: Vec3, up: number): void {
    const a = lookAngles(ownEye(view.self), { x: p.x, y: p.y + up, z: p.z });
    this.turnToward(a.yaw, a.pitch);
  }

  /**
   * Within reach of the button a press plan is for: players press from up to 2.2 m, eye to face. (Only at the one spot
   * in front of it, a few bots at one button kept each other off it: Primeval Park's fence power, 38 s.)
   */
  private pressReach(me: CombatantView, plan: { stand: Vec3; face: Vec3 }): boolean {
    if (Math.abs(me.pos.y - plan.stand.y) >= 1) return false;
    return horizontalDistance(me.pos, plan.stand) < 0.8 || distance({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight, z: me.pos.z }, plan.face) < 1.9;
  }

  /**
   * Turn the view toward `yaw`/`pitch` (bots/turn.ts: a spring-damper with this tier's peak speed and acceleration).
   * Asked more than once in a tick, the last ask wins: each starts from where the tick began.
   */
  private turnToward(yaw: number, pitch: number): void {
    this.turner.step(this.nowTick, this.yaw, this.pitch, yaw, pitch);
    this.yaw = this.turner.yaw;
    this.pitch = this.turner.pitch;
  }

  /** A teammate within 2.6 m ahead along `moveYaw` (grid query in big matches). */
  private squadmateAhead(view: BotWorldView, moveYaw: number, within = 2.6): boolean {
    if (!view.allies?.length) return false;
    const me = view.self.pos;
    const fx = Math.sin(moveYaw);
    const fz = Math.cos(moveYaw);
    const near = view.alliesGrid ? view.alliesGrid.near(me.x, me.z, within, this.nearScratch) : view.allies;
    for (const a of near) {
      if (a.slot === view.self.slot || Math.abs(a.pos.y - me.y) > 1.5) continue;
      const dx = a.pos.x - me.x;
      const dz = a.pos.z - me.z;
      const d = hypot(dx, dz);
      if (d < within && d > 1e-3 && (dx * fx + dz * fz) / d > 0.7) return true;
    }
    return false;
  }

  /**
   * Teammates don't stack up: steer away from allies close by, and step aside when
   * standing on top of one (squads walking one navmesh path would otherwise move as a clump).
   * Going somewhere out of a fight (`travelling`), the push only steers aside, never back, and at most as strongly as
   * the way itself: two bots meeting in a narrow way pushed each other back and forth (Shingle Point's MG nest by hill
   * 1), and bodies don't block each other anyway. (In a fight it stays as it was: spread out, bots die less.) At a
   * ladder's foot and on it, none: everyone goes through that one place, one after another (three or four bots pushed
   * each other off Shingle Point's seawall ladders for seconds on end).
   */
  private separate(view: BotWorldView, moveYaw: number | null, travelling = false): number | null {
    if (view.ice?.length && moveYaw !== null) moveYaw = this.roundIce(view, moveYaw);
    if (!view.allies?.length) return moveYaw;
    // (Not waiting for or riding a lift: those keep their spacing round the shaft.)
    if (view.self.climbing || (!this.holdStill && this.atLadder(view.self.pos))) return moveYaw;
    const me = view.self.pos;
    let px = 0;
    let pz = 0;
    // Crowds (BOT_AI_PLAN.md Phase C item 3): travelling, a teammate close ahead coming the other way (facing us) is
    // passed on the right, both of them keeping right, as people do in a doorway, a tunnel or on stairs.
    let keepRight = 0;
    const fx = moveYaw === null ? 0 : Math.sin(moveYaw);
    const fz = moveYaw === null ? 0 : Math.cos(moveYaw);
    const reach = travelling && moveYaw !== null ? ONCOMING : 2.2;
    const near = view.alliesGrid ? view.alliesGrid.near(me.x, me.z, reach, this.nearScratch) : view.allies;
    for (const a of near) {
      if (a.slot === view.self.slot) continue;
      const dx = me.x - a.pos.x;
      const dz = me.z - a.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > reach * reach || Math.abs(a.pos.y - me.y) > 1.5) continue;
      if (reach > 2.2 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        // Ahead of us (along our way) and facing us (its look against our way).
        const ahead = -(dx * fx + dz * fz) / d;
        const facing = -(Math.sin(a.yaw) * fx + Math.cos(a.yaw) * fz);
        if (ahead > 0.6 && facing > 0.5) keepRight = Math.max(keepRight, (1 - d / ONCOMING) * 0.9 + 0.2);
      }
      if (d2 > 2.2 * 2.2) continue;
      const d = Math.sqrt(d2);
      // Exactly on top of each other: split by slot so the two go opposite ways.
      const ux = d < 1e-3 ? (view.self.slot < a.slot ? 1 : -1) : dx / d;
      const uz = d < 1e-3 ? 0 : dz / d;
      px += ux * (2.2 - d);
      pz += uz * (2.2 - d);
    }
    if (keepRight) {
      // (Our right, as stepMovement reads `right`: x cos, z -sin of the yaw.)
      px += fz * keepRight;
      pz -= fx * keepRight;
      if (simProfile.on) simProfile.count('botKeepRight');
    }
    if (!px && !pz) return moveYaw;
    if (moveYaw === null) return hypot(px, pz) > 1.4 ? Math.atan2(px, pz) : null;
    const wx = Math.sin(moveYaw);
    const wz = Math.cos(moveYaw);
    if (travelling) {
      const back = px * wx + pz * wz;
      if (back < 0) {
        px -= back * wx;
        pz -= back * wz;
      }
      const push = hypot(px, pz);
      if (push > SEPARATE_MAX) {
        px *= SEPARATE_MAX / push;
        pz *= SEPARATE_MAX / push;
      }
    }
    return Math.atan2(wx + px, wz + pz);
  }

  /**
   * Round a block of ice ahead (a freeze blast's: solid for a few seconds, not in the navmesh): the way bends off to
   * the side the block is less on, enough to pass it with a body's width to spare. A block across a doorway still
   * blocks it; the stuck checks deal with that as with anything else in the way.
   */
  private roundIce(view: BotWorldView, moveYaw: number): number {
    const me = view.self.pos;
    const fx = Math.sin(moveYaw);
    const fz = Math.cos(moveYaw);
    let yaw = moveYaw;
    for (const b of view.ice!) {
      if (b.slot === view.self.slot || Math.abs(b.pos.y - me.y) > 1.5) continue;
      const dx = b.pos.x - me.x;
      const dz = b.pos.z - me.z;
      const ahead = dx * fx + dz * fz;
      const clear = b.half.x + PLAYER.radius * (view.self.size ?? 1) + 0.35;
      if (ahead <= 0 || ahead > clear + 2.5) continue;
      // How far the block's middle is off our line (+ to our right): pass on the side with more room.
      const side = dx * fz - dz * fx;
      if (Math.abs(side) >= clear) continue;
      const pass = side >= 0 ? -1 : 1;
      yaw = Math.atan2(dx + fz * pass * clear, dz - fx * pass * clear);
    }
    return yaw;
  }

  /**
   * A body taller than the navmesh's standing on its ground: whether there's no room to stand a step ahead along
   * `moveYaw` (or here) but room to crouch; then it ducks for a moment. Looked at every few ticks (a shape query), only
   * on a route under a low roof (lowRoute).
   */
  private mustDuck(view: BotWorldView, moveYaw: number): boolean {
    const me = view.self;
    const k = me.size ?? 1;
    if (k <= TALL_SIZE || me.grounded === false) return false;
    const tick = view.tick;
    if (tick < this.duckUntil) return true;
    if ((tick + this.slot) % DECIDE_TICKS !== 0) return false;
    const r = PLAYER.radius * k;
    // (A step up ahead counts: the head rises with the feet.)
    for (const ahead of [0, 0.5, 1]) {
      for (const up of [0, PLAYER.maxStepHeight - 0.02]) {
        const at = { x: me.pos.x + Math.sin(moveYaw) * ahead, y: me.pos.y + up, z: me.pos.z + Math.cos(moveYaw) * ahead };
        if (!view.physics.headroom(at, STANCES[0].height * k, r) && view.physics.headroom(at, STANCES[1].height * k, r)) {
          this.duckUntil = tick + Math.round(TICK_RATE * 0.6);
          return true;
        }
      }
    }
    return false;
  }

  /** Heading for a ladder's foot (within a few metres) or up or down one: the path's leg there is too steep to walk. */
  private atLadder(me: Vec3): boolean {
    const i = this.pathIndex;
    const c = this.path[i];
    if (!c) return false;
    const steep = (a: Vec3 | undefined, b: Vec3 | undefined) => !!a && !!b && Math.abs(b.y - a.y) > 1.5 && Math.abs(b.y - a.y) > horizontalDistance(a, b) * 1.5;
    return (steep(c, this.path[i + 1]) && horizontalDistance(me, c) < 4) || steep(i > 0 ? this.path[i - 1] : undefined, c);
  }

  /**
   * Going up a ladder and no higher for a third of a second, the edge of the floor above over its head: it got on too
   * close to the wall (or came through the ladder from behind), and the rungs hold a body at the distance it got on. Then
   * half a metre down, and a push off the rungs (jump held: it goes up as well as out, so not with the head at the
   * ceiling) until there is room to pass the edge.
   */
  private underSlab(view: BotWorldView): 'down' | 'push' | 'hold' | null {
    const me = view.self;
    const c = this.path[this.pathIndex];
    const tall = PLAYER.height * (me.size ?? 1);
    if (this.slabAt !== null) {
      const t = view.tick - this.slabAt;
      const k = PLAYER.radius * (me.size ?? 1);
      if (me.climbing && t < SLAB_DOWN) return 'down';
      // (Let go of, the push still carries it SLAB_DRIFT further out.)
      const out = { x: me.pos.x - Math.sin(this.slabYaw) * SLAB_DRIFT, y: this.rungY + 0.4, z: me.pos.z - Math.cos(this.slabYaw) * SLAB_DRIFT };
      if (t === SLAB_DOWN || (t > SLAB_DOWN && t < SLAB_DOWN + SLAB_PUSH && this.slabPush === view.tick - 1 && !view.physics.headroom(out, tall, k))) {
        this.slabPush = view.tick;
        return 'push';
      }
      if (t < SLAB_DOWN + SLAB_HOLD && me.grounded === false && me.pos.y > this.rungY - 2 && me.pos.y < this.slabTop) return 'hold';
      this.slabAt = null;
      this.rungY = me.pos.y;
      this.rungTick = view.tick;
      return null;
    }
    if (!me.climbing || !c || c.y < me.pos.y + 1 || me.pos.y > this.rungY + 0.02 || me.pos.y < this.rungY - 0.5) {
      this.rungY = me.pos.y;
      this.rungTick = view.tick;
      return null;
    }
    if (view.tick - this.rungTick < 20 || view.tick % 4) return null;
    // (Its own body against something over it: held up by a teammate on the rungs above, a push would only throw it off.)
    if (horizontalDistance(me.pos, c) > 3 || view.physics.headroom({ ...me.pos, y: me.pos.y + 0.15 }, tall, PLAYER.radius * (me.size ?? 1))) return null;
    this.slabAt = view.tick;
    this.slabYaw = Math.atan2(c.x - me.pos.x, c.z - me.pos.z);
    this.slabTop = c.y;
    return 'down';
  }

  /** The ladder whose foot is corner `i` of the route, the next leg going up its rungs. */
  private ladderUpFrom(view: BotWorldView, i: number): Ladder | null {
    const c = this.path[i];
    const n = this.path[i + 1];
    if (!view.ladders?.length || !c || !n || n.y - c.y < 1 || n.y - c.y < horizontalDistance(c, n)) return null;
    for (const l of view.ladders) if (Math.abs(l.pos.y - c.y) < 0.8 && Math.abs(l.pos.y + l.height - n.y) < 0.8 && horizontalDistance(l.pos, c) < 2 && horizontalDistance(l.pos, n) < 2) return l;
    return null;
  }

  /** On the level leg between a ladder's ledge and the floor behind its rail (NavWorld.ledges), at the rail. */
  private overRail(view: BotWorldView): boolean {
    const c = this.path[this.pathIndex];
    const me = view.self.pos;
    if (!c || Math.abs(c.y - me.y) > 1 || horizontalDistance(me, c) > 3) return false;
    const p = this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null;
    return view.nav.ledgeAt(c) !== null || (!!p && view.nav.ledgeAt(p) !== null);
  }

  /**
   * The ladder whose head it stands at to go down by, held up by something hop-high between it and the rungs (the glass
   * balustrade before ten of Express Lobby's twelve, the rims of Norman Shores' pillboxes), or null. (It ran against that
   * for a second each time, until it counted as stuck, and the hop then as often took it back onto the deck as onto the
   * rungs, or past them: a fall of 8 m, 36 health on a map where falls hurt.)
   */
  private railAtHead(view: BotWorldView, yaw: number): Ladder | null {
    const top = this.path[this.pathIndex - 1];
    const foot = this.path[this.pathIndex];
    const me = view.self.pos;
    if (!view.ladders?.length || !top || !foot || !this.onSteepLeg() || foot.y > top.y || Math.abs(me.y - top.y) > 0.6 || horizontalDistance(me, top) > 2) return null;
    const l = view.ladders.find((k) => Math.abs(k.pos.y - foot.y) < 0.8 && Math.abs(k.pos.y + k.height - top.y) < 0.8 && horizontalDistance(k.pos, foot) < 2 && horizontalDistance(k.pos, top) < 2);
    const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const free = (up: number) => view.physics.raycastHit({ x: me.x, y: me.y + up, z: me.z }, dir, RAIL_AHEAD) === null;
    return l && !free(0.5) && free(1.3) ? l : null;
  }

  /** The leg to the corner it heads for is too steep to walk (a ladder, up or down). */
  private onSteepLeg(): boolean {
    const i = this.pathIndex;
    const a = i > 0 ? this.path[i - 1] : undefined;
    const b = this.path[i];
    return !!a && !!b && Math.abs(b.y - a.y) > 1.5 && Math.abs(b.y - a.y) > horizontalDistance(a, b) * 1.5;
  }

  /** The route's current leg is a ladder (too steep to walk): the corner it heads for and the one before it, or the next leg's from just short of its foot. */
  private onLadderLeg(): boolean {
    const i = this.pathIndex;
    const c = this.path[i];
    if (!c) return false;
    const steep = (a: Vec3 | undefined, b: Vec3 | undefined) => !!a && !!b && Math.abs(b.y - a.y) > 1.5 && Math.abs(b.y - a.y) > horizontalDistance(a, b) * 1.5;
    return steep(i > 0 ? this.path[i - 1] : undefined, c) || steep(c, this.path[i + 1]);
  }

  /** On its way up a bank out of deep water too steep for the navmesh (nav/bedExits.ts): the route's leg from under water to dry ground. */
  private onBankLeg(view: BotWorldView): boolean {
    const a = this.pathIndex > 0 ? this.path[this.pathIndex - 1] : undefined;
    const b = this.path[this.pathIndex];
    return !!view.deepAt && !!a && !!b && b.y - a.y > 1 && b.y - a.y > horizontalDistance(a, b) * 0.5 && view.deepAt(a) && !view.deepAt(b);
  }

  // ------------------------------------------------------------------ navigation

  /** Follow a navmesh path to `goal`; returns the world yaw to move along, or null when there is nowhere to go. */
  /**
   * Jump pads (docs/BOTS.md, "Jump pads"): off the ground just after standing on one, the pad threw it (padFlight: act()
   * lets its input go and its route's corners wait). Down again, on along its route from the corner ahead it came down
   * by; none (short, long, or knocked off its way): it plans again, rather than walk on toward a corner across a gap
   * (on Void Yard most walk-offs came 2 s after a flight steered back onto the platform, the route past the island).
   */
  private watchPadFlight(view: BotWorldView): void {
    const me = view.self;
    const tick = view.tick;
    const down = me.grounded !== false || !!me.climbing || !!me.riding;
    const f = this.padFlight;
    const air = this.lastAir;
    this.lastAir = down || f ? null : { pos: { ...me.pos }, falling: !!air && (me.pos.y < air.pos.y || (me.pos.y === air.pos.y && air.falling)) };
    if (f) {
      // (Under a canopy too: a bot's opens by itself on a long drop, and steered for its goal it glided past the
      // landing, off Sky Islands' tower pad into the void.)
      if (!down && tick - f.tick <= TICK_RATE * PAD_FLIGHT_MAX_S) return;
      this.padFlight = null;
      let j = -1;
      for (let i = this.pathIndex; i < this.path.length; i++) {
        const c = this.path[i]!;
        if (horizontalDistance(c, me.pos) < PAD_ROUTE_REACH && Math.abs(c.y - me.pos.y) < 1.6) j = i;
      }
      if (j >= 0) this.pathIndex = j;
      else if (this.path.length) {
        this.path = [];
        this.goal = null;
        this.lastPathTick = -Infinity;
        this.padReplans++;
      }
    } else if (!down) {
      const g = this.lastGround;
      // Come down on a pad out of the air (a hop, a drop): it throws in the same step, so the bot is never seen standing
      // on it, only falling and then rising, from the pad.
      const thrown = !!air?.falling && me.pos.y > air.pos.y && !me.chute && (!this.link || this.link.jumped >= 0) && view.pads!.some((p) => horizontalDistance(p.pos, air.pos) < PAD_TAKEOFF_REACH && Math.abs(p.pos.y - air.pos.y) < 1);
      if (thrown) {
        // (A parkour jump that came down on it is over, and missed: running on against the throw took it into the gap.)
        if (this.link) {
          this.parkourMissed++;
          view.nav.linkFailed(this.link.l, false);
          this.link = null;
          this.linkClock = null;
        }
        this.padFlight = { tick };
        this.padFlights++;
        this.lastAir = null;
      } else if (g && !me.chute && !this.link && tick - g.tick <= TICK_RATE * PAD_TAKEOFF_S && view.pads!.some((p) => horizontalDistance(p.pos, g.pos) < PAD_TAKEOFF_REACH && Math.abs(p.pos.y - g.pos.y) < 1)) {
        this.padFlight = { tick };
        this.padFlights++;
      }
      this.lastGround = null;
      return;
    }
    if (down) this.lastGround = { pos: { ...me.pos }, tick };
  }

  /**
   * Corner `c` is a jump pad its route takes (the next corner is where it lands: no walking there) and the pad hasn't
   * thrown it: near or past it isn't enough, it was hopped over or passed wide. Ticked off, the next corner was walked
   * to straight across the gap.
   */
  private padStillToTake(view: BotWorldView, c: Vec3, next: Vec3 | undefined): boolean {
    if (!next || !view.pads?.some((p) => horizontalDistance(p.pos, c) < PAD_RADIUS && Math.abs(p.pos.y - c.y) < 1)) return false;
    return !view.nav.walkable(c, next);
  }

  private followPathTo(view: BotWorldView, goal: Vec3, movingGoal: boolean): number | null {
    if (!simProfile.on) return this.followPathNow(view, goal, movingGoal);
    const t0 = performance.now();
    const r = this.followPathNow(view, goal, movingGoal);
    simProfile.add('botPath', performance.now() - t0);
    return r;
  }

  private followPathNow(view: BotWorldView, goal: Vec3, movingGoal: boolean): number | null {
    const me = view.self;
    // On a zipline: it carries us to its end; plan again from where it drops us.
    if (me.riding) {
      const c = this.path[this.pathIndex];
      return c ? Math.atan2(c.x - me.pos.x, c.z - me.pos.z) : null;
    }
    // Down off a thing (planStepDown): straight there until it is on the floor (no route starts on top of it, so a button's comes after).
    if (this.sidestep?.down && view.tick < this.sidestep.until && me.pos.y - this.sidestep.pos.y > 0.5) {
      return Math.atan2(this.sidestep.pos.x - me.pos.x, this.sidestep.pos.z - me.pos.z);
    }
    // A door in the way that a button opens: the button first (by the place that keeps clear of an enemy's mine, if one is
    // on the way there: Iron Compound's North gate, two walks in twelve stood before the mine for good).
    if (this.pressPlan && !this.sidestep?.mine) {
      goal = this.pressPlan.stand;
      movingGoal = false;
    } else if (this.sidestep) {
      // Stepping aside round something the navmesh doesn't know of (planSidestep): there first.
      if (view.tick >= this.sidestep.until || horizontalDistance(me.pos, this.sidestep.pos) < 0.8) this.sidestep = null;
      else {
        goal = this.sidestep.pos;
        movingGoal = false;
      }
    }
    // Made it across off a cut-off patch: ask for the route again straight away. (Once it stands there: in mid-hop over a
    // sill it planned from the patch behind it again, and turned back, time after time.)
    const esc = this.escape;
    if (esc && me.grounded !== false && horizontalDistance(me.pos, esc.across) < 1.2 && Math.abs(me.pos.y - esc.across.y) < (esc.up ? CLIMB_FROM : 1.5)) {
      this.escape = null;
      this.noPath = null;
      this.pathFails = 0;
      this.path = [];
      this.lastPathTick = -Infinity;
    }
    // (Ground on the way gone, or back: Scenario.surfacesGone; a route over a fallen bridge is planned again.)
    const navChanged = view.nav.goneVersion !== this.goneSeen;
    const goalMoved = this.goal === null || navChanged || horizontalDistance(this.goal, goal) > 2 || Math.abs(this.goal.y - goal.y) > 1.5;
    // (Heading for a stand-in: whether the goal itself has come within reach is asked again every second.)
    const stale = (movingGoal && view.tick - this.lastPathTick > this.refreshAfter) || (!!this.standIn && view.tick - this.lastPathTick > TICK_RATE);
    // Ran out of corners without arriving (e.g. pushed off the path): replan, throttled.
    const exhausted = this.pathIndex >= this.path.length && horizontalDistance(me.pos, this.standIn ?? goal) > 1;
    // In the air off the navmesh (out of the plane, under a canopy, a jump pad's flight): no route starts there, so none
    // is asked for until it lands; a route it is following (the pad's) carries on, and a canopy steers straight for the
    // goal meanwhile. (Before, every replan in the air was a failed search: 860 of Eagle Spires' 1,507 in a minute.)
    let replan = (goalMoved && view.tick - this.lastPathTick >= 2) || ((stale || exhausted) && view.tick - this.lastPathTick >= 6);
    // Over the tick's search budget (big matches): keep to the route it has and plan again next tick (one with no route
    // left, or one cut off by a fallen bridge, always searches).
    if (replan && !exhausted && this.path.length && this.pathIndex < this.path.length && this.goneSeen === view.nav.goneVersion && !view.nav.takeSearch()) replan = false;
    // On a ladder's rungs with the route's leg up or down it still ahead: the climb is finished first, and the route is
    // planned again once off it. A route planned on the rungs starts at whichever end is nearer (the navmesh's closest
    // point), so the bot climbed back to that end and set off again: on Iron Maw, regrouping bots (their leader's
    // position re-routed every half second) hung near a ladder's ends for seconds, one for over a minute, and the
    // ones behind piled up there (docs/bots/2026-12-11-ladders.md).
    if (replan && !exhausted && me.climbing && !navChanged && this.onLadderLeg()) {
      replan = false;
      this.ladderHolds++;
    }
    // Up a lake's steep bank likewise: planned halfway up, off the navmesh, a route began at the bank's foot, and the bot
    // went down and up again with every new goal.
    if (replan && !exhausted && !navChanged && this.onBankLeg(view)) replan = false;
    // On a lift's platform on its way likewise: planned from there, a route began at the landing over or under the bot, and
    // it hopped off for it between the two (Neon Spire, as the hill moved on: two of seven aboard fell 12 m).
    if (replan && !navChanged && this.midRide(view)) replan = false;
    // A long one (fix 8: ends over LONG_SEARCH m apart, the costly searches) within the tick's few: one with a route to
    // keep to waits a tick if they're spent; one with none searches anyway, and it counts.
    if (replan && horizontalDistance(me.pos, goal) > LONG_SEARCH && !this.shutInFor(view, goal)) {
      if (exhausted || !this.path.length || this.pathIndex >= this.path.length || this.goneSeen !== view.nav.goneVersion) view.nav.spendLongSearch();
      else if (!view.nav.takeLongSearch()) replan = false;
    }
    // (On a ladder off the navmesh likewise: it carries on along it and plans again off it. Fernwood Moon's vine ladder
    // made hundreds of failed searches a match from bots on it whose goal changed.)
    if (replan && (me.grounded === false || me.climbing) && !this.landsOnMap(view)) {
      // (Still where it is going: a canopy steers for it.)
      this.goal = { ...goal };
      if (!this.path.length) this.pathMiss = true;
    } else if (replan && this.shutInFor(view, goal)) {
      this.goal = { ...goal };
      this.goneSeen = view.nav.goneVersion;
      this.path = [];
      this.pathIndex = 0;
      this.standIn = null;
      this.lastPathTick = view.tick;
    } else if (replan) {
      this.goal = { ...goal };
      this.goneSeen = view.nav.goneVersion;
      // No way there a moment ago: don't search again every few ticks, back off (0.2 s, doubling up to 4 s).
      const np = this.noPath;
      // (Only from about where it failed: one that failed on a moving lift, or before crossing off a cut-off patch,
      // says nothing about here.)
      const backedOff = !!np && view.tick < np.until && horizontalDistance(np.goal, goal) < 2 && Math.abs(np.goal.y - goal.y) < 1.5 && horizontalDistance(np.from, me.pos) < 2 && Math.abs(np.from.y - me.pos.y) < 1.5;
      // Tired of waiting for a lift: a way that keeps off lifts if there is one (else the lift after all).
      const offLifts = view.tick < this.offLiftsUntil ? LIFT_FLAG : 0;
      // Off the navmesh (knocked or fallen onto ground it doesn't cover, a narrow ledge, spawned badly): no route starts
      // there. The nearest place on it first, level or below, straight there (before, it asked for routes that couldn't
      // start, and stood). Not off a lift's platform on its way: its ground comes to it.
      const off = !backedOff && me.grounded !== false && !me.climbing && !this.onLift(view);
      const walk = this.walkClear(view);
      let onto: Vec3 | null = null;
      let round: Vec3[] | null = null;
      if (off && !view.nav.stands(me.pos, walk)) {
        const fresh = (a: Vec3, b: Vec3) => !this.crossingFailed(b, view.tick) && walk(a, b);
        const body = (a: Vec3, b: Vec3) => bodyCrosses(view.physics, a, b, me.size);
        // (Up a ledge too, where the mantle reaches it: act() jumps at its wall, as off a cut-off patch.)
        const climb = CLIMB_ONTO * (me.size ?? 1);
        onto = view.nav.wayOnto(me.pos, fresh, body, climb);
        // Off it with something in the straight way to every place on it (a trench behind a ladder's backing plate, Iron
        // Maw's pit slope: the bot stood there for the rest of the match): round in two legs.
        if (!onto) round = this.wayRound(view, fresh, body, climb);
        // (No way with room for the whole of it: where a line gets through, then.)
        if (!onto && !round) onto = view.nav.wayOnto(me.pos, walk);
        if (!onto && !round) round = this.wayRound(view, walk);
      }
      // A goal no route reaches from here (a flag on a ledge or a roof, a pickup on a crate, a carrier in the air): as
      // near it as a route does get instead, no search for the goal itself. Known per component of routes and goal for
      // the match (NavWorld.standIn: a lookup, the second time).
      const si = backedOff || onto || round ? null : view.nav.standIn(me.pos, goal);
      this.standIn = si && !si.exact && (horizontalDistance(si.pos, goal) > 0.5 || Math.abs(si.pos.y - goal.y) > 1.5) ? si.pos : null;
      const to = this.standIn ?? goal;
      let found: Vec3[] | null = null;
      if (onto) found = [{ ...me.pos }, onto];
      else if (round) found = [{ ...me.pos }, ...round];
      else if (!backedOff) {
        // Flankers, recon, snipers and Arena bots take parkour's ways (roofs, jumps) as readily as walking (nav/parkour.ts).
        const agile = this.agile(view);
        // Along its group's corridor (orderTarget asked for it just now), else the usual search.
        const al = this.along;
        // A body taller than the navmesh's (a large look) routes round low roofs (NavWorld.findPath `tall`).
        const tall = this.tall(view);
        this.lowRoute = false;
        // On a longer way round an enemy's mines: planned round them again, or the plain route would lead back to them.
        if (this.mineDetour && !this.sidestep) found = this.keepDetour(view, to, agile, tall);
        if (!found && al && view.tick - al.tick <= DECIDE_TICKS * 2 && !offLifts && !this.standIn) {
          found = view.nav.pathAlong(me.pos, al.c.polys, to, view.shut ?? 0, tall);
          if (found) this.alongRoutes++;
          else al.failed = view.tick;
        }
        if (!found) {
          found = (offLifts && view.nav.findPath(me.pos, to, offLifts, false, this.coverRoutes, agile, tall)) || view.nav.findPath(me.pos, to, 0, true, this.coverRoutes, agile, tall);
          this.lowRoute = tall && !!found && view.nav.lastLow;
        }
      }
      if (found && this.jams.length && !this.sidestep && !onto && !round) found = this.pastJams(view, to, found);
      if (!backedOff && !onto && !round) {
        this.pathFails = found ? 0 : Math.min(this.pathFails + 1, 6);
        this.pathSearches++;
        if (this.standIn) this.standIns++;
        // (A route somewhere else, a place to keep watch from on the way, leaves the back-off for the goal alone.)
        if (!found) this.noPath = { goal: { ...goal }, from: { ...me.pos }, until: view.tick + Math.min(TICK_RATE * 4, 6 << this.pathFails) };
        else if (np && horizontalDistance(np.goal, goal) < 2 && Math.abs(np.goal.y - goal.y) < 1.5) this.noPath = null;
        if (!found) {
          this.pathFailures++;
          this.lastNoRoute = this.noPath;
        }
      }
      // On a ladder's rungs, planned from the floor just over (or under) it: up to that floor first. (Its first corner counts
      // as where the bot stands: it pushed sideways after the second one and hung there under the floor.)
      if (found?.length && me.climbing && Math.abs(found[0]!.y - me.pos.y) > 1.2) found = [{ ...me.pos }, ...found];
      // In mid-hop past the navmesh's edge: a route starts at its first corner, not under the bot. There first, or a bot
      // that hopped onto a stair from beside it runs along the stair and falls off its side again.
      // (On a lift's platform likewise, level with a landing: onto the landing first, not across the gap beside it.)
      if (found?.length && (me.grounded === false || this.onLift(view)) && !onto && !round && !me.climbing && horizontalDistance(found[0]!, me.pos) > 0.6) found = [{ ...me.pos }, ...found];
      this.path = found ?? [];
      const onLeg = onto ?? round?.[1];
      const ledge = onLeg && onLeg.y > this.path.at(-2)!.y + CLIMB_FROM ? onLeg : null;
      // No route to the goal: cut off on a patch of navmesh players walk off (a step or a hop from the goal's part)?
      // Then off it first. Else as near the goal as a route gets (the stand-in), rather than standing.
      // (Not while falling or under a canopy: no route starts in the air, and it lands soon enough.)
      if (ledge) this.crossTo(ledge, goal, view.tick, true);
      else if (found && !this.standIn) this.escape = null;
      else if (!onto && !round && horizontalDistance(me.pos, goal) > 1.5 && (me.grounded !== false || me.climbing)) {
        this.planEscape(view, goal);
        if (this.escape) this.standIn = null;
      } else if (this.escape && view.tick <= this.escape.until) {
        // Hopping across off a cut-off patch: on across, not back to the stand-in on the patch (a fight starting in
        // mid-hop sent Capitol Mall's pool bot back down into the pool, 14 s).
        this.path = [{ ...me.pos }, { ...this.escape.across }];
        this.standIn = null;
      }
      const door = this.pathBlocked(view);
      if (door) {
        this.path = [];
        // Pressed its button a while ago and it's still shut: that button doesn't open it for us (a rule that waits on
        // something else, a gate that shut again before we got there). Not again for a good while.
        const pd = this.pressedDoor;
        if (pd && sameBox(pd, door) && view.tick - this.pressedAt > TICK_RATE * 3) {
          this.noPress.push({ door: pd, until: view.tick + TICK_RATE * 30 });
          if (this.noPress.length > 4) this.noPress.shift();
          this.pressedDoor = null;
        }
        if (!this.pressPlan && view.tick - this.pressedAt > TICK_RATE * 3) this.planPress(view, door);
        // No button opens it for us: another way round, keeping out of what's shut to us (Fernwood Moon's Garrison
        // spawned inside its bunker, where the shortest way out is the blast door only the attackers can open: they
        // stood there until they died, with their own rear door a few steps away).
        if (!this.pressPlan && view.shut) {
          const round = view.nav.findPath(me.pos, goal, view.shut, false, 0, false, this.tall(view));
          if (round) {
            this.path = round;
            this.lowRoute = view.nav.lastLow;
            if (this.pathBlocked(view)) this.path = [];
          }
          // No way round either (a gate a button opens now and then, on cooldown): as near the goal as it gets this side
          // of what's shut, to wait there (keeping watch) for it to open or a button to be ready, asking again every
          // second. Before, it stood at the button, pressing a button that did nothing, every 3 s.
          if (!this.path.length) {
            const near = view.nav.findPath(me.pos, goal, view.shut, true, 0, false, this.tall(view));
            const end = near?.[near.length - 1];
            if (near && end && horizontalDistance(end, goal) > 1) {
              this.path = near;
              this.lowRoute = view.nav.lastLow;
              this.standIn = end;
            }
          }
          if (!this.path.length) this.shutIn = { goal: { ...goal }, from: { ...me.pos }, until: view.tick + TICK_RATE, doors: doorsNow(view) };
        }
      }
      this.pathIndex = this.path.length > 1 ? 1 : 0;
      this.lastPathTick = view.tick;
      this.refreshAfter = PATH_REFRESH_TICKS - PATH_REFRESH_JITTER + Math.floor(this.newsRng() * (2 * PATH_REFRESH_JITTER + 1));
      this.roundAt = null;
    }
    // Just came out of a portal: that leg is done. Its end (a little way out of the far portal) can still be more than
    // a corner's reach away, and the leg would send us back into the near portal's face, which is now behind the far one.
    if (this.portalled) {
      this.portalled = false;
      const corner = this.path[this.pathIndex];
      if (corner && view.portals?.length && this.portalFace(view, corner, this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null)) this.pathIndex++;
    }
    // (Not in a pad's flight: passing over its corners on the way isn't walking them; watchPadFlight picks up on landing.)
    while (this.pathIndex < this.path.length && !this.padFlight) {
      const c = this.path[this.pathIndex]!;
      const d = horizontalDistance(me.pos, c);
      if (Math.abs(me.pos.y - c.y) >= 1.6) break;
      // Reached, or already past it (beyond the corner along the way in): on to the next, no circling back.
      const prev = this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null;
      const past = !!prev && this.pathIndex < this.path.length - 1 && d < PASS_RADIUS && (me.pos.x - c.x) * (c.x - prev.x) + (me.pos.z - c.z) * (c.z - prev.z) > 0;
      // (A ladder's ledge: on it, clear of the rail behind. Turned up the ladder from over the rail, a body climbs in
      // under the floor above and hangs there.)
      if (!(view.nav.ledges.length && view.nav.ledgeAt(c) ? d < LEDGE_RADIUS : d < CORNER_RADIUS || past)) break;
      if (this.padStillToTake(view, c, this.path[this.pathIndex + 1])) break;
      // (A ladder's foot, near as it is: not from behind the rungs, under the ledge they lead to, nor from beside them.
      // Sent for the top from there, a body walks back in under the ledge, or past them, and hangs on there.)
      const up = this.ladderUpFrom(view, this.pathIndex);
      if (up && !beforeRungs(up, me.pos)) break;
      this.pathIndex++;
    }
    const corner = this.path[this.pathIndex];
    if (!corner) {
      // As near a goal no route reaches as it gets (the stand-in): the callers keep watch there, or go for another goal.
      // Unless it's a step off the navmesh away and in the clear (a pickup on a crate, a flag on a prop: the navmesh
      // keeps clear of their sides, a body needn't): the last bit straight there.
      const si = this.standIn;
      if (si) {
        const dy = goal.y - me.pos.y;
        if (horizontalDistance(me.pos, goal) > 0.5 && horizontalDistance(si, goal) < STEP_OFF && dy < 1.4 && dy > -2 && view.physics.lineOfSight({ x: me.pos.x, y: me.pos.y + 1.2, z: me.pos.z }, { x: goal.x, y: Math.max(goal.y + 0.3, me.pos.y + 1.2), z: goal.z })) return Math.atan2(goal.x - me.pos.x, goal.z - me.pos.z);
        this.pathMiss = true;
        return null;
      }
      if (horizontalDistance(me.pos, goal) < 0.5) return null;
      if (this.path.length === 0) {
        this.pathMiss = true;
        return null;
      }
      if (!movingGoal) this.pathPace = arrivePace(horizontalDistance(me.pos, goal));
      const g = this.pastHulls(view, goal);
      return Math.atan2(g.x - me.pos.x, g.z - me.pos.z);
    }
    // The leg ahead a parkour link (a drop, a jump across or up): act() runs it (parkourMove).
    if (view.nav.parkour.length) this.watchLink(view, corner);
    if (view.lifts?.length) this.holdStill = this.liftWait(view);
    // Taking a portal: the next corner is out of the far portal, so walk into this one's surface instead.
    const face = view.portals?.length ? this.portalFace(view, corner, this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null) : null;
    if (face) return Math.atan2(face.x - me.pos.x, face.z - me.pos.z);
    // Taking a zipline: the next corner is where it drops us, so go back to where it's grabbed and press E there.
    const grab = view.ziplines?.length ? this.zipGrab(view, corner, this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null) : null;
    if (grab) {
      if (horizontalDistance(me.pos, grab) < 1.1) this.zipPress = true;
      return Math.atan2(grab.x - me.pos.x, grab.z - me.pos.z);
    }
    // By a ladder's foot, behind its rungs or beside them: to the place in front of them, which the foot of the route can be a metre off.
    const up = horizontalDistance(me.pos, corner) < RUNGS_NEAR ? this.ladderUpFrom(view, this.pathIndex) : null;
    if (up && !beforeRungs(up, me.pos)) return Math.atan2(up.pos.x + Math.sin(up.yaw) * RUNGS_FRONT - me.pos.x, up.pos.z + Math.cos(up.yaw) * RUNGS_FRONT - me.pos.z);
    // A parked vehicle, a wreck or a turret on the way (not on the navmesh): round its nearer corner first.
    const aim = this.pastHulls(view, corner);
    if (aim === corner) {
      // The last corner: easing into the stop (not after something that moves).
      if (this.pathIndex === this.path.length - 1 && !movingGoal && !this.standIn) this.pathPace = arrivePace(horizontalDistance(me.pos, corner));
      // Round the corner (as a person does) rather than walk to its very point and turn on the spot.
      else if (BOT_SWITCHES.roundCorners) {
        const y = this.roundCorner(view, corner);
        if (y !== null) return y;
      }
    }
    return Math.atan2(aim.x - me.pos.x, aim.z - me.pos.z);
  }

  /**
   * Corner rounding (docs/BOTS.md, "Moving like people"): within LOOKAHEAD of a corner it heads for a point that far
   * along the route (on the next leg) rather than the corner's very point, where the straight way there stays on the
   * navmesh (NavWorld.walkable; half as far, else the corner itself), so it takes the turn as a curve and doesn't
   * pivot on the spot. The check is made once per corner and lookahead, and again every ROUND_RECHECK ticks. Only
   * level corners of a walk (a ladder, a drop, a hull, a portal or a zipline returned earlier), turns from
   * ROUND_MIN_TURN to ROUND_MAX_TURN. Also sets the pace: slower into a sharp turn.
   */
  private roundCorner(view: BotWorldView, c: Vec3): number | null {
    const me = view.self.pos;
    const i = this.pathIndex;
    const n = this.path[i + 1];
    if (!n || view.self.grounded === false || view.self.climbing) return null;
    if (Math.abs(n.y - c.y) > 0.4 || Math.abs(c.y - me.y) > 0.6) return null;
    const d = horizontalDistance(me, c);
    if (d > 2.5) return null;
    const p = i > 0 ? this.path[i - 1]! : me;
    let ux = c.x - p.x;
    let uz = c.z - p.z;
    const ul = hypot(ux, uz);
    let wx = n.x - c.x;
    let wz = n.z - c.z;
    const wl = hypot(wx, wz);
    if (ul < 0.2 || wl < 0.2) return null;
    ux /= ul;
    uz /= ul;
    wx /= wl;
    wz /= wl;
    const turn = Math.acos(clamp(ux * wx + uz * wz, -1, 1));
    // Slower into a sharp turn, the closer the sharper.
    if (turn > 0.8) this.pathPace = Math.min(this.pathPace, 1 - 0.3 * clamp((turn - 0.8) / 1.4, 0, 1) * (1 - d / 2.5));
    if (turn < ROUND_MIN_TURN || turn > ROUND_MAX_TURN || d >= LOOKAHEAD) return null;
    // The point ahead is kept a little out from the next leg, on the outside of the turn: the route hugs the corner (a
    // wall's, a jamb's), and a straight way to a point on the leg itself would clip it.
    const side = ux * wz - uz * wx > 0 ? 1 : -1;
    const ox = wz * side * ROUND_OUT;
    const oz = -wx * side * ROUND_OUT;
    const tick = view.tick;
    if (this.roundAt !== c || tick >= this.roundUntil) {
      this.roundAt = c;
      this.roundUntil = tick + ROUND_RECHECK;
      this.roundR = 0;
      for (const k of ROUND_SHARE) {
        const ahead = Math.min(wl, (LOOKAHEAD - d) * k);
        if (ahead < 0.15) break;
        if (view.nav.walkable({ x: me.x, y: me.y + 0.3, z: me.z }, { x: c.x + wx * ahead + ox, y: c.y, z: c.z + wz * ahead + oz })) {
          this.roundR = k;
          break;
        }
      }
    }
    if (this.roundR <= 0) return null;
    if (this.roundAt !== this.roundCounted) {
      this.roundCounted = this.roundAt;
      this.cornersRounded++;
    }
    const k = this.roundR;
    const ahead = Math.min(wl, (LOOKAHEAD - d) * k);
    return Math.atan2(c.x + wx * ahead + ox - me.x, c.z + wz * ahead + oz - me.z);
  }

  /**
   * Which side it backs off to (-1 left, +1 right), chosen at the start of a back-off: toward something to get behind
   * within a few metres (cover) where one side has it, else away from the nearer wall; then kept while it backs off.
   */
  private backSide(view: BotWorldView, tick: number): number {
    if (tick - this.backTick > 3 || tick >= this.backCheck) {
      const me = view.self.pos;
      const eye = { x: me.x, y: me.y + 1, z: me.z };
      const fresh = tick - this.backTick > 3;
      let best = fresh ? (this.moveRng() < 0.5 ? -1 : 1) : this.backDir;
      let bestScore = -Infinity;
      for (const side of SIDES) {
        // Back and to that side (yaw + PI - side * BACK_ANGLE): ground there first (no backing off a ledge).
        const a = this.yaw + Math.PI - side * BACK_ANGLE;
        if (!this.groundAlong(view, a)) continue;
        const r = this.yaw + Math.PI - side * (BACK_ANGLE + 0.5);
        const hit = view.physics.raycastWorld(eye, { x: Math.sin(r), y: 0, z: Math.cos(r) }, 9);
        // Something 2.5-9 m that way is cover to make for; nothing is room; right up against it is a wall. (Kept
        // on the side it chose while that side has ground.)
        const score = (hit === null ? 1 : hit < 2 ? 0 : 2) + (!fresh && side === this.backDir ? 3 : 0);
        if (score > bestScore) {
          bestScore = score;
          best = side;
        }
      }
      // Neither side has ground: straight back if that has, else it holds where it is.
      this.backDir = bestScore > -Infinity ? best : this.groundAlong(view, this.yaw + Math.PI) ? 0 : 2;
      this.backCheck = tick + BACK_CHECK_TICKS;
    }
    this.backTick = tick;
    return this.backDir;
  }

  /** Walkable ground 1.6 m from the bot along `yaw`, about level with it (backing off: no stepping off a ledge). */
  private groundAlong(view: BotWorldView, yaw: number): boolean {
    const me = view.self.pos;
    const x = me.x + Math.sin(yaw) * 1.6;
    const z = me.z + Math.cos(yaw) * 1.6;
    const p = view.nav.closestPoint({ x, y: me.y + 0.5, z }, GROUND_REACH);
    // (The navmesh still has ground where a floor has given way: a hole there is no ground.)
    return !!p && Math.abs(p.y - me.y) < 0.8 && Math.hypot(p.x - x, p.z - z) < 0.5 && !this.holeAt(view, x, z, me.y);
  }

  /**
   * For findCover: a spot under a still hull's footprint (not the one it is getting into), when there are hulls about.
   * The footprint itself, not a body's radius round it: a spot at its side is reached near enough (cover counts from
   * 0.8 m), and behind a turret is where its gunner stands (a bot in cover there gets in). Round a vehicle or a wreck, a
   * body's width more: to a spot nearer its side than that, hullDetour finds no way round and the bot walked at the hull
   * from the other side (Sky Islands' parked skyfighter).
   */
  private inHull(view: BotWorldView): ((p: Vec3) => boolean) | undefined {
    const hulls = view.hulls;
    if (!hulls?.length || !BOT_SWITCHES.hulls) return undefined;
    const boarding = this.mountPlan?.index ?? -1;
    const vehicles = hulls.filter((m) => m.kind === 'vehicle');
    return (p) => insideHull(hulls, p, boarding, 0) || insideHull(vehicles, p, boarding, HULL_TOUCH);
  }

  /**
   * The route's first corner from `from` on that isn't under a still hull (a vehicle left on the route: the navmesh
   * doesn't know of it), when the corner at `from` is under one (not the one it is getting into); else -1.
   */
  private cornerBeyond(view: BotWorldView, from: number): number {
    const hulls = view.hulls!;
    const boarding = this.mountPlan?.index ?? -1;
    let j = from;
    while (j < this.path.length - 1 && insideHull(hulls, this.path[j]!, boarding)) j++;
    return j > from ? j : -1;
  }

  /**
   * Where to head for on the way to `aim`: `aim` itself, or the corner of a still hull in the way (hulls.ts). Looked
   * for every few ticks; a corner chosen stands till it is reached or the next look. Not on a ladder, a zipline or a
   * parkour link.
   */
  private pastHulls(view: BotWorldView, aim: Vec3): Vec3 {
    const hulls = view.hulls;
    const me = view.self;
    if (!hulls?.length || !BOT_SWITCHES.hulls || me.riding || me.climbing || this.link || me.grounded === false) return aim;
    const tick = view.tick;
    const hp = this.hullPass;
    if (hp && tick < hp.until && horizontalDistance(me.pos, hp.pos) > 0.6) return hp.pos;
    if (!hp && tick < this.hullFreeUntil) return aim;
    const keep = this.hullSide && tick < this.hullSide.until ? this.hullSide : null;
    // (The route's corner under a hull: round it to the first beyond.)
    const onPath = this.path[this.pathIndex] === aim;
    const j = onPath ? this.cornerBeyond(view, this.pathIndex) : -1;
    const walk = this.walkClear(view);
    const pass = hullDetour(hulls, me.pos, aim, {
      keep,
      beyond: j >= 0 ? this.path[j]! : null,
      boarding: this.mountPlan?.index ?? -1,
      ok: (from, p) => {
        const ground = view.nav.closestPoint({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0.6, y: 1.5, z: 0.6 });
        if (!ground || horizontalDistance(ground, p) > 0.6 || Math.abs(ground.y - from.y) > 1.2) return false;
        return walk(from, { x: p.x, y: ground.y, z: p.z });
      },
    });
    if (pass === 'beyond') {
      // Round it already: on along the route past the corners under it.
      this.pathIndex = j;
      this.hullPass = null;
      return this.path[j]!;
    }
    if (!pass || pass === 'none') {
      this.hullPass = null;
      // (No way round: not looked for again for half a second; each look is a few nav and ray queries.)
      this.hullFreeUntil = tick + (pass ? TICK_RATE / 2 : HULL_LOOK_TICKS);
      return aim;
    }
    if (!hp || hp.index !== pass.index) this.hullDetours++;
    this.hullPass = { ...pass, until: tick + HULL_LOOK_TICKS * 2 };
    this.hullSide = { index: pass.index, side: pass.side, until: tick + TICK_RATE * 3 };
    return pass.pos;
  }

  /**
   * Whether a body walks straight from `a` toward `b` (a point on the navmesh near it) with nothing in the way at a
   * knee's and a chest's height over the higher of the two (going down: off the edge, then falling to it: nothing there
   * either).
   */
  private walkClear(view: BotWorldView): (a: Vec3, b: Vec3) => boolean {
    return (a, b) => crossable((c, d) => view.physics.lineOfSight(c, d), a, b, [0.5, 1.2]);
  }

  /**
   * In the air or on a ladder, whether a route may start here: the navmesh is near, and (in the air) not over the body or
   * behind something. Hopping in a gap beside a wall, a bot planned its routes from behind that wall, or from the roof.
   */
  private landsOnMap(view: BotWorldView): boolean {
    const me = view.self;
    const near = view.nav.closestPoint(me.pos);
    return !!near && (me.climbing || (near.y < me.pos.y + 0.6 && this.walkClear(view)(me.pos, near)));
  }

  /** Standing on a lift's platform, wherever that is on its run. */
  private onLift(view: BotWorldView): boolean {
    const me = view.self.pos;
    return !!view.lifts?.some((l) => horizontalDistance(me, l.top) < l.half * 1.5 && Math.abs(me.y - l.top.y) < 0.3);
  }

  /** On a lift's platform and level with neither of its ends: nothing to walk to from there until it is. */
  private midRide(view: BotWorldView): boolean {
    const me = view.self.pos;
    return !!view.lifts?.some((l) => horizontalDistance(me, l.top) < l.half + 0.2 && Math.abs(me.y - l.top.y) < 0.3 && Math.abs(me.y - l.start.y) > 0.5 && Math.abs(me.y - l.end.y) > 0.5);
  }

  /**
   * Out of its depth, on foot. As it gets in, a route it had along dry ground is dropped, to be planned again from here:
   * off a jetty it swam on the spot under the next corner over its head.
   */
  private outOfDepth(view: BotWorldView): boolean {
    const me = view.self;
    const was = this.afloat;
    // (On the rungs of a ladder out of it, still: it finishes the climb before it fights on. And up its bank, till it stands well out.)
    this.afloat = !me.riding && (me.climbing ? !!this.ashore?.to : !!view.deepAt?.({ ...me.pos, y: me.pos.y + (this.ashore?.to ? ASHORE_DEPTH - 1 : -DEPTH_SPARE) }));
    if (!this.afloat) this.ashore = null;
    else if (!was && this.path.length && !this.path.slice(Math.max(0, this.pathIndex - 1), this.pathIndex + 1).some((p) => view.deepAt!(p))) {
      this.path = [];
      this.goal = null;
      this.lastPathTick = -Infinity;
    }
    return this.afloat;
  }

  /** Whether its gun is good over `dist` m of water: not a melee weapon, nor one much too short. (A berserker goes in after them whatever it holds.) */
  private reachesOver(view: BotWorldView, dist: number): boolean {
    const def = this.heldDef(view);
    return !!def && def.kind !== 'melee' && !this.berserker && dist <= def.botRange[1] * OVER_WATER;
  }

  /** Water out of its depth, or as good as, a step ahead along `yaw` (what it would stand on there, under what it stands on now). */
  private deepAhead(view: BotWorldView, yaw: number): boolean {
    const deep = view.deepAt;
    const me = view.self.pos;
    if (!deep) return false;
    return HOLE_AHEAD.some((d) => {
      const at = { x: me.x + Math.sin(yaw) * d, y: me.y + 0.5, z: me.z + Math.cos(yaw) * d };
      // (Any water there, from its feet to 4 m down? The ray only beside some.)
      if (![1, 2, 3, 4, 5].some((k) => deep({ ...at, y: me.y - k }))) return false;
      const down = view.physics.raycastWorld(at, { x: 0, y: -1, z: 0 }, LAVA_LOOK);
      return deep({ ...at, y: at.y - (down ?? LAVA_LOOK) - DEPTH_SPARE });
    });
  }

  /** Where a bot fighting out of its depth makes for: its order's goal, a foe on dry ground its gun doesn't reach from here, else the nearest dry place; null when that goal lies in the water itself, or no route leads out. */
  private wayAshore(view: BotWorldView, foe: CombatantView | undefined): Vec3 | null {
    const goal = view.orderGoal?.pos;
    if (goal && view.deepAt!(goal)) return null;
    if (this.ashore && (view.tick < this.ashore.until || view.self.climbing)) return this.ashore.to;
    const me = view.self.pos;
    let to = goal && view.nav.reachable(me, goal) ? { ...goal } : null;
    // (Over to a foe it goes all the way, not back to the bank behind it once its gun would reach.)
    const over = !goal && !!foe && !this.reachesOver(view, horizontalDistance(me, foe.pos)) && !view.deepAt!(foe.pos) && view.nav.reachable(me, foe.pos);
    if (over) to = { ...foe.pos };
    if (!to) {
      const near = view.nav.mainPlaces().filter((p) => horizontalDistance(p, me) < 60 && !view.deepAt!(p));
      near.sort((a, b) => horizontalDistance(a, me) - horizontalDistance(b, me));
      to = near.find((p) => !view.deepAt!({ ...p, y: p.y + ASHORE_DRY - 1 }) && view.nav.reachable(me, p)) ?? near.find((p) => view.nav.reachable(me, p)) ?? null;
    }
    this.ashore = { to, until: view.tick + TICK_RATE * (over ? 20 : 5) };
    return to;
  }

  /**
   * Low on air (the match's own count of it: view.self.breath): up for more, as a player holds jump, on its way still, and
   * treading water at the top till it has most of it back. (It drowned on the bed: nothing told it to swim up.) Where there is air: under a jetty or a hull it goes on along the bed until it is out from
   * under, and beside one it keeps a body's width `off` its edge while it rises. It hung there pressed against the boards.
   */
  private upForAir(view: BotWorldView): { off: number | null } | null {
    const me = view.self;
    const k = me.size ?? 1;
    const used = me.breath ?? 0;
    if (used > UP_FOR_AIR * TICK_RATE) this.gasping = true;
    else if (used < AIR_ENOUGH * TICK_RATE) this.gasping = false;
    // (Its eyes just out of the water, still: it treads water there till it has its breath back.)
    if (!this.gasping || !view.deepAt?.({ x: me.pos.x, y: me.pos.y + PLAYER.eyeHeight * k - 1 - AIR_OVER, z: me.pos.z }) || me.climbing || this.link) return null;
    const at = { x: me.pos.x, y: me.pos.y + 1, z: me.pos.z };
    const roofed = (p: Vec3) => {
      const roof = view.physics.raycastWorld(p, { x: 0, y: 1, z: 0 }, 12);
      return roof !== null && view.deepAt!({ x: p.x, y: p.y + roof - (PLAYER.height - PLAYER.eyeHeight) * k - 1.1, z: p.z });
    };
    if (roofed(at)) return null;
    let [x, z] = [0, 0];
    for (const [dx, dz] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) {
      const p = { x: at.x + dx, y: at.y, z: at.z + dz };
      if (!view.physics.lineOfSight(at, p) || !roofed(p)) continue;
      x -= dx;
      z -= dz;
    }
    return { off: x || z ? Math.atan2(x, z) : null };
  }

  /**
   * Off the navmesh with no straight way onto it: a spot on the ground a few metres off (any side, level, up or down a
   * walkable slope) that it walks straight to and from which a way on is clear; that spot and the place on the navmesh,
   * shortest first. Null when there is none. A dozen or two rays, only then.
   */
  private wayRound(view: BotWorldView, clear: (a: Vec3, b: Vec3) => boolean, body?: (a: Vec3, b: Vec3) => boolean, climb = 0): Vec3[] | null {
    const me = view.self.pos;
    // The ground at a place with room for a body over it, felt for from 4 m over the feet. Under a ceiling lower than that
    // (a storey is 4 m) such a ray begins inside the floor above: from 2 m, then.
    const ground = (x: number, z: number): number | null => {
      for (const up of [4, 2]) {
        const drop = view.physics.raycastWorld({ x, y: me.y + up, z }, { x: 0, y: -1, z: 0 }, up + 4);
        if (drop === null) return null;
        if (drop >= 1.9) return me.y + up - drop;
      }
      return null;
    };
    let best: { via: Vec3; onto: Vec3 | null; d: number } | null = null;
    for (const r of [3, 6, 9]) {
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const x = me.x + Math.sin(a) * r;
        const z = me.z + Math.cos(a) * r;
        const y = ground(x, z);
        if (y === null) continue;
        const via = { x, y, z };
        // No steeper than legs climb (about 40°), and nothing in the way.
        if (via.y - me.y > r * 0.85 || !clear(me, via) || (body && !body(me, via))) continue;
        const on = view.nav.nearestPoly(via, { x: 0.5, y: 1, z: 0.5 });
        const onto = on ? null : view.nav.wayOnto(via, clear, body, climb);
        if (!on && !onto) continue;
        const d = r + (onto ? horizontalDistance(via, onto) : 0);
        if (!best || d < best.d) best = { via, onto, d };
      }
      if (best) break;
    }
    return best ? (best.onto ? [best.via, best.onto] : [best.via]) : null;
  }

  /** Flankers, recon, snipers and Arena bots: parkour links cost them no more than walking (NavWorld.findPath `agile`). */
  /** A body taller than the navmesh's 1.8 m (a large look): routes round low roofs (NavWorld.findPath `tall`). */
  private tall(view: BotWorldView): boolean {
    return (view.self.size ?? 1) > TALL_SIZE;
  }

  private agile(view: BotWorldView): boolean {
    const plan = view.plan;
    return this.arena || this.roleIn(plan) === 'sniper' || plan?.job?.group === 'flank' || plan?.job?.group === 'recon';
  }

  /**
   * Whether the route's leg into `corner` is a parkour link (its corners the link's start and end): then it is the one
   * to run. A link it is already on (jumped, or over the edge) is kept until it lands, whatever the route does.
   */
  private watchLink(view: BotWorldView, corner: Vec3): void {
    const k = this.link;
    if (k && (k.jumped >= 0 || k.left >= 0)) return;
    if (k && k.path === this.path && k.index === this.pathIndex) return;
    const prev = this.pathIndex > 0 ? this.path[this.pathIndex - 1]! : null;
    const l = prev ? view.nav.parkourAt(prev, corner) : null;
    this.link = l && { l, path: this.path, index: this.pathIndex, since: view.tick, on: false, jumped: -1, left: -1 };
  }

  /**
   * Running a parkour link (nav/parkour.ts parkourInput, as the build played it through the movement code): facing
   * its way and running (sprinting for a gap), jumping at its takeoff, tucking the legs up in the air for a high ledge.
   * Null when it isn't on one now (still on its way to the link's start, wandered off it, or done: landed).
   */
  private parkourMove(view: BotWorldView): { yaw: number; buttons: number; forward: 0 | 1; wait: boolean } | null {
    const k = this.link!;
    const me = view.self;
    const l = k.l;
    const tick = view.tick;
    const grounded = me.grounded !== false;
    // Come to it in the air (a fight's hop on the way): down first, the jump goes from the ground.
    if (!k.on && !grounded && l.takeoff >= 0 && me.pos.y > l.start.y - 0.7) return { yaw: l.yaw, buttons: 0, forward: 0, wait: true };
    if (k.left < 0 && k.on && !grounded && me.pos.y < l.start.y - 0.4) k.left = tick;
    const off = k.jumped >= 0 ? k.jumped : k.left;
    if (off >= 0) {
      // Down again: done. (On a parapet it climbs over, or dropped back before it: on, over it.)
      if (grounded && tick - off > 3 && !stillOver(l, me.pos)) {
        // (Down by its end: made; anywhere else, missed: short, or knocked off it. Where both ends are as high, the near
        // side is by its end too: past the middle, then.)
        const past = Math.abs(l.end.y - l.start.y) >= 0.8 || parkourAlong(l, me.pos) > horizontalDistance(l.start, l.end) / 2;
        if (past && horizontalDistance(me.pos, l.end) < 4.5 && Math.abs(me.pos.y - l.end.y) < 0.8) this.parkourDone[l.kind]++;
        else {
          this.parkourMissed++;
          view.nav.linkFailed(l, false);
        }
        this.linkClock = null;
        this.link = null;
        return null;
      }
      // (In the air for ever: knocked about, under a canopy; let it go. Still not over the parapet: missed.)
      if (tick - off > TICK_RATE * 4) {
        if (stillOver(l, me.pos)) {
          this.parkourMissed++;
          view.nav.linkFailed(l, false);
        }
        this.link = null;
        return null;
      }
    } else {
      const along = parkourAlong(l, me.pos);
      const len = horizontalDistance(l.start, l.end);
      const side = Math.abs((me.pos.x - l.start.x) * Math.cos(l.yaw) - (me.pos.z - l.start.z) * Math.sin(l.yaw));
      // Not at it yet (on the way to its start), off its line, or down below it (it fell short, and its route still says the
      // link: every hop down there was a miss of its own, and three shut the link for everyone): walk on as the route says.
      // (A gap is a metre deep at least.)
      if (along < -0.8 || side > 0.9 || along > len + 1 || me.pos.y < l.start.y - 0.7) {
        if (tick - k.since > TICK_RATE * 6) {
          this.parkourGaveUp++;
          this.link = null;
          return null;
        }
        // Beside a gap's start, on its ground (come down there off the jump before): back to the start. The route's next corner is across the gap.
        if (l.kind === 'gap' && along > -0.8 && along < len / 2 && side < 3 && Math.abs(me.pos.y - l.start.y) < 0.7) k.back = true;
        else return null;
      }
      if (k.back) {
        if (tick - k.since > TICK_RATE * 6) {
          this.parkourGaveUp++;
          this.link = null;
          return null;
        }
        if (horizontalDistance(me.pos, l.start) > 0.4) return { yaw: Math.atan2(l.start.x - me.pos.x, l.start.z - me.pos.z), buttons: 0, forward: grounded ? 1 : 0, wait: !grounded };
        k.back = false;
      }
      // (Standing at its height: a hop from down in the gap can reach that too.)
      if (grounded) k.on = true;
      // Too long at it without going (held up: something the build didn't have in the way): give up on it, and the link is
      // switched off for everyone (NavWorld.linkFailed); the route is planned again without it. The time at the link counts,
      // over every route that brings the bot back to it before it goes (on Qasr Medina one stood at a drop for minutes, the
      // character controller stalled at the end of a wall top it stood on, a stuck recovery clearing the link every second).
      // Not the way to it, and not the time since an earlier try: with those in, a bot back at a link it had just made was
      // held up from its first step there, and Iron Coast's only way out of a sunken floor was shut for the whole match.
      const last = this.linkClock;
      const clock = last && last.l === l && tick - last.at < TICK_RATE * 20 ? last : (this.linkClock = { l, held: 0, at: tick });
      if (grounded) clock.held += Math.min(tick - clock.at, 3);
      clock.at = tick;
      if (clock.held > TICK_RATE * (l.sprint ? 8 : 4)) {
        this.parkourGaveUp++;
        view.nav.linkFailed(l, true);
        this.link = null;
        return null;
      }
      // A running jump wants a sprint: out of breath, it waits at the start for its stamina.
      if (l.sprint && me.winded) return { yaw: l.yaw, buttons: 0, forward: 0, wait: true };
    }
    const c = parkourInput(l, me.pos, grounded, k.jumped >= 0, me.size ?? 1);
    if (c.jump && k.jumped < 0) k.jumped = tick;
    return { yaw: c.yaw, buttons: c.buttons, forward: c.forward, wait: false };
  }

  /** Whether a crossing to `at` wasn't made within its 8 s lately (one under way that long is given up now): left alone for 30 s. */
  private crossingFailed(at: Vec3, tick: number): boolean {
    const failed = this.failedCrossings;
    for (let i = failed.length - 1; i >= 0; i--) if (failed[i]!.until <= tick) failed.splice(i, 1);
    const esc = this.escape;
    if (esc && tick > esc.until) {
      failed.push({ at: esc.across, until: tick + TICK_RATE * 30 });
      if (failed.length > 6) failed.shift();
      this.escape = null;
    }
    return failed.some((f) => horizontalDistance(f.at, at) < 1);
  }

  /** Sets out across to `across` (act() hops where the way holds it up), or goes on with that crossing. */
  private crossTo(across: Vec3, goal: Vec3, tick: number, up = false): void {
    if (!this.escape || horizontalDistance(this.escape.across, across) > 0.5) this.escape = { across: { ...across }, goal: { ...goal }, until: tick + TICK_RATE * 8, up };
  }

  /**
   * No route from here to `goal`. Standing on a patch of navmesh cut off from it that players walk off
   * (NavWorld.escapes: Capitol Mall's reflecting pool, slab edges, low roofs), the bot heads for the edge of the
   * patch nearest a place close by that does route to the goal, and steps or hops across (act() hops when the
   * crossing holds it up). Before, it stood where it was until it died (Diamond Park's dugouts were such patches,
   * fixed in the map since: "most of the team hung out in the dugout"). A crossing not made within 8 s is left
   * alone for 30 s and the next one, if any, is tried.
   */
  private planEscape(view: BotWorldView, goal: Vec3): void {
    const me = view.self.pos;
    // Straight across, nothing in the way at knee or head height, nor on the way down.
    const clear = (a: Vec3, b: Vec3) => crossable((c, d) => view.physics.lineOfSight(c, d), a, b, [0.5, 1.6]);
    const pick = view.nav.escapes(me, goal, clear).find((o) => !this.crossingFailed(o.across, view.tick));
    if (!pick) {
      this.escape = null;
      return;
    }
    this.crossTo(pick.across, goal, view.tick);
    const lead = pick.edge && horizontalDistance(me, pick.edge) > 0.6 ? view.nav.findPath(me, pick.edge) : null;
    this.path = lead ? [...lead, { ...pick.across }] : [{ ...me }, { ...pick.across }];
  }

  /**
   * Stuck on the same spot again and again: somewhere 3–5 m to one side of the way it was going (walkable, and a
   * route there that isn't the way it was stuck), to walk to before carrying on. A few nav lookups, only then.
   */
  private planSidestep(view: BotWorldView): void {
    const me = view.self.pos;
    const corner = this.path[this.pathIndex] ?? this.goal;
    const ahead = corner ? Math.atan2(corner.x - me.x, corner.z - me.z) : this.yaw;
    const first = this.routeRng() < 0.5 ? 1 : -1;
    for (const side of [first, -first]) {
      for (const turn of [0.5, 0.75]) {
        const a = ahead + side * Math.PI * turn;
        const d = 3 + this.routeRng() * 2;
        const p = view.nav.closestPoint({ x: me.x + Math.sin(a) * d, y: me.y + 0.5, z: me.z + Math.cos(a) * d }, { x: 1, y: 2, z: 1 });
        if (!p || horizontalDistance(p, me) < 2 || Math.abs(p.y - me.y) > 1.5) continue;
        const route = view.nav.findPath(me, p);
        if (!route || pathLength(route) > d * 2.5) continue;
        this.sidestep = { pos: p, until: view.tick + TICK_RATE * 4 };
        this.path = [];
        this.goal = null;
        this.lastPathTick = -Infinity;
        return;
      }
    }
  }

  /**
   * Stuck on top of a thing the navmesh doesn't know of (a generator, a crate), its route on the floor beneath: that
   * route starts under its feet, and it pushes against whatever is over it (Undergate Transit's lintel). A spot on that
   * floor beside the thing first, nearest its way: one where a body of its size fits, not in deep water, a hole or a
   * fall that hurts, with a way on from there. A few shape and nav lookups, only when stuck up there.
   */
  private planStepDown(view: BotWorldView, corner: Vec3 | undefined, goal: Vec3 | null): boolean {
    const me = view.self;
    if (!corner || !goal || me.climbing || me.riding || me.grounded === false) return false;
    const floor = view.nav.closestPoint(me.pos, { x: 0.6, y: 3, z: 0.6 });
    const up = floor ? me.pos.y - floor.y : 0;
    const hurts = view.fall?.damage ? FALL_HURTS / Math.max(0.05, view.fall.gravity) : Infinity;
    if (!floor || up < 0.7 || up > hurts) return false;
    const k = me.size ?? 1;
    const fits = (x: number, y: number, z: number) => view.physics.headroom({ x, y, z }, STANCES[0].height * k, PLAYER.radius * k);
    const spots: { p: Vec3; d: number }[] = [];
    for (const r of [1.2, 1.7, 2.2]) {
      for (let i = 0; i < 12; i++) {
        const x = Math.sin((i * Math.PI) / 6) * r;
        const z = Math.cos((i * Math.PI) / 6) * r;
        const p = view.nav.closestPoint({ x: me.pos.x + x, y: floor.y + 0.2, z: me.pos.z + z }, { x: 0.3, y: 0.7, z: 0.3 });
        if (!p || Math.hypot(p.x - me.pos.x - x, p.z - me.pos.z - z) > 0.3 || !fits(p.x, p.y, p.z)) continue;
        if (![0.35, 0.7, 1].every((f) => fits(me.pos.x + x * f, me.pos.y + 0.05, me.pos.z + z * f))) continue;
        if (view.deepAt?.(p) || this.holeAt(view, p.x, p.z, p.y)) continue;
        spots.push({ p, d: r + horizontalDistance(p, corner) });
      }
      if (spots.length) break;
    }
    spots.sort((a, b) => a.d - b.d);
    const to = spots.slice(0, 3).find((s) => view.nav.findPath(s.p, goal));
    if (!to) return false;
    this.sidestep = { pos: to.p, until: view.tick + TICK_RATE * 2, down: true };
    return true;
  }

  /**
   * Jammed again and again on the way to `corner`: that place is closed to this bot for JAM_SHUT s, so its next route
   * goes another way if there is one (pastJams). A still hull ahead (a tank filling a passage: hullDetour finds no way
   * round it): its ground (hullDiscs); else a body's width just ahead. Never where it is going (the hill, a flag,
   * a bomb). Everybody else's routes stay as they are.
   */
  private closePlace(view: BotWorldView, corner: Vec3, goal: Vec3): void {
    const me = view.self.pos;
    const d = horizontalDistance(me, corner);
    if (d < 0.3) return;
    const x = (corner.x - me.x) / d;
    const z = (corner.z - me.z) / d;
    const boarding = this.mountPlan?.index ?? -1;
    let jam: Disc[] = [{ pos: { x: me.x + x * JAM_R * 1.1, y: me.y, z: me.z + z * JAM_R * 1.1 }, r: JAM_R }];
    const hull = view.hulls?.find((h) => h.index !== boarding && [0.5, 1, 1.5, 2].some((a) => insideHull([h], { x: me.x + x * a, y: me.y, z: me.z + z * a })));
    if (hull) jam = hullDiscs(hull);
    if (jam.some((j) => this.atJam(j, goal))) return;
    const until = view.tick + TICK_RATE * JAM_SHUT;
    this.jams = [...this.jams.filter((j) => !jam.some((n) => horizontalDistance(j.pos, n.pos) < n.r)), ...jam.map((n) => ({ ...n, until }))].slice(-12);
  }

  /** `p` lies in the closed place, or a body's width off it: no reason to keep away from where it is going. */
  private atJam(j: Disc, p: Vec3): boolean {
    return horizontalDistance(j.pos, p) < j.r + 1 && Math.abs(j.pos.y - p.y) < 3;
  }

  /** `route` to `to`, or, when it leads through a place closed to this bot (closePlace), one that doesn't. None: the old way, and the places are open again. */
  private pastJams(view: BotWorldView, to: Vec3, route: Vec3[]): Vec3[] {
    this.jams = this.jams.filter((j) => view.tick < j.until);
    const shut = this.jams.filter((j) => !this.atJam(j, to));
    if (!shut.length || !route.some((b, i) => i > 0 && shut.some((j) => crosses(route[i - 1]!, b, j)))) return route;
    const round = view.nav.findPathClear(view.self.pos, to, shut, view.shut ?? 0, this.coverRoutes, this.agile(view), this.tall(view));
    if (round && round.length > 1) {
      this.lowRoute = this.tall(view) && view.nav.lastLow;
      return round;
    }
    this.jams.length = 0;
    return route;
  }

  /**
   * It found itself shut in a moment ago (a locked cell): no way to about there from about here. That answer holds for a
   * second, or until any door or button changes. Without it, it asked again every other tick, in turn for its goal and for
   * a place to keep watch from (docs/bots/2026-12-24-failed-searches.md). A goal close by is always asked for: it may be
   * on this side of the door.
   */
  private shutInFor(view: BotWorldView, goal: Vec3): boolean {
    const s = this.shutIn;
    if (!s) return false;
    const about = (a: Vec3, b: Vec3, r: number) => horizontalDistance(a, b) < r && Math.abs(a.y - b.y) < 1.5;
    if (view.tick < s.until && !this.pressPlan && about(s.from, view.self.pos, 2) && s.doors === doorsNow(view)) return about(s.goal, goal, 6) && !about(goal, view.self.pos, 6);
    this.shutIn = null;
    return false;
  }

  /** The portal surface to walk into when the path's next leg is a portal link (from in front of one portal to out of the other). */
  private portalFace(view: BotWorldView, corner: Vec3, prev: Vec3 | null): Vec3 | null {
    if (!prev) return null;
    const near = (a: Vec3, b: Vec3, r: number) => horizontalDistance(a, b) < r && Math.abs(a.y - b.y) < 1.2;
    for (const p of view.portals!) if (near(prev, p.start, 1.6) && near(corner, p.end, 1.8)) return p.face;
    return null;
  }

  /** Where to grab the zipline when the path's next leg is a zipline ride (from its grab spot to where it drops you). */
  private zipGrab(view: BotWorldView, corner: Vec3, prev: Vec3 | null): Vec3 | null {
    if (!prev) return null;
    const near = (a: Vec3, b: Vec3, r: number) => horizontalDistance(a, b) < r && Math.abs(a.y - b.y) < 1.2;
    for (const z of view.ziplines!) if (z.on && near(prev, z.start, 1.6) && near(corner, z.end, 1.8)) return z.start;
    return null;
  }

  /** Went through a portal: the view turned with you (the server turned the body). */
  turned(turn: number): void {
    this.yaw += turn;
    this.portalled = true;
  }

  /**
   * Lifts: the navmesh has a link from the platform's top at one end of its run to the other. A bot whose route takes it
   * waits on the landing, a couple of metres back, until the platform is there, and stands still on it until it has
   * arrived. (Until 2026-12-27 nothing held it any more once it was past the landing's corner: it walked on into the open
   * shaft. And one whose way only led past a lift waited for it as well.)
   */
  private liftWait(view: BotWorldView): boolean {
    const me = view.self.pos;
    // The navmesh snaps link ends to the floor beside the shaft, up to a couple of metres off.
    const near = (a: Vec3 | undefined, b: Vec3) => !!a && horizontalDistance(a, b) < LIFT_ENDS && Math.abs(a.y - b.y) < 0.8;
    for (const l of view.lifts!) {
      // Its route's next corner that isn't on the landing: the ride's far end?
      let off = this.pathIndex;
      while (near(this.path[off], l.start)) off++;
      if (!near(this.path[off], l.end) || !near(this.path[off - 1], l.start)) continue;
      const away = Math.abs(l.top.y - l.start.y) > 0.3;
      if ((away || off === this.pathIndex) && horizontalDistance(me, l.top) < l.half + 0.2 && Math.abs(me.y - l.top.y) < 0.3) {
        // Riding (or about to; one step onto it as it leaves is enough): until the platform has brought us level with the far end.
        if (Math.abs(me.y - l.end.y) > 0.5) return true;
      } else if (away && Math.abs(me.y - l.start.y) < 0.8 && horizontalDistance(me, l.start) < 2.5) {
        // Waiting for the platform; it isn't coming (busy, stopped, sent elsewhere): look for another way.
        if (this.liftWaitSince < 0) this.liftWaitSince = view.tick;
        if (view.tick - this.liftWaitSince < TICK_RATE * LIFT_PATIENCE) return true;
        this.liftWaitSince = -1;
        this.offLiftsUntil = view.tick + TICK_RATE * 20;
        this.path = [];
        this.lastPathTick = -Infinity;
        return false;
      }
    }
    this.liftWaitSince = -1;
    return false;
  }

  /** The path is shut by a door some button opens: go and press it (if it can be reached). */
  private planPress(view: BotWorldView, door: Aabb): void {
    const me = view.self.pos;
    for (let i = this.noPress.length - 1; i >= 0; i--) if (this.noPress[i]!.until <= view.tick) this.noPress.splice(i, 1);
    if (this.noPress.some((n) => sameBox(n.door, door))) return;
    const options = (view.doorButtons ?? []).filter((d) => sameBox(d.door, door)).sort((a, b) => horizontalDistance(me, a.stand) - horizontalDistance(me, b.stand));
    for (const o of options) {
      const path = view.nav.findPath(me, o.stand);
      if (!path) continue;
      const saved = this.path;
      this.path = path;
      const blocked = this.pathBlocked(view);
      this.path = saved;
      if (blocked) continue;
      // Stand on the floor in front of it, where the route ends: a button on a console is a metre or more over the
      // floor, and its own spot's height never came within reach (Serene City's thaw console: eight bots stood under
      // it, never pressing, 400 s a match).
      const end = path[path.length - 1];
      const stand = end && horizontalDistance(end, o.stand) < 1.5 ? { x: o.stand.x, y: end.y, z: o.stand.z } : o.stand;
      this.pressPlan = { stand, face: o.face, until: view.tick + TICK_RATE * 20, door };
      this.path = path;
      this.goal = { ...stand };
      return;
    }
  }

  /** Chasing or investigating `goal` without getting any closer for five seconds. */
  private stalled(view: BotWorldView, goal: Vec3): boolean {
    const me = view.self.pos;
    const d = horizontalDistance(me, goal) + Math.abs(me.y - goal.y);
    const h = this.headway;
    if (!h || horizontalDistance(h.goal, goal) > 3 || view.tick - h.tick > TICK_RATE * 8) {
      this.headway = { goal: { ...goal }, best: d, tick: view.tick };
      return false;
    }
    if (d < h.best - 1) {
      h.best = d;
      h.tick = view.tick;
      return false;
    }
    return view.tick - h.tick > TICK_RATE * 5;
  }

  /** The closed door or breakable wall the planned path crosses, if any. */
  private pathBlocked(view: BotWorldView): Aabb | null {
    // A leg through a portal that is switched off is shut (there is no button to open it for the bot).
    const shut = [...(view.portals?.filter((p) => !p.on) ?? []), ...(view.ziplines?.filter((z) => !z.on).map((z) => ({ ...z, face: z.start })) ?? [])];
    if (shut.length) {
      const near = (a: Vec3, b: Vec3, r: number) => horizontalDistance(a, b) < r && Math.abs(a.y - b.y) < 1.2;
      for (let i = 1; i < this.path.length; i++) {
        const leg = shut.find((p) => near(this.path[i - 1]!, p.start, 1.6) && near(this.path[i]!, p.end, 1.8));
        if (leg) return { min: { x: leg.face.x - 0.5, y: leg.face.y, z: leg.face.z - 0.5 }, max: { x: leg.face.x + 0.5, y: leg.face.y + 3, z: leg.face.z + 0.5 } };
      }
    }
    const boxes = view.blockers;
    if (!boxes?.length) return null;
    // (Most legs are nowhere near a shut door: a bounds check first, then the exact test; nothing allocated per leg.)
    const a = this.legA;
    const b = this.legB;
    const corner = this.legCorner;
    let prev = view.self.pos;
    for (const c of this.path) {
      a.x = prev.x;
      a.y = prev.y + 1;
      a.z = prev.z;
      b.x = c.x;
      b.y = c.y + 1;
      b.z = c.z;
      prev = c;
      const rise = b.y - a.y;
      // Too steep to walk: a ladder (or a drop or a jump link). The bot climbs straight up or down at the low end and
      // steps across at the top. The straight line between the two ends would cut through the wall the ladder is on
      // (and its windows, which made every ladder-top roof look shut off), so check the way it actually goes.
      const steep = Math.abs(rise) > 1.5 && Math.abs(rise) > horizontalDistance(a, b) * 1.5;
      if (steep) {
        const low = rise > 0 ? a : b;
        corner.x = low.x;
        corner.y = Math.max(a.y, b.y);
        corner.z = low.z;
      }
      const x0 = Math.min(a.x, b.x);
      const x1 = Math.max(a.x, b.x);
      const y0 = Math.min(a.y, b.y);
      const y1 = Math.max(a.y, b.y);
      const z0 = Math.min(a.z, b.z);
      const z1 = Math.max(a.z, b.z);
      for (const box of boxes) {
        if (box.min.x > x1 || box.max.x < x0 || box.min.z > z1 || box.max.z < z0 || box.min.y > y1 || box.max.y < y0) continue;
        if (steep ? segmentHitsAabb(a, corner, box) || segmentHitsAabb(corner, b, box) : segmentHitsAabb(a, b, box)) return box;
      }
    }
    return null;
  }

  /** The shut door by hand that its way goes through within the next HAND_AHEAD metres, if any (BotWorldView.handDoors). */
  private handDoorAhead(view: BotWorldView): { door: Aabb; at: Vec3 } | null {
    const me = view.self.pos;
    const near = view.handDoors!.filter((d) => horizontalDistance(d.at, me) < HAND_AHEAD + 2 && Math.abs(d.at.y - PLAYER.eyeHeight - me.y) < 2);
    if (!near.length) return null;
    const a = this.legA;
    const b = this.legB;
    let prev = me;
    let left = HAND_AHEAD;
    for (let i = this.pathIndex; i < this.path.length && left > 0; i++) {
      const c = this.path[i]!;
      const d = horizontalDistance(prev, c);
      const t = d > left ? left / d : 1;
      a.x = prev.x;
      a.y = prev.y + 1;
      a.z = prev.z;
      b.x = prev.x + (c.x - prev.x) * t;
      b.y = prev.y + (c.y - prev.y) * t + 1;
      b.z = prev.z + (c.z - prev.z) * t;
      for (const h of near) if (segmentHitsAabb(a, b, h.door, HAND_BODY)) return h;
      left -= d;
      prev = c;
    }
    return null;
  }
  /** The tick it last pressed at a door by hand. */
  private handAt = -Infinity;
  /** Since when it has been slow with a shut door by hand in reach on its way (null: it isn't). */
  private handSlowFrom: number | null = null;

  private readonly legA = { x: 0, y: 0, z: 0 };
  private readonly legB = { x: 0, y: 0, z: 0 };
  private readonly legCorner = { x: 0, y: 0, z: 0 };

  /** Would the next couple of metres along `moveYaw` enter an active trap (or a mine it knows of) we are not already standing in? */
  private hazardAhead(view: BotWorldView, moveYaw: number): boolean {
    if (view.mines && this.mineAhead(view, moveYaw)) return true;
    // (A Proximity Mine's trigger is a circle; one it already stands in, it walks on out of.)
    if (view.prox?.length) {
      const p = view.self.pos;
      const on = { x: p.x + Math.sin(moveYaw) * 2, y: p.y, z: p.z + Math.cos(moveYaw) * 2 };
      const r = (m: ProxMine) => m.reach + PLAYER.radius;
      if (this.proxOn(view.prox.filter((m) => !m.rewinds && horizontalDistance(p, m.pos) >= r(m)), p, on, r)) return true;
    }
    if (!view.hazards?.length) return false;
    const me = view.self.pos;
    const here = { x: me.x, y: me.y + 0.5, z: me.z };
    const ahead = { x: me.x + Math.sin(moveYaw) * 2, y: me.y + 0.5, z: me.z + Math.cos(moveYaw) * 2 };
    const inside = view.hazards.some((h) => segmentHitsAabb(here, here, h, PLAYER.radius));
    return !inside && view.hazards.some((h) => segmentHitsAabb(here, ahead, h, PLAYER.radius));
  }

  /**
   * The Gravity Inverter or Rewind Mine it knows of (its side's, or an enemy's it has seen), armed or still arming (standing
   * on one as it arms sets it off too), that the next couple of metres along `moveYaw` would take it onto; not one it
   * already stands in the reach of (it walks on out).
   */
  mineAhead(view: BotWorldView, moveYaw: number): MineView | null {
    const me = view.self.pos;
    // (Round a Rewind Mine its route passes close by, corner by corner: no further than the next one, or it stood before a
    // corner whose straight on would have taken it there.)
    const corner = this.path[this.pathIndex];
    const toCorner = corner ? horizontalDistance(me, corner) : Infinity;
    const turning = corner && toCorner < 2 && Math.abs(angleDelta(moveYaw, Math.atan2(corner.x - me.x, corner.z - me.z))) < 0.6 ? Math.max(0.3, toCorner) : 2;
    for (const m of view.mines ?? []) {
      if (!(m.ours || this.knownMines.has(m.id)) || Math.abs(m.pos.y - me.y) > 1.5) continue;
      const far = m.rewinds ? turning : 2;
      const dx = Math.sin(moveYaw) * far;
      const dz = Math.cos(moveYaw) * far;
      const r = m.reach + PLAYER.radius;
      const ox = m.pos.x - me.x;
      const oz = m.pos.z - me.z;
      if (ox * ox + oz * oz < m.reach * m.reach) continue;
      // (Going away from it, or past: just outside its reach, every way was refused and it stood there.)
      if (ox * dx + oz * dz <= 0) continue;
      const t = clamp((ox * dx + oz * dz) / (far * far), 0, 1);
      const ex = ox - dx * t;
      const ez = oz - dz * t;
      if (ex * ex + ez * ez < r * r) return m;
    }
    return null;
  }

  /** Does a slide along `moveYaw` from here go over a mine it knows of (a Gravity Inverter, a Rewind Mine, a Proximity Mine that goes off for it)? */
  private mineOnSlide(view: BotWorldView, moveYaw: number): boolean {
    const me = view.self.pos;
    const dx = Math.sin(moveYaw);
    const dz = Math.cos(moveYaw);
    const over = (pos: Vec3, reach: number) => {
      const ox = pos.x - me.x;
      const oz = pos.z - me.z;
      const along = ox * dx + oz * dz;
      if (along <= 0 || Math.abs(pos.y - me.y) > 1.5) return false;
      const past = Math.max(0, along - SLIDE_FAR);
      return hypot(ox * dz - oz * dx, past) < reach + PLAYER.radius;
    };
    return !!view.mines?.some((m) => (m.ours || this.knownMines.has(m.id)) && over(m.pos, m.reach)) || !!view.prox?.some((m) => over(m.pos, m.reach));
  }

  /** Stopped by mine `m`, nobody to fight: one that a shot pops it shoots, an enemy's at once, its own side's after a wait. */
  private waitAtMine(view: BotWorldView, m: MineView): void {
    if (this.blockedSince < 0) this.blockedSince = view.tick;
    if (m.lifts && m.shootable && (!m.ours || view.tick - this.blockedSince > TICK_RATE * OWN_MINE_WAIT) && this.canPop(view, m.pos)) this.popPlan = { id: m.id, pos: m.pos, until: view.tick + TICK_RATE * 3 };
  }

  /** Ways round enemy mines it took, and mines it set out to shoot (measuring). */
  minesRounded = 0;
  proxPopped = 0;
  /** When it next looks for a way round (a search a third of a second; one that found none, a second). */
  private proxTry = -Infinity;
  /** Its search for a place off to the side (proxVia), a few route searches a tick: from where, how far it got, the best so far. */
  private viaSearch: { id: number; at: Vec3; goal: Vec3; since: number; k: number; best: Vec3 | null; there: number; bestLen: number; short: number } | null = null;
  /**
   * On a longer way that keeps clear of the enemy's mines: its routes, wherever its goal goes, are planned with their
   * ground closed (keepDetour) until the plain one is clear of them too, or no clear one is left.
   */
  private mineDetour = false;
  /** The last finished look for a way round that found none: which mine, from where, to where, when. Only then it may shoot it. */
  private noWayRound: { id: number; at: Vec3; goal: Vec3; tick: number } | null = null;
  /** The side it last went round a mine on: it keeps to it a while. */
  private proxSide: { id: number; side: number; until: number } | null = null;

  /** The nearest of `mines` whose circle of `r(m)` m the leg from a to b enters, on that level. */
  private proxOn(mines: readonly ProxMine[], a: Vec3, b: Vec3, r: (m: ProxMine) => number): ProxMine | null {
    let best: ProxMine | null = null;
    let bestT = Infinity;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1e-9;
    for (const m of mines) {
      const t = clamp(((m.pos.x - a.x) * dx + (m.pos.z - a.z) * dz) / l2, 0, 1);
      // A ladder's leg is walked at its foot, then climbed: a mine at the foot is on the way.
      const y = Math.abs(b.y - a.y) > Math.max(2, Math.sqrt(l2)) ? Math.min(a.y, b.y) : a.y + (b.y - a.y) * t;
      if (Math.abs(m.pos.y - y) > 1.5) continue;
      if (Math.hypot(a.x + dx * t - m.pos.x, a.z + dz * t - m.pos.z) < r(m) && t < bestT) {
        best = m;
        bestT = t;
      }
    }
    return best;
  }

  /**
   * An enemy's Proximity Mine on its way within about 7 m: undefined, nothing to do; a heading; or null, stand (popPlan
   * aims and fires). Round it first: along a circle outside its blast on the navmesh, else by a place off to the side
   * whose way there and on keeps out of every enemy mine's. Else it shoots it from outside its blast, with no teammate in
   * it, stepping back to there first; a teammate in it, it waits (and looks for a way round again).
   */
  private proxWay(view: BotWorldView, moveYaw: number, fighting: boolean): number | null | undefined {
    const me = view.self.pos;
    const tick = view.tick;
    const trip = (m: ProxMine) => m.reach + PLAYER.radius + 0.15;
    const next = { x: me.x + Math.sin(moveYaw) * 5, y: me.y, z: me.z + Math.cos(moveYaw) * 5 };
    // Along its route's next 7 m (or straight on, with no route).
    let m: ProxMine | null = null;
    let at = me;
    let left = 7;
    let k = this.pathIndex;
    if (k < this.path.length) {
      for (; k < this.path.length && left > 0 && !m; k++) {
        const c = this.path[k]!;
        const d = horizontalDistance(at, c);
        const end = d > left ? { x: at.x + ((c.x - at.x) * left) / d, y: at.y + ((c.y - at.y) * left) / d, z: at.z + ((c.z - at.z) * left) / d } : c;
        m = this.proxOn(view.prox!, at, end, trip);
        left -= d;
        at = c;
      }
    } else m = this.proxOn(view.prox!, me, next, trip);
    if (!m) return undefined;
    const dist = horizontalDistance(me, m.pos);
    if (dist < trip(m)) return undefined;
    const clearR = m.blast + PLAYER.radius + BLAST_MARGIN;
    const goal = this.path[this.path.length - 1];
    if (BOT_SWITCHES.mineRound && goal && !this.sidestep && !view.self.climbing && view.self.grounded !== false && (tick >= this.proxTry || this.viaSearch)) {
      const due = tick >= this.proxTry;
      if (due) this.proxTry = tick + 20;
      const round = due ? this.proxRound(view, m, clearR) : null;
      if (round) {
        this.minesRounded++;
        this.viaSearch = null;
        this.path = round;
        this.pathIndex = 1;
        return Math.atan2(round[1]!.x - me.x, round[1]!.z - me.z);
      }
      if (!fighting) {
        const via = this.proxVia(view, goal, m.id);
        // (Still looking: on with it next tick.)
        if (via === undefined) return undefined;
        if (via) {
          this.minesRounded++;
          this.mineDetour = true;
          if (via.route) {
            this.path = via.route;
            this.pathIndex = 1;
            this.sidestep = null;
            return Math.atan2(via.route[1]!.x - me.x, via.route[1]!.z - me.z);
          }
          this.sidestep = { pos: via.pos, until: tick + TICK_RATE * Math.max(8, via.there / 3), mine: true };
          this.lastPathTick = -Infinity;
          return undefined;
        }
        this.proxTry = tick + TICK_RATE;
        this.noWayRound = { id: m.id, at: { ...me }, goal: { ...goal }, tick };
      }
    }
    if (!BOT_SWITCHES.minePop || fighting || this.sidestep) return undefined;
    // Its own side's: only once it has stood there a while (hazardAhead stops it short; a teammate may take it with them).
    if (m.ours && !(this.blockedSince >= 0 && tick - this.blockedSince > TICK_RATE * OWN_MINE_WAIT)) return undefined;
    // Shot only where a finished look for a way round this mine, from about here and just now, found none. One that was
    // skipped (a fight, a ladder, in the air) or isn't finished says nothing: it looks first.
    const none = this.noWayRound;
    if (BOT_SWITCHES.mineRound && !(none && goal && none.id === m.id && tick - none.tick <= TICK_RATE * 2 && horizontalDistance(none.at, me) < 3 && Math.abs(none.at.y - me.y) < 1.5 && horizontalDistance(none.goal, goal) < 2)) return undefined;
    const eye = ownEye(view.self);
    if (!this.canPop(view, m.pos) || !view.physics.lineOfSight(eye, { x: m.pos.x, y: m.pos.y + 0.15, z: m.pos.z })) return undefined;
    if (dist < m.blast + PLAYER.radius + 0.2) {
      // Straight back, or as near to that as it can walk (a wall or a drop behind it).
      const away = Math.atan2(me.x - m.pos.x, me.z - m.pos.z);
      for (const o of STEP_BACK) {
        const back = { x: me.x + Math.sin(away + o) * 1.5, y: me.y, z: me.z + Math.cos(away + o) * 1.5 };
        if (horizontalDistance(back, m.pos) > dist + 0.3 && view.nav.walkable(me, back)) return away + o;
      }
      return undefined;
    }
    if (this.allyNear(view, m.pos.x, m.pos.y + 0.9, m.pos.z, m.blast + 0.5)) return null;
    // Once more, just before: the mines, doors and its own place may have changed since that look.
    if (BOT_SWITCHES.mineRound && goal) {
      if (!view.nav.takeSearch()) return null;
      const way = this.clearRoute(view, goal, this.agile(view), this.tall(view));
      if (way) {
        this.minesRounded++;
        this.mineDetour = true;
        this.noWayRound = null;
        this.path = way;
        this.pathIndex = 1;
        return Math.atan2(way[1]!.x - me.x, way[1]!.z - me.z);
      }
    }
    this.proxPopped++;
    this.popPlan = { id: m.id, pos: m.pos, until: tick + TICK_RATE * 3 };
    return null;
  }

  /** The route past `m` along a circle of `r` m round it, on the side it can walk (the side it took last first), or null. */
  private proxRound(view: BotWorldView, m: ProxMine, r: number): Vec3[] | null {
    const me = view.self.pos;
    // Where the route leaves the circle for good.
    let out = -1;
    for (let i = this.path.length - 1; i >= this.pathIndex; i--) {
      if (horizontalDistance(this.path[i]!, m.pos) < r) break;
      out = i;
    }
    if (out < 0) return null;
    const exit = this.path[out]!;
    const a0 = Math.atan2(me.x - m.pos.x, me.z - m.pos.z);
    const turn = angleDelta(a0, Math.atan2(exit.x - m.pos.x, exit.z - m.pos.z));
    const last = this.proxSide && this.proxSide.id === m.id && view.tick < this.proxSide.until ? this.proxSide.side : 0;
    const first = last || (turn >= 0 ? 1 : -1);
    for (const side of [first, -first]) {
      let sweep = turn * side;
      if (sweep < 0) sweep += Math.PI * 2;
      if (sweep > Math.PI * 1.35) continue;
      const pts: Vec3[] = [];
      let prev: Vec3 = { ...me };
      let ok = true;
      const steps = Math.max(1, Math.ceil(sweep / 0.6));
      for (let i = 1; i <= steps && ok; i++) {
        const a = a0 + side * (sweep * i) / steps;
        const p = view.nav.closestPoint({ x: m.pos.x + Math.sin(a) * r, y: prev.y, z: m.pos.z + Math.cos(a) * r }, { x: 0.4, y: 1.5, z: 0.4 });
        if (!p || !view.nav.walkable(prev, p) || this.proxOn(view.prox!, prev, p, (o) => o.reach + PLAYER.radius + 0.15)) ok = false;
        else {
          pts.push(p);
          prev = p;
          // Out of the circle's shadow: straight on.
          if (view.nav.walkable(p, exit) && !this.proxOn(view.prox!, p, exit, (o) => o.blast + PLAYER.radius)) break;
        }
      }
      if (!ok || !view.nav.walkable(prev, exit) || this.proxOn([m], prev, exit, (o) => o.reach + PLAYER.radius + 0.15)) continue;
      this.proxSide = { id: m.id, side, until: view.tick + TICK_RATE * 5 };
      return [{ ...me }, ...pts, ...this.path.slice(out)];
    }
    return null;
  }

  /** Whether a route keeps out of every enemy mine's blast (standing in one, out of its trigger on the way out). */
  private clearOfMines(view: BotWorldView, p: readonly Vec3[]): boolean {
    for (let i = 1; i < p.length; i++) if (this.proxOn(view.prox!, p[i - 1]!, p[i]!, (o) => (i === 1 && horizontalDistance(p[0]!, o.pos) < o.blast + PLAYER.radius ? o.reach : o.blast) + PLAYER.radius)) return false;
    return true;
  }

  /** The whole way to `to` with the ground round every enemy mine closed, if there is one clear of them all. */
  private clearRoute(view: BotWorldView, to: Vec3, agile: boolean, tall: boolean): Vec3[] | null {
    const p = view.nav.findPathClear(view.self.pos, to, view.prox!.map((m) => ({ pos: m.pos, r: m.blast + PLAYER.radius })), view.shut ?? 0, this.coverRoutes, agile, tall);
    return p && p.length > 1 && this.clearOfMines(view, p) ? p : null;
  }

  /**
   * On a longer way (mineDetour): its route again, clear of the mines. Null, and off it, when there is no such route left.
   * With the tick's searches spent it goes on along the route it has.
   */
  private keepDetour(view: BotWorldView, to: Vec3, agile: boolean, tall: boolean): Vec3[] | null {
    const me = view.self.pos;
    this.mineDetour = false;
    if (!view.prox?.length) return null;
    const plain = view.nav.findPath(me, to, 0, true, this.coverRoutes, agile, tall);
    if (plain && this.clearOfMines(view, plain)) return plain;
    const rest = [{ ...me }, ...this.path.slice(this.pathIndex)];
    const route = view.nav.takeSearch() || rest.length < 2 || !this.clearOfMines(view, rest) ? this.clearRoute(view, to, agile, tall) : rest;
    this.mineDetour = !!route;
    return route;
  }

  /**
   * A way to `goal` that keeps out of every enemy mine's blast: by a place 7 or 13 m off, or, where none of those is
   * short, the whole route with the mines' ground closed, however long; the shortest found. Null when there is none,
   * undefined while it is still looking: PROX_SEARCHES route searches a tick at most, out of the tick's budget
   * (NavWorld.takeSearch).
   */
  private proxVia(view: BotWorldView, goal: Vec3, id: number): { pos: Vec3; there: number; route?: Vec3[] } | null | undefined {
    const me = view.self.pos;
    const len = (p: readonly Vec3[]) => p.reduce((a, q, i) => (i ? a + horizontalDistance(p[i - 1]!, q) : 0), 0);
    let s = this.viaSearch;
    if (!s || s.id !== id || horizontalDistance(s.goal, goal) > 2 || view.tick - s.since > TICK_RATE) s = this.viaSearch = { id, at: { ...me }, goal: { ...goal }, since: view.tick, k: 0, best: null, there: 0, bestLen: Infinity, short: len([me, ...this.path.slice(this.pathIndex)]) * 2.5 + 12 };
    // (With the settings it then walks them with: a bot that keeps to cover, or is tall, would take another route, by the mine.)
    const agile = this.agile(view);
    const tall = this.tall(view);
    let left = PROX_SEARCHES;
    // Eight places 7 m off, then eight 13 m off if none of those is a short way.
    for (; s.k < (s.bestLen < s.short ? 8 : 16); s.k++) {
      const a = (s.k * Math.PI) / 4;
      const r = s.k < 8 ? 7 : 13;
      const p = view.nav.closestPoint({ x: s.at.x + Math.sin(a) * r, y: s.at.y, z: s.at.z + Math.cos(a) * r }, { x: 1.5, y: 2, z: 1.5 });
      if (!p) continue;
      // (A place takes two searches: there, and on from it.)
      if (left < 2 || !view.nav.takeSearch()) return undefined;
      left -= 2;
      const there = view.nav.findPath(me, p, 0, false, this.coverRoutes, agile, tall);
      if (!there || !this.clearOfMines(view, there)) continue;
      view.nav.takeSearch();
      const on = view.nav.findPath(p, goal, 0, false, this.coverRoutes, agile, tall);
      if (!on || !this.clearOfMines(view, on)) continue;
      const l = len(there) + len(on);
      if (l < s.bestLen) {
        s.bestLen = l;
        s.best = p;
        s.there = len(there);
      }
    }
    if (s.bestLen >= s.short) {
      if (left < 1 || !view.nav.takeSearch()) return undefined;
      const route = this.clearRoute(view, goal, agile, tall);
      if (route && len(route) < s.bestLen) {
        this.viaSearch = null;
        return { pos: route[1]!, there: 0, route };
      }
    }
    this.viaSearch = null;
    return s.best && { pos: s.best, there: s.there };
  }

  /**
   * The Rewind Mines it knows of (its side's, an enemy's it has seen), armed or arming, on proxWay's list. They have no
   * blast: their reach is the ground its routes keep out of, and that it shoots them from outside of.
   */
  private knownRewinds(view: BotWorldView): void {
    let more: ProxMine[] | undefined;
    for (const m of view.mines!) if (m.rewinds && (m.ours || this.knownMines.has(m.id))) (more ??= []).push({ id: m.id, pos: m.pos, reach: m.reach, blast: m.reach, ours: m.ours, rewinds: true });
    if (more) view.prox = view.prox?.length ? [...view.prox, ...more] : more;
  }

  /** Enemy Gravity Inverters and Rewind Mines it sees now (within MINE_SPOT m, a clear line to it) go on the list it steps round (knownMines). */
  private noteMines(view: BotWorldView): void {
    const mines = view.mines!;
    if (this.knownMines.size) for (const id of this.knownMines) if (!mines.some((m) => m.id === id)) this.knownMines.delete(id);
    if (this.sightedMines.size) for (const id of this.sightedMines.keys()) if (this.knownMines.has(id) || !mines.some((m) => m.id === id)) this.sightedMines.delete(id);
    const me = view.self.pos;
    const eye = ownEye(view.self);
    for (const m of mines) {
      if (m.ours || !(m.lifts || m.rewinds) || this.knownMines.has(m.id)) continue;
      const d = horizontalDistance(me, m.pos);
      if (d > MINE_SPOT || Math.abs(m.pos.y - me.y) > 4) continue;
      if (d < 2.5) this.knownMines.add(m.id);
      else if (view.physics.lineOfSight(eye, { x: m.pos.x, y: m.pos.y + 0.15, z: m.pos.z })) {
        // Fighting, it notices one a moment after it comes into sight (its eyes are on its target); otherwise at once.
        const since = this.sightedMines.get(m.id) ?? view.tick;
        this.sightedMines.set(m.id, since);
        const wait = this.targetSlot !== null ? MINE_NOTICE[this.difficulty.id] * TICK_RATE : 0;
        if (view.tick - since >= wait) this.knownMines.add(m.id);
      } else this.sightedMines.delete(m.id);
    }
  }

  /**
   * Holding a gun with rounds in it that pops the mine at `at` (a hitscan or projectile weapon, not a melee one, nor one
   * whose blast there would reach itself: a launcher). Projectile rounds pop what they fly into (Match.shootMines): the
   * Sci-fi set's Plasma Rifle among them (bots holding one stood before an Inverter until it went; docs/BOTS.md, "Mines").
   */
  private canPop(view: BotWorldView, at: Vec3): boolean {
    const held = this.heldWeapon(view);
    if (!held || held.mag <= 0 || view.reloading) return false;
    if (held.def.kind === 'hitscan') return true;
    if (held.def.kind !== 'projectile') return false;
    const splash = held.def.projectile?.splashRadius ?? 0;
    return splash <= 0 || horizontalDistance(view.self.pos, at) > splash + PLAYER.radius + POP_SPLASH_MARGIN;
  }

  /** Detect lack of progress while trying to move at `pace` (m/s, in its stance); repath and hop when stuck. */
  private checkStuck(view: BotWorldView, moving: boolean, pace: number): boolean {
    const pos = view.self.pos;
    if (!moving) {
      this.stuckCheck = null;
      this.frozenWindows = 0;
      return false;
    }
    if (!this.stuckCheck) {
      this.stuckCheck = { tick: view.tick, pos: { ...pos } };
      return false;
    }
    if (view.tick - this.stuckCheck.tick < STUCK_WINDOW_TICKS) return false;
    const low = (view.self.stance ?? 0) > 0;
    const enough = low ? Math.min(STUCK_M, Math.max(UNWEDGE_STILL_M, (pace * STUCK_LOW_SHARE * STUCK_WINDOW_TICKS) / TICK_RATE)) : STUCK_M;
    const progressed = horizontalDistance(pos, this.stuckCheck.pos) > enough || Math.abs(pos.y - this.stuckCheck.pos.y) > 0.5;
    // Not slowed but held: it pushed for the whole window and moved next to nothing.
    const held = horizontalDistance(pos, this.stuckCheck.pos) < UNWEDGE_STILL_M && Math.abs(pos.y - this.stuckCheck.pos.y) < UNWEDGE_STILL_M;
    this.frozenWindows = held ? this.frozenWindows + 1 : 0;
    this.stuckCheck = { tick: view.tick, pos: { ...pos } };
    if (progressed) return false;
    this.stuckCount++;
    const corner = this.path[this.pathIndex];
    const heading = this.goal;
    this.path = [];
    this.goal = null;
    this.lastPathTick = -Infinity;
    this.cover = null;
    // On top of a thing with its way on the floor beneath it: down first.
    const down = this.planStepDown(view, corner, heading);
    // Stuck three times in ten seconds in the same spot: whatever it is after can't be had from here. Give it up.
    const log = this.stuckLog;
    log.push({ tick: view.tick, x: pos.x, z: pos.z });
    while (log.length && view.tick - log[0]!.tick > TICK_RATE * 10) log.shift();
    if (log.length >= 3 && log.every((l) => hypot(l.x - pos.x, l.z - pos.z) < 4)) {
      log.length = 0;
      this.stuckLoops++;
      if (corner && heading && this.state !== 'engage') this.closePlace(view, corner, heading);
      // Sent somewhere (a mode goal: nothing to give up), or after anything else: a few steps aside first, round
      // what's in the way that the navmesh doesn't know of (a vehicle parked on the route, a crowd in a doorway).
      // Before, a bot walking into a parked dropship on Fernwood Moon jumped and walked into it again for minutes.
      if (!down) this.planSidestep(view);
      if (this.roamGoal) this.avoid = { pos: { ...this.roamGoal }, until: view.tick + TICK_RATE * 20 };
      // A pickup it was after: off its list for a good while (the 2 s pickup check would send it straight back).
      if (this.roamGoal) this.losePickup(view, this.roamGoal);
      this.roamGoal = null;
      this.via = null;
      this.heard = null;
      if (this.state === 'chase') this.lastKnown = null;
      if (this.post) {
        this.post.board.unreachable(this.post.spot, this.slot, view.tick, TICK_RATE * 120);
        this.post = null;
        this.nextPost = view.tick + TICK_RATE * 5;
      }
    }
    // Held for two windows in a row: a new route and a hop haven't moved it, nor would they (the route's next corner is
    // the way it is held from). It backs off the way it can move first.
    if (this.frozenWindows >= UNWEDGE_WINDOWS && !this.unwedge) this.planUnwedge(view);
    return true;
  }

  /**
   * Held where it stands while it pushes (a body resting on a slab's side edge can't move toward the slab, up it or
   * jump from it; only away): straight ways to try, the way back from its push first, then turning out from that a
   * quarter at a time to each side. Nothing is asked of the navmesh or physics here; each way is given
   * UNWEDGE_TRY_TICKS to move it (unwedgeYaw).
   */
  private planUnwedge(view: BotWorldView): void {
    const me = view.self.pos;
    // The way it has been pushing (its eased move, in world space), else the way it faces.
    const push = hypot(this.moveX, this.moveZ) > 0.05 ? Math.atan2(this.moveX, this.moveZ) : this.yaw;
    const yaws = [0, 1, -1, 2, -2, 3, -3].map((k) => push + Math.PI + (k * Math.PI) / 4);
    this.unwedge = { from: { ...me }, yaws, i: 0, tryAt: view.tick, tryPos: { ...me }, until: view.tick + yaws.length * UNWEDGE_TRY_TICKS + TICK_RATE };
    this.frozenWindows = 0;
  }

  /** The way to move while backing off a place it was held (planUnwedge), or null when it isn't (or is off it now). */
  private unwedgeYaw(view: BotWorldView, tick: number): number | null {
    const u = this.unwedge;
    if (!u) return null;
    const me = view.self.pos;
    // This way hasn't moved it in its time: the next one.
    if (tick - u.tryAt >= UNWEDGE_TRY_TICKS) {
      if (horizontalDistance(me, u.tryPos) < 0.1 && Math.abs(me.y - u.tryPos.y) < 0.1) u.i++;
      u.tryAt = tick;
      u.tryPos = { ...me };
    }
    const off = horizontalDistance(me, u.from) > UNWEDGE_CLEAR_M || Math.abs(me.y - u.from.y) > 0.6;
    if (off || u.i >= u.yaws.length || tick >= u.until) {
      // Off it (or out of ways to try): its route is planned again from here.
      this.unwedge = null;
      this.path = [];
      this.goal = null;
      this.lastPathTick = -Infinity;
      this.sidestep = null;
      return null;
    }
    return u.yaws[u.i]!;
  }

  /** The floor that gives way (view.giveWay) under a body standing at `p`, as Scenario.stepBlocks finds one stepped on. */
  /**
   * A hole where a floor that gives way was (view.holes) within HOLE_AHEAD m along `yaw`, with no ground under it to
   * stand on (another floor below, within a step down): a step that way would fall. A couple of rays, only beside one.
   */
  holeAhead(view: BotWorldView, yaw: number): boolean {
    const me = view.self.pos;
    for (const d of HOLE_AHEAD) if (this.holeAt(view, me.x + Math.sin(yaw) * d, me.z + Math.cos(yaw) * d, me.y)) return true;
    return false;
  }

  /**
   * Nothing under the way along `yaw` at one of `at` (m) but a fall out of the world, or, with fall damage on, one that
   * hurts, or a floor under lava. A lower floor it would land on unhurt is no edge. A ray down each.
   */
  private edgeAhead(view: BotWorldView, yaw: number, at: readonly number[]): boolean {
    const fall = view.fall;
    if (!fall) return false;
    const me = view.self.pos;
    const drop = fall.damage ? Math.min(me.y - fall.killY, FALL_HURTS / Math.max(0.05, fall.gravity)) : me.y - fall.killY;
    if (drop <= 0) return false;
    for (const d of at) {
      const from = { x: me.x + Math.sin(yaw) * d, y: me.y + 0.5, z: me.z + Math.cos(yaw) * d };
      const down = view.physics.raycastHit(from, { x: 0, y: -1, z: 0 }, drop + 0.5);
      if (down === null || view.burnsAt?.({ x: from.x, y: from.y - down.dist, z: from.z })) return true;
    }
    return false;
  }

  /**
   * A step along `yaw` off sound ground onto a floor under lava, or (`dry`) into water out of its depth: the way nearest
   * to it that keeps off it (its own when that does), or null for none. For one burning already any way is right: the
   * shortest out.
   */
  private offLiquid(view: BotWorldView, yaw: number, dry: boolean): number | null {
    const burns = view.burnsAt;
    const me = view.self.pos;
    if (burns?.(me)) return yaw;
    const ahead = (a: number) =>
      (dry && this.deepAhead(view, a)) ||
      (!!burns && HOLE_AHEAD.some((d) => {
        const from = { x: me.x + Math.sin(a) * d, y: me.y + 0.5, z: me.z + Math.cos(a) * d };
        const down = view.physics.raycastHit(from, { x: 0, y: -1, z: 0 }, LAVA_LOOK);
        return down !== null && burns({ x: from.x, y: from.y - down.dist, z: from.z });
      }));
    for (const turn of RUN_TURNS) if (!ahead(yaw + turn)) return yaw + turn;
    return null;
  }

  /** The way to run for one that runs clear along `yaw` (a dodge): that way, or the nearest to it that doesn't lead off an edge; null: none. */
  private runClear(view: BotWorldView, yaw: number): number | null {
    for (const turn of RUN_TURNS) if (!this.edgeAhead(view, yaw + turn, RUN_AHEAD)) return yaw + turn;
    return null;
  }

  /** Whether the straight way from `a` to `b` goes over a hole (holeAt), looked at every half metre. */
  private holeOnWay(view: BotWorldView, a: Vec3, b: Vec3): boolean {
    const n = Math.max(1, Math.ceil(horizontalDistance(a, b) / 0.5));
    for (let i = 1; i <= n; i++) if (this.holeAt(view, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, a.y)) return true;
    return false;
  }


  /**
   * Whether (x, z) at the height of feet at `y` is over a hole (view.holes), or within HOLE_MARGIN of one (a body's
   * width: its corner), with nothing to stand on within a metre under it.
   */
  private holeAt(view: BotWorldView, x: number, z: number, y: number): boolean {
    const list = view.holes;
    if (!list) return false;
    for (const b of list) {
      const top = b.center.y + b.half.y;
      if (y < top - 0.6 || y > top + 0.8) continue;
      const dx = x - b.center.x;
      const dz = z - b.center.z;
      const c = Math.cos(b.yaw);
      const sn = Math.sin(b.yaw);
      if (Math.abs(dx * c - dz * sn) > b.half.x + HOLE_MARGIN || Math.abs(dx * sn + dz * c) > b.half.z + HOLE_MARGIN) continue;
      return view.physics.raycastHit({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 }, 1.5) === null;
    }
    return false;
  }

  private giveWayUnder(view: BotWorldView, p: Vec3): GiveWayFloor | undefined {
    const list = view.giveWay;
    if (!list) return undefined;
    for (const f of list) {
      const b = f.box;
      const top = b.center.y + b.half.y;
      if (p.y < top - 0.2 || p.y > top + 0.4) continue;
      const dx = p.x - b.center.x;
      const dz = p.z - b.center.z;
      const c = Math.cos(b.yaw);
      const sn = Math.sin(b.yaw);
      if (Math.abs(dx * c - dz * sn) <= b.half.x + 0.3 && Math.abs(dx * sn + dz * c) <= b.half.z + 0.3) return f;
    }
    return undefined;
  }

  /**
   * On a floor that gives way when stood on (view.giveWay: a crumbling slab, a trapdoor), a bot doesn't stand: crossing
   * it along its route it carries on at full pace (`cross`); otherwise (a fight, a hold, its goal there, no route) it
   * steps off it to sound ground (`yaw`: the nearest place a few metres off that isn't such a floor, on the ground and
   * walked to straight), or failing that to another such floor nobody has stepped on. Off one, it doesn't step onto
   * one that is going already (`yaw` null: it waits). Null otherwise. (Sky Islands: 210
   * of 483 falls in four matches were bots standing still on a bridge's slab when it went.)
   */
  private offGiveWay(view: BotWorldView, moveYaw: number | null): { yaw: number | null; cross: boolean } | null {
    const me = view.self.pos;
    const under = this.giveWayUnder(view, me);
    const tick = view.tick;
    if (!under) {
      this.stepOff = null;
      this.onGiveWay = null;
      // Not onto one that is going already (stepped on: it falls in under a second): it waits for it to go, and its
      // route then keeps off where it was (NavWorld.setGone).
      if (moveYaw !== null && view.giveWay) {
        const ahead = { x: me.x + Math.sin(moveYaw) * 0.8, y: me.y, z: me.z + Math.cos(moveYaw) * 0.8 };
        if (this.giveWayUnder(view, ahead)?.goesAt != null) return { yaw: null, cross: false };
      }
      return null;
    }
    // (The same floor: its box, which stays; the list is made afresh each tick.)
    if (this.onGiveWay?.floor.box !== under.box) this.onGiveWay = { floor: under, since: tick };
    const s = this.stepOff;
    // On another floor than the one it was stepping off, or there: it looks again.
    if (s && (s.from.box !== under.box || tick >= s.until || horizontalDistance(me, s.to) < 0.3)) this.stepOff = null;
    if (!this.stepOff) {
      // Crossing it: a route on, its next corner well ahead, for as long as getting across takes at a run (a bot going
      // back and forth on it with no way on isn't crossing it), and while it stands.
      const next = this.path.length >= 2 && this.pathIndex < this.path.length ? this.path[this.pathIndex]! : null;
      const time = tick - this.onGiveWay.since < GIVE_WAY_CROSS_TICKS && (under.goesAt === null || under.goesAt - tick > GIVE_WAY_CROSS_TICKS);
      if (time && moveYaw !== null && next && horizontalDistance(me, next) > 1.5) return { yaw: moveYaw, cross: true };
      const to = this.stepOffTo(view, under, moveYaw);
      if (!to) return null;
      this.stepOff = { from: under, to, until: tick + TICK_RATE * 2 };
    }
    const to = this.stepOff.to;
    return { yaw: Math.atan2(to.x - me.x, to.z - me.z), cross: false };
  }

  /** Where to step off the floor `under` (offGiveWay): sound ground first, nearest first, then nearest the way it means to go. */
  private stepOffTo(view: BotWorldView, under: GiveWayFloor, moveYaw: number | null): Vec3 | null {
    const me = view.self.pos;
    const clear = this.walkClear(view);
    let best: { at: Vec3; score: number } | null = null;
    for (const r of [1.5, 2.5, 4, 6]) {
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8;
        const x = me.x + Math.sin(a) * r;
        const z = me.z + Math.cos(a) * r;
        // The ground there: within a step up or a short drop.
        const hit = view.physics.raycastHit({ x, y: me.y + 0.6, z }, { x: 0, y: -1, z: 0 }, 2.1);
        if (!hit) continue;
        const at = { x, y: me.y + 0.6 - hit.dist, z };
        const f = this.giveWayUnder(view, at);
        // Not this floor, nor one that is already going.
        if (f?.box === under.box || (f && f.goesAt !== null)) continue;
        if (!clear(me, at)) continue;
        // Nor beyond a hole (a slab gone next to it): the way there is straight, half a metre at a time.
        if (view.holes && this.holeOnWay(view, me, at)) continue;
        const turn = moveYaw === null ? 0 : Math.abs(angleDelta(moveYaw, a));
        // Sound ground first; with a way it means to go, the way on first (a bridge of such floors is crossed slab by slab).
        const score = r + (f ? (moveYaw === null ? 10 : 2) : 0) + turn * (moveYaw === null ? 0.5 : 2);
        if (!best || score < best.score) best = { at, score };
      }
      if (best && best.score < r + 2) break;
    }
    return best?.at ?? null;
  }
}

const key = (p: Vec3): string => `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`;

/** The same door (or wall): boxes that match to a couple of centimetres. */
const sameBox = (a: Aabb, b: Aabb): boolean => Math.abs(a.min.x - b.min.x) + Math.abs(a.min.z - b.min.z) + Math.abs(a.max.x - b.max.x) + Math.abs(a.max.z - b.max.z) + Math.abs(a.min.y - b.min.y) < 0.05;

export interface WeaponChoiceContext {
  /** Distance to the target (or to where it was last seen). */
  dist: number;
  target: CombatantView | undefined;
  /** This is the weapon in hand. */
  held: boolean;
  /** Another owned weapon can fire right now (melee, or rounds in its magazine). */
  loadedElsewhere: boolean;
  profile: BotProfile;
  /** The target is in a vehicle: launchers first, knives last. */
  vehicle?: boolean;
  /** This weapon's blast of force would put the target over an edge or into a hazard (shoveOutcome). */
  shove?: boolean;
}

/**
 * How much a bot wants to fight with this weapon now: its desirability and
 * range band, nudged by personality, minus splash danger up close, scarce
 * ammo (the last rockets are kept for a target worth them) and a magazine
 * about to run dry in a close fight. -Infinity when it can't fire at all.
 */
/** How far (m) bots fire a melee weapon's barrel: well inside its falloff, where most of the pattern still lands. */
export function barrelReach(alt: AltFire): number {
  return Math.min(alt.range ?? 10, (alt.falloff?.end ?? 16) * 0.45);
}

/** How far a bot throws its spear (m): the throw drops 9 m/s², so past this it mostly misses. */
const SPEAR_THROW_REACH = 22;
/** weaponScore's bonus for a blast of force that would put the target over an edge or into a hazard. */
const SHOVE_BONUS = 1.5;

/** weaponScore's weight on how much faster than the benchmark guns a gun kills at the distance (weaponBands.ts ttkEdge). */
const EDGE_WEIGHT = 0.4;

export function weaponScore(w: InventoryView, c: WeaponChoiceContext): number {
  const { def } = w;
  const rounds = w.mag + w.reserve;
  if (def.magazine > 0 && rounds <= 0) return -Infinity;
  const { dist, target, profile } = c;
  // Its band: where the gun was measured to kill in good time (weaponBands.ts), not a hand-set guess.
  const [lo, reach] = botBand(def);
  // A melee weapon with a loaded barrel (the Battle Axe) also fights a few steps beyond its reach.
  const barrel = def.kind === 'melee' && def.alt?.kind === 'hitscan' && (w.alt ?? 0) >= def.alt.cost ? def.alt : null;
  const hi = barrel ? Math.max(reach, barrelReach(barrel)) : reach;
  let score = def.botDesirability + (dist >= lo && dist <= hi ? 0.6 : -Math.min(dist < lo ? lo - dist : dist - hi, 20) * 0.03);
  // And how it kills at this distance against what others carry (measured): a shotgun over a Precision Rifle at arm's
  // length, though both can kill there.
  // A switch in a close fight (as below, under 15 m) pays the gun's draw first; further off there is time to draw.
  score += EDGE_WEIGHT * ttkEdge(def.id, dist, !!c.held || dist >= 15);
  if (def.projectile && dist < def.projectile.splashRadius + 1) score -= 1.5 * (profile.selfPreservation / 100);
  if (profile.tags.includes('EXPLOSIVES_FAN') && def.projectile) score += 0.4;
  if (def.kind === 'melee') score += (profile.meleePreference / 100) * 0.5;
  // A target in a vehicle: a launcher (from outside its own blast), never a knife.
  if (c.vehicle) {
    if (antiVehicle(def) && !(def.projectile && dist < def.projectile.splashRadius + 1)) score += ANTI_VEHICLE_BONUS;
    else if (def.kind === 'melee') score -= 1;
  }
  if (profile.weaponPreferences.includes(def.id)) score += 0.25;
  if (c.shove) score += SHOVE_BONUS;
  if (def.magazine > 0) {
    // Scarce ammo (under two magazines', or a third of a full load's, worth left): worth less, and wasted on a target that's nearly dead anyway.
    const scarcity = Math.max(0, 1 - rounds / Math.max(def.magazine * 2, def.reserveMax / 3));
    score -= scarcity * def.botDesirability * 0.5;
    // (A vehicle's driver being nearly dead doesn't make the vehicle any softer.)
    if (target && !c.vehicle && target.health + target.armor <= 35) score -= scarcity * def.botDesirability * 0.6;
    if (target && dist < 15 && c.loadedElsewhere) {
      // Empty magazine with an enemy close: switching is faster than reloading.
      if (w.mag === 0) score -= 0.5;
      // Nearly empty (two shots or so) on a gun with a real magazine: draw the next gun before it clicks dry.
      else if (def.magazine >= 6 && w.mag <= Math.max(1, Math.floor(def.magazine * 0.1))) score -= 0.3;
    }
  }
  // Avoid dithering between near-equal choices.
  if (c.held) score += 0.15;
  return score;
}

/**
 * A pickup the bot really needs (fix 4: worth a trip past its reach, and one teammates already go for when close):
 * health at half or less, a real gun when it has only a sidearm (or nothing loaded), rounds or a fresh gun for a weapon
 * gone dry (pickupNeed 0.9 and up), a power-up. `need` is pickupNeed's; `bestOwned` its best loaded gun's desirability.
 */
export function pickupUrgent(e: ItemEffect, need: number, me: CombatantView, bestOwned: number): boolean {
  if (need <= 0) return false;
  if (e.kind === 'health') return me.health <= PLAYER.maxHealth * 0.5;
  if (e.kind === 'weapon') return bestOwned <= SIDEARM || need >= 1.2;
  if (e.kind === 'powerup') return true;
  return e.kind === 'ammo' && need >= 0.9;
}

/**
 * The guns a bot is short of rounds for: under a third of their reserve. A sidearm only while it carries no better gun
 * with rounds: everybody starts with a quarter of the pistol's, and bots stopped at every box for it, a full rifle in hand.
 */
function shortGuns(inventory: readonly InventoryView[]): InventoryView[] {
  const better = bestLoadedGun(inventory) > SIDEARM;
  return inventory.filter((w) => w.def.magazine > 0 && w.reserve < w.def.reserveMax / 3 && !(better && w.def.botDesirability <= SIDEARM));
}

/** The best loaded gun's desirability (0 with none; a blade is no gun). */
const bestLoadedGun = (inventory: readonly InventoryView[]): number => inventory.reduce((n, w) => (w.def.magazine > 0 && w.mag + w.reserve > 0 ? Math.max(n, w.def.botDesirability) : n), 0);

/** On its last magazines: no gun it carries has a round in reserve. */
const nothingToLoad = (inventory: readonly InventoryView[]): boolean => inventory.some((w) => w.def.magazine > 0 && w.def.reserveMax > 0) && inventory.every((w) => w.def.magazine <= 0 || w.reserve === 0);

/**
 * How badly a bot needs a pickup (0: not at all): health and armor by what's
 * missing, a weapon it lacks or has run dry, ammo only when it fits a weapon
 * running low (a box fits all), grenades when it has few.
 */
export function pickupNeed(e: ItemEffect, me: CombatantView, inventory: readonly InventoryView[], owned: ReadonlyMap<string, InventoryView>, throwables: number, throwable: ThrowableKind | null): number {
  if (e.kind === 'health') return (100 - me.health) / 60;
  if (e.kind === 'armor') return (100 - me.armor) / 100;
  // Power-ups: always worth a detour; Regen most when hurt.
  if (e.kind === 'powerup') return e.powerup === 'regen' ? 0.35 + Math.max(0, 100 - me.health) / 80 : 1;
  if (e.kind === 'weapon') {
    const w = owned.get(e.weapon);
    // Arena discs lie where they land: worth fetching whenever the hand isn't full.
    if (w?.def.projectile?.disc && w.mag < w.def.magazine) return w.mag === 0 ? 1.2 : 0.5;
    return !w ? 1 : w.def.magazine > 0 && w.mag === 0 && w.reserve === 0 ? 1.2 : w.reserve < w.def.reserveMax / 3 ? 0.4 : 0;
  }
  if (e.kind === 'ammo') {
    const low = shortGuns(inventory).filter((w) => !e.ammo || w.def.ammo === e.ammo);
    // (A gun gone dry; or nothing left to load for any gun it carries. At 0.6 a bot of middling greed walked past a box
    // 7 m off with its last magazine in, and wandered until chance took it nearer: SMALL-BODY-AMMO.)
    return low.length ? (nothingToLoad(inventory) || low.some((w) => w.mag + w.reserve === 0) ? 0.9 : 0.6) : 0;
  }
  if (e.kind === 'throwable') return throwables === 0 ? 0.5 : throwable === e.throwable && throwables < 2 ? 0.3 : 0;
  // Power discs (Disc Arena), for disc throwers.
  if (e.kind === 'disc') return inventory.some((w) => w.def.projectile?.disc) ? 0.8 : 0;
  return 0;
}

/**
 * Whether a grenade is worth throwing: the last one is kept for when the bot is
 * pinned by an enemy in sight, unless it plays recklessly (low tactical sense).
 */
/** The best weapon a bot carries that still has rounds, by desirability (0 with nothing). */
export function bestLoadedDesirability(inventory: readonly InventoryView[]): number {
  let best = 0;
  for (const w of inventory) if (w.def.magazine <= 0 || w.mag + w.reserve > 0) best = Math.max(best, w.def.botDesirability);
  return best;
}

export function grenadeWorthIt(count: number, enemyInSight: boolean, tactical: number): boolean {
  if (count <= 0) return false;
  return count > 1 || enemyInSight || tactical < 0.3;
}

function farthest(points: readonly Vec3[], from: Vec3): Vec3 | undefined {
  let best: Vec3 | undefined;
  let bestD = -1;
  for (const p of points) {
    const d = horizontalDistance(p, from) + Math.abs(p.y - from.y);
    if (d > bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Of the side's trip ending nearest `goal` (within 40 m), the corridor that costs least now (teamBrain.ts prices: its
 * length with the teammates on it, and the deaths and sightings near it), with a little of the bot's own taste (up to
 * ×1.3): null when no trip ends there.
 */
/**
 * Switches for measuring with and without (tests; bot-report's and tools/bots/trace.ts's BOT_OFF=sideCorridors,hulls):
 * side lanes by a corridor of the side's trip (sideCorridor; off: laneWaypoint, as before), walking round still hulls
 * (pastHulls), Fireteams' CTF squad roles (squadDefend: the smallest of 4+ squads defends; off: Part 2's
 * fit-in-the-defenders rule), and the 2026-12-11 review's fixes 4 (pickupClaims: claims and reach), 5 (sniperStay: staying while it pays), 9 (engageKeep) and 10 (fightRead: bots read the fight), and fix 4's follow-up
 * (quietHunt: a squad on the enemy's side with no contact there looks for them elsewhere, director.ts ENEMY_SIDE_NEAR),
 * the senses (2026-12-12, notice.ts): darkness (light.ts), quietGuns (LOUD) and glass (THROUGH_GLASS, sight and hearing),
 * and the core-feel pass's three (docs/BOTS.md, "How bots feel"): travelRun (running between fights), holdTarget (a
 * contact kept through a moment out of sight, and the chest ray) and longShots (taps past the gun's reach).
 * NPCs only: npcCloseIn (no cover for a fight at range out of the held gun's reach) and npcFewShells (a gun of two or
 * three shells is low only when empty): docs/BOTS.md, "NPCs and cover".
 * Proximity Mines (docs/BOTS.md, "Past Proximity Mines"): minePass (its own side's are no hazard), and with it mineRound
 * and minePop (an enemy's gone round, or shot from outside its blast; both off: it stops at it).
 * postView: vantage spots watched the way, and from the height, a body its size sees something (postView.ts).
 */
export const BOT_SWITCHES = { sideCorridors: true, hulls: true, squadDefend: true, roundCorners: true, pickupClaims: true, engageKeep: true, sniperStay: true, fightRead: true, quietHunt: true, gunCache: true, moreChoices: true, darkness: true, quietGuns: true, glass: true, travelRun: true, holdTarget: true, longShots: true, npcCloseIn: true, npcFewShells: true, minePass: true, mineRound: true, minePop: true, edges: true, postView: true };

/**
 * A corridor (not the shortest) of the side's trip to `goal` whose via lies on `side` of the way from `me` (-1 left,
 * +1 right, as laneWaypoint) and between the two; the cheapest by the team brain's price. Null when none.
 */
export function sideCorridor(trips: readonly PricedTrip[] | undefined, me: Vec3, goal: Vec3, side: number): Corridor | null {
  if (!trips?.length) return null;
  let best: PricedTrip | null = null;
  let bestD = 40;
  for (const t of trips) {
    const d = horizontalDistance(t.trip.to, goal);
    if (d < bestD && t.trip.corridors.length > 1) {
      bestD = d;
      best = t;
    }
  }
  if (!best) return null;
  const dx = goal.x - me.x;
  const dz = goal.z - me.z;
  const D = Math.hypot(dx, dz);
  if (D < 1) return null;
  let pick: Corridor | null = null;
  let low = Infinity;
  best.trip.corridors.forEach((c, k) => {
    const v = c.via;
    if (k === 0 || !v) return;
    const rx = v.x - me.x;
    const rz = v.z - me.z;
    const along = (rx * dx + rz * dz) / (D * D);
    // (laneWaypoint's side: `rx uz - rz ux`, + for lane +1.)
    const off = (rx * dz - rz * dx) / D;
    if (along < 0.1 || along > 0.9 || off * side < 4) return;
    const cost = best!.cost[k] ?? c.length;
    if (cost < low) {
      low = cost;
      pick = c;
    }
  });
  return pick;
}

function cheapestRoute(trips: readonly PricedTrip[], goal: Vec3, rng: () => number, flank = false): Corridor | null {
  let best: PricedTrip | null = null;
  let bestD = 40;
  for (const t of trips) {
    const d = horizontalDistance(t.trip.to, goal);
    if (d < bestD && t.trip.corridors.length) {
      bestD = d;
      best = t;
    }
  }
  if (!best) return null;
  let pick: Corridor | null = null;
  let low = Infinity;
  // (A flanker: the main way, the cheapest by price alone, left out where there is another within twice its price.)
  let main = -1;
  if (flank && best.trip.corridors.length > 1) {
    let m = Infinity;
    best.cost.forEach((c, k) => {
      if (c < m) {
        m = c;
        main = k;
      }
    });
    if (!best.cost.some((c, k) => k !== main && c <= m * 2)) main = -1;
  }
  best.trip.corridors.forEach((c, k) => {
    const cost = best!.cost[k]! * (1 + rng() * 0.3);
    if (k !== main && cost < low) {
      low = cost;
      pick = c;
    }
  });
  return pick;
}

/** A goal a sniper may hold a spot over (OrderGoal): one to hold (a CTF defender's flag, a hill), not one to get to. */
function holdsPost(g: OrderGoal): boolean {
  return !g.run && !g.order && !g.push && !g.squad;
}

/** How squarely `t` faces `at` (1: looking straight at it; 0: sideways; below: away). */
function facingOf(t: CombatantView, at: Vec3): number {
  const dx = at.x - t.pos.x;
  const dz = at.z - t.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  return (Math.sin(t.yaw) * dx + Math.cos(t.yaw) * dz) / d;
}

/** The nearest of `points` to `from` (null: none). */
function nearestOf(points: readonly Vec3[] | null | undefined, from: Vec3): Vec3 | null {
  let best: Vec3 | null = null;
  let bestD = Infinity;
  for (const p of points ?? []) {
    const d = horizontalDistance(p, from);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Arena hopping: the seconds (least, most) until the next hop, or null for no
 * hop now. `always` is the Arena match style (constant bunny-hopping while
 * strafing or running); otherwise an ARENA character on the Mixed style hops
 * only in a fight (a target, or under fire), while it strafes, and less often.
 */
export function arenaHop(always: boolean, fighting: boolean, strafing: boolean, running: boolean): [number, number] | null {
  if (always) return strafing || running ? [0.5, 1.1] : null;
  return fighting && strafing ? [1.3, 2.4] : null;
}

/** The route with its last `d` metres cut off (where a vehicle stops short of a solid goal); its start kept. */
function trimRouteEnd(path: readonly Vec3[], d: number): Vec3[] {
  const out = [...path];
  let left = d;
  while (out.length >= 2 && left > 0) {
    const a = out[out.length - 2]!;
    const b = out[out.length - 1]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (len > left) {
      const k = (len - left) / len;
      out[out.length - 1] = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
      return out;
    }
    left -= len;
    out.pop();
  }
  return out;
}

/** Whether the straight way from `a` to `b` leads through the disc `j`, at about its height. */
function crosses(a: Vec3, b: Vec3, j: Disc): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = clamp(((j.pos.x - a.x) * dx + (j.pos.z - a.z) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1);
  return Math.hypot(a.x + dx * t - j.pos.x, a.z + dz * t - j.pos.z) < j.r && Math.abs(a.y + (b.y - a.y) * t - j.pos.y) < 2;
}

/** Which doors are shut to the bot now, and how many buttons would open one. */
function doorsNow(view: BotWorldView): string {
  return `${view.shut ?? 0}:${view.blockers?.length ?? 0}:${view.doorButtons?.length ?? 0}`;
}
