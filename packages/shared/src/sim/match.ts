import { cachedWallSections } from './breakWalls.ts';
import type RAPIER from '@dimforge/rapier3d-compat';
import { simProfile } from './profile.ts';
import { BOT_SWITCHES, BotBrain, type BotWorldView, type CombatantView, type InventoryView, type MineView, type MountView, type WailView, type NoiseView, type OrderGoal, type PickupView, type ProxMine, type SeatView, type StepView } from '../bots/brain.ts';
import { STEPS, SHOT_HEARD, gunLoudness } from '../bots/notice.ts';
import { LightField } from '../bots/light.ts';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, ProfileDealer, profileFor, type BotDifficulty, type BotProfile, type BotStyle } from '../bots/profile.ts';
import { botSetInUse, mapBotSet, type BotEntry, type BotSet } from './botSet.ts';
import { SightCache } from '../bots/sight.ts';
import { ViewGrid } from '../bots/grid.ts';
import { BotDirector, CLUSTER_MIN_PLAYERS, ROLE_MIN_BOTS, assignRoles, leadAbility, type DirectorMember } from '../bots/director.ts';
import { Fireteams, REFUSALS, SQUAD_SPACINGS, checkOrder, squadHalf, squadSnapshot, fireteamMode, memberGoal, orderFromSay, ORDER_KINDS, type SquadNote, type OrderKind } from './fireteams.ts';
import type { TeamBrain } from '../bots/teamBrain.ts';
import { regionLayout } from '../bots/regions.ts';
import { VantageBoard, vantageFor } from '../bots/vantage.ts';
import { hintSpots, withHintSpots } from '../bots/hints.ts';
import { BotDebugCollector, type BotDebugFrame } from '../bots/debugView.ts';
import { mapBotHints } from '../map/botHints.ts';
import { CatchFloor, GAP_ON_FEET, GAP_OVER_LYING } from './catchFloor.ts';
import { buildMapGeometry, mapKillY, mapTerrainMesh, type WorldBox } from '../map/geometry.ts';
import { EncounterEntity as EncounterSchema, NPC_ROLES, PLAYERS_FACTION, type EncounterEntity, type Faction, type MapDocument, type NpcRole, type PickupEntity } from '../map/schema.ts';
import { add, clamp, createRng, distance, dot, horizontalDistance, lookAngles, normalize, scale, sub, viewDirection, type Vec3, hypot } from '../math.ts';
import {
  MOUNT_BURN_FRACTION, MOUNT_BURN_SECONDS, MOUNT_FLAG_ALIVE, MOUNT_FLAG_ARC, MOUNT_FLAG_BURNING, MOUNT_FLAG_CHARGING, MOUNT_FLAG_OFF, MOUNT_FLAG_WRECK, MOUNT_WRECK_FADE_SECONDS, MOUNT_WRECK_SECONDS, VEHICLE_DAMAGE_SCALE,
  airCraftDef, BUILT_MOUNT_BASE, enterReach, FLOAT, MOUNT_DEFS, footprintGap, getMountDef, mountMass, mountToWorld, type MountDef, type SeatDef, type SeatRole, ammoRefillTicks, ammoRefilledBy, armourScale, firingSeat, sealedMount, type MountHit,
  landingDamage, lookSteer,
} from './mounts.ts';
import { airRoute, botDropIndex, canDrop, dropArea, dropIndex, dropOffsets, dropPlan, dropStretchEnds, dropTarget, routePose, shouldJump, ticksToRouteEnd, type AirRoute, type DropPlan } from './airplane.ts';
import { CHUTE, heightAboveGround } from './parachute.ts';
import type { NavWorld } from '../nav/index.ts';
import { buildMapNav, loadMapNav, type PrebuiltNav } from './mapNav.ts';
import {
  POWERUP_BOTTOMLESS_BIT,
  POWERUP_DAMAGE_BIT,
  POWERUP_MOON_BIT,
  POWERUP_OVERDRIVE_BIT,
  POWERUP_RAPID_BIT,
  POWERUP_REGEN_BIT,
  POWERUP_SPEED_BIT,
  POWERUP_VAMPIRE_BIT,
  FX_PHANTOM,
  STATUS_BURN,
  FX_JACKPOT,
  FX_PROTECTED,
  STATUS_CHILL,
  FX_JET,
  FX_SWIM,
  STATUS_FROZEN,
  STATUS_POISON,
  STATUS_SLOW,
  type GameEvent,
  type RoundWinWhy,
  type MatchPhase,
  type NpcSnapshot,
  type PlayerSnapshot,
  type PrivateState,
  type RosterEntry,
  type ScoreEntry,
  type ServerMessage,
  type Tuple3,
  type ZoneSnapshot,
  type MountSnapshot,
  type CoverSnapshot,
  type IceSnapshot,
  type TeamState,
  RECAP_SECONDS,
  RESPAWN_KEY_CALM_SECONDS,
} from '../protocol.ts';
import { MAX_PLAYER_SLOTS, PLAYER, STANCES, TICK_DT, TICK_RATE, stanceFor, type Stance } from './constants.ts';
import { CORE_WEAPONS } from '../content/weapons.generated.ts';
import { chosenOptic, cleanOpticChoices, magnifiedOptic, sameOpticChoices, type OpticChoices } from './opticChoice.ts';
import { attachmentMods, bracedMods, fittedWeapon } from './attachments.ts';
import type { AttachmentMods } from '../content/attachments.generated.ts';

/** No attachments: nothing changes. */
const NO_MODS: AttachmentMods = Object.freeze({});
import { SHIELD_ZONE, lastHit, shapesFor, type LookHitbox, type ShieldShape } from './hitbox.ts';
import { lookHitbox, npcHitbox } from './lookHitbox.ts';
import { classStats, matchStats, type CharacterStats } from './characterStats.ts';
import { charactersTaken, freeLook, givesWay, mayWear, type LookPick, type Wearer } from './oneOfEach.ts';
import { randomLook } from './randomLooks.ts';
import { RouletteDirector } from './roulette.ts';
import { RESOURCE_BUDGETS } from '../map/budgets.ts';
import { ARMOR_ABSORB, DAMAGE_BOOST, MAX_ARMOR, PICKUP_RADIUS, SPEED_BOOST, STREAK_REWARDS, getItem, type ItemDefinition } from './items.ts';
import {
  MOON_GRAVITY, MOON_JUMP, OVERDRIVE_SPEED, OVERDRIVE_DAMAGE, OVERDRIVE_KNOCK_EVERY_TICKS, OVERDRIVE_LIFT, OVERDRIVE_PUSH, OVERDRIVE_WEAPON, PHANTOM_REVEAL_TICKS, RAPID_RELOAD, REGEN_PER_TICK, VAMPIRE_SHARE,
  fillMagazine, noPowers, powersWire, rapidFireRate, rapidSteps, tickPowers, type PowerTicks,
} from './powerups.ts';
import { dealOpening, dealPickup, pickupsNear, rollPickup, rollVaried } from './pickupRoll.ts';
import { AMMO_BOX_HALF, AMMO_BOX_ITEM, AMMO_BOX_REACH, AMMO_BOX_WAIT, BOT_RESUPPLY_REACH, COOK_OFF, DEPLOYED_BOX, PLACED_BOX, cookOff, isAmmoBoxPickup, resupplyLoadout, resupplyPoint, resupplyReach } from './resupply.ts';
import { thematicLoadout, withThematic } from './characterLoadouts.ts';
import { SHIELD_BLAST_WEAR, SHIELD_CRACKED, SHIELD_FALLBACK, SHIELD_RAISE_MOVE, SHIELD_SPLINTERED, offhandShield, raisableShield, shieldGuard, sideShield } from './offhand.ts';
import { rayShield, shieldShape } from './shieldShape.ts';
import { setAllowsDrop, setLoadout, setPickupPool, setSpawnWeapons, weaponSetInPlay, type WeaponSetDef } from './weaponSets.ts';
import { DROP_BESIDE, DROP_CLIMB, DROP_FALL_TICKS, DROP_LIE_SECONDS, DROP_REACH, DROP_SETTLE_TICKS, DROP_SHORE, MAX_DROPS, chooseDrop, dropItem, dropSpent, pickupTakesHand, takeDropAmmo, type WeaponDrop } from './drops.ts';
import { bodyHeightOf, eyeHeightOf, stanceOf, BUTTON_USE_HOLD } from './movement.ts';
import { MANTLE, eyePoint, eyeScaleOf, rollRaise, dodgeKindOf } from './moves.ts';
import { HOLD_HEAL_SCALE, HOLD_HEAL_SLACK, HOLD_KINDS, isHoldHealTool, startHold, stepHold, type HoldCancel, type HoldUse } from './holdUse.ts';
import { stepReach, stepShoulder, thirdPersonAim, thirdPersonCamera, type RayQuery, type RoomQuery } from './thirdPerson.ts';
import { getProp } from '../content/props.ts';
import { getEnvSpecies } from '../content/environment.ts';
import { environmentShapes, type EnvWorldShape } from '../map/environment.ts';
import { SURFACE_TYPES } from './surfaceTypes.ts';
import { ZIP, leaveZipline, mapZiplines, oneHanded, ziplineLinks, type Zipline } from './zipline.ts';
import { PRESS_BUTTONS, STATE_BUTTONS, BUTTON_AUTO_RELOAD, BUTTON_THIRD_PERSON, BUTTON_CAMERA_ROOM, BUTTON_STEER_LOOK, BUTTON_ALT, BUTTON_MELEE, BUTTON_JUMP, BUTTON_CROUCH, BUTTON_PRONE, BUTTON_SPRINT, EMOTE_DANCE, PING, QUICK_MESSAGES, SAY_FOLLOW, SAY_HOLD, pingKindOf, type PingKind, BUTTON_RESPAWN, BUTTON_FIRE, BUTTON_RELOAD, BUTTON_ZOOM, BUTTON_THROW, BUTTON_USE, BUTTON_DODGE, applyPads, mapLadders, mapPads, LUNAR_PAD_BOOST,
  padLandings, sanitizeInput, stepMovement, gravityAt, mapGravityZones, type GravityZone, type JumpPad, type Ladder, type MoveEnv, type MoveState, type PlayerInput } from './movement.ts';
import { nearestOnHull } from './emp.ts';
import { Past, settle, type PastPlace } from './rewind.ts';
import { PhysicsWorld, type ChassisBody, type GroundHeight } from './physics.ts';
import { PropShotShapes, type PropMeshReader } from './propShotShapes.ts';
import { leaned, newSuspension, rollOnto, stepSuspension, suspensionOf, suspensionSnapshot, type SuspensionSetup, type SuspensionState } from './suspension.ts';
import { newRigid, rigidOf, rigidSpeeds, rigidWire, rotate as rotateQ, stepRigid, tippedOver, yawPitchRoll, type RigidSetup, type RigidState } from './wheelPhysics.ts';
import { groundAt, groundBase, terrainHeightAt } from '../map/terrain.ts';
import { mapGroundBores, nearGroundCut, type GroundCut } from '../map/groundBore.ts';
import { BREATH_SECONDS, JET, LIQUID_SPECS, SWIM_DEPTH, floatSurface, liquidAt, mapLiquids, outOfAir, stepBreath, stepJetFuel, waterSpan, type LiquidBox } from './liquids.ts';
import { combatRulesOf, feedMagazine, headMultiple, headshotsCount, ammoGiven, type CombatPlay } from './combatRules.ts';
import { DEFAULT_DEATHMATCH_RULES, akimboAllowed, akimboReady, dropsInPlay, hasSides, matchPhysics, powerupOff, restrictedWeapons, rouletteOn, turnedOn, type MatchRules } from './rules.ts';
import type { CarryOver } from './playlist.ts';
import { HANDOFF_HOLD_SECONDS, LEAVERS_KEPT, checkpointAge, handoffKey, type BreakthroughCheckpoint, type CheckpointKit, type CheckpointLeaver, type CheckpointPlayer, type CheckpointSquad, type MatchCheckpoint } from '../net/handoff.ts';
import { AssistTracker, tallied, tallyOf, tallyRow } from './squadScores.ts';
import { CLASS_DEFS, ClassPlay, classCarries, classFromSay, classIndex, classesInPlay, type ClassState } from './classes.ts';
import { ARENA_DISC, DISC_KNOCK_CREDIT_SECONDS, DISC_SPAWN_GUARD_SECONDS, DISC_POWERS, DISC_POWER_SHOTS, discThrows, dodgeDisc, keepOnDeck, splitVelocities, type DiscPower } from './discs.ts';
import { FortsMode } from './modes/forts.ts';
import { createMode, type ModeHost, type ModeLogic } from './modes/index.ts';
import { KothMode, onHill } from './modes/koth.ts';
import { LastManMode } from './modes/lastMan.ts';
import { TurnedMode, type TurnedHost } from './modes/turned.ts';
import { teamHome, type BotTripSpec } from './modes/types.ts';
import { findCorridors, type Trip } from '../nav/corridors.ts';
import { Squares } from './squares.ts';
import { Scenario, teamAllows } from './scenario.ts';
import { blockOBox, oboxAabb } from './scenarioDefs.ts';
import { wishOf } from './barrels.ts';
import { inTheAir, liftLinks } from './movers.ts';
import { MatchAwards } from './awards.ts';
import { MATCH_PLAY } from '../content/matchPlay.generated.ts';
import { PlayAreaIndex } from '../map/playArea.ts';
import { looksAtWall, openFacing, type FacingRay } from './spawnFacing.ts';
import { IMPROMPTU_MIN_PLAYERS, SPAWN_DEATHS_KEPT, SpawnSides, leaderSpotSafe, spawnProtection, WAVE_MIN_PLAYERS, centroid, generateSpawns, otherSpawns, pickSpawn, spawnShortfall, spawnTaken, SPAWN_TAKEN, spawnsPerTick, type SpawnChoice, type SpawnDeath, type SpawnSpot } from './spawns.ts';
import { applyPortals, portalCarry, portalSegment } from './portals.ts';
import { Encounters } from './encounters.ts';
import { ZombieSurvival, zombieHeadcount, type RiseHost } from './zombies.ts';
import { WAVE_KINDS, waveEnemies, waveLook, waveToughness, type WaveEnemies, type WaveKind } from './holdout.ts';
import { roadHandling } from './road.ts';
import { TrackDriver, type DrivenVehicle } from './trackDriver.ts';
import { vehicleGuides, type Guide } from '../bots/guides.ts';
import { ambientCarEntities, trackGeometry, type TrackGeometry } from '../map/track.ts';
import { chargeIntoMelee } from './creatures.ts';
import { DEFAULT_LOOK, botLookOrder, botVariantPick, getLook, locomotionOf, lookBase } from '../content/looks.ts';
import { BOT_NAMES, botNameFor } from '../content/botNames.ts';
import { castAllows, castLooks, castVariants, validBotCast } from '../content/botThemes.ts';
import { NPC_DAMAGE_TO_PLAYERS, NPC_ID_BASE, NPC_ROLE_PROFILES, NPC_ROLE_SPECS, TURNED_SIDES, mapFactions, mapTeams, matchTeams, relation, validLookId } from './npc.ts';
import {
  BULLET_LIFETIME, BULLET_SUBSTEPS, MATERIAL_BALLISTICS, MAX_PENETRATIONS, PENETRATION_MIN_ENERGY, penetrationLoss, waterTakes, MAX_RICOCHETS, NEAR_INSTANT_M,
  RELOAD_KINDS, RICOCHET_MAX_ANGLE, akimboCone, akimboKick, akimboLoader, akimboMove, akimboOf, akimboRaise, autoReloadDue, beginReload, bulletPhysics, counterRecoil, entityMaterial, falloffAt, flyBullet, gunplayOf, gunplayWith, impactFalloff, lethalityScale, newGunState, penetrate, recoilIdle, recoilShot, ricochets, roundsReady, offBox, pairReloadTurn, NO_SCOPE_SPREAD, SCOPE_UP_ADS, SHOT_TRIGGER, noScopeSpread, shotCone, shotRoll, shotSpreadDir, spreadOf, sprayHold, stepAds, stepReload, storeOff, surfaceMaterial, triggerBuffer,
  type AkimboSpec, type BallisticMaterial, type FalloffSpec, type GunState, type Gunplay, type KickSpec, type ReloadRun,
} from './gunplay.ts';
import { clampFireMode, firingOf, type Firing } from './fireModes.ts';
import { GLASS, glassAt } from './glass.ts';
import { OIL_TRACTION, inHand, PROJECTILE_VISUALS, STREAM_VISUALS, SMOKE, THROWABLES, THROWABLE_DEFS, ZONE_KINDS, getWeapon, smokeBlocks, smokeRadius, zoneContains, rayCapsule, rayTarget, PROJECTILE_THICKNESS, weaponByCode, weaponCode, deployBoxes, deployExtent, resolveHitscan, chargeScale, chargedEmp, throwableWeaponId, zoneMakerCode, type HitZone, UNARMED, unarmedStrike, type AltFire, type ProjectileSpec, type SmokeCloud, type StatusHit, type ThrowableKind, type WeaponDefinition, type ZoneKind, type ZoneSpec } from './weapons.ts';
import { FROST_SOLID_TICKS, FROZEN_HELD_BUTTONS, FREEZE_IMMUNE_CHILL_CAP, freezeImmune, immuneAfter, tallyFrostHit, type FrostTally } from './frost.ts';
import { HARPOON_HEAVY_SIZE, HARPOON_PULL_MAX_TICKS, HARPOON_PULL_SPEED, reelLength, reelProgress, reelVelocity, type Reel } from './reel.ts';
import { IMPACT, blastKnockback, blastThrow, hitImpact, impactSpeed, newImpact, stepImpact, stoppingPower, type ImpactState } from './impact.ts';
import { SplashThin, smallSplash } from './smallSplash.ts';

/** At most this many queued inputs are applied per player per tick, which caps speed hacks. */
const MAX_INPUTS_PER_TICK = 2;
/** Fireteams' formations: a spot's walkable ground is looked for this far round it (a step up or down, not a floor away). */
const SPOT_GROUND = { x: 0.8, y: 1.6, z: 0.8 };
/** Fireteams: a bot leader's members this near (m) are told where its enemy is. */
const SQUAD_ALERT = 45;
/**
 * Inputs held for a player at most (older ones are dropped). Links are reliable and ordered, so a lost packet holds
 * everything behind it until it is sent again: about a round trip and a few packet gaps later the inputs arrive at
 * once. At 150-250 ms that burst is 15-25 inputs on top of the one or two waiting, and every input dropped here is a
 * step the player's prediction took and the host didn't (a snap back) or a round they saw leave and the host never
 * fired (docs/GUNPLAY_AUDIT.md, G3; it was 16). The cap only bounds how far behind a player can be; speed hacks are
 * held by MAX_INPUTS_PER_TICK.
 */
export const MAX_QUEUED_INPUTS = 32;
/** The default look's shapes (a new combatant's until its look is set). */
const DEFAULT_HITBOX = lookHitbox(DEFAULT_LOOK);
/** Lag compensation never rewinds further than this (≈ 300 ms). */
export const MAX_REWIND_TICKS = 18;
const HISTORY_TICKS = MAX_REWIND_TICKS + 2;
/** Projectiles ignore their owner briefly so they don't explode in the shooter's face. */
const OWNER_GRACE_TICKS = 8;
/** Fire falling from a burst high in the air burns out after this long without a floor (Match.fireFalls): some 400 m down. */
const EMBER_SECONDS = 10;
/** Damage numbers (privateState `dd`): how long a hit stays in the private state (a few snapshots, for one lost). */
const DEALT_KEEP_TICKS = 8;
/** Arena discs drop where their flight ends: found within this far below (m), else over the void (back to the thrower). */
const DISC_DROP_REACH = 40;
/** A dropped disc lies this long (s) for anyone to pick up, then goes back to its thrower. */
const DISC_LIE_SECONDS = 15;
/** And can't be picked up for this long (s) after it drops (not by the player it just hit). */
const DISC_PICKUP_DELAY = 0.4;

/** The pickup a lying spear or disc counts as (core.spear: core.weapon_spear). */
function lyingItem(p: Projectile): ItemDefinition | undefined {
  return getItem(`core.weapon_${p.weapon.replace(/^core\./, '')}`);
}
/** How near a lying spear or disc somebody's feet come to take it up (m, height counted): Match.retrieve, and what bots go for (PickupView.reach). */
const RETRIEVE_REACH = 1.6;
/**
 * Start gate: the longest a match waits for its players to load, and the countdown after. 45 s (was 30, 2026-12-08): a
 * first visit on a tablet's line waits for the structures in view of its spawn up to 40 s from its welcome (client
 * game/spawnView.ts SPAWN_GATE_CAP_MS); a player who has loaded is ready at once, so only a slow first load waits longer.
 */
export const START_WAIT_SECONDS = 45;
/** A plain ping lands on an item this close to the spot aimed at (m); the ping wheel's item ping reaches further. */
const PING_ITEM_SNAP = 2;
const PING_ITEM_REACH = 6;
/** How far bots hear an enemy ping (m: a loud noise where the enemy stands). */
const PING_HEARD = 90;

export const COUNTDOWN_SECONDS = 3;
/** Switch team (pause menu, Tab board, O): the shortest time between two asks by one player. */
export const TEAM_SWITCH_COOLDOWN_SECONDS = 10;
/**
 * The team lock (docs/GAME_MODES.md, "Switching team"): voluntary switches close for the rest of a match at the earliest
 * of this much live play, TEAM_LOCK_SHARE of its time limit, or any team reaching TEAM_LOCK_SHARE of the score limit.
 */
export const TEAM_LOCK_SECONDS = 120;
export const TEAM_LOCK_SHARE = 0.25;
/** Modes played in rounds (the dead wait for the next round): teams lock as the first round goes live. */
const ROUND_MODES: ReadonlySet<string> = new Set(['core.elim', 'core.bomb', 'core.hostage']);
/** Vehicle crashes: closing speed (m/s) below which nothing is hurt, and damage per m/s over it (split by weight). */
/** Most ticks a driven rigid vehicle waits for its driver's next input before it goes on without (MountRt.driveWait): a lost packet's resend at 150 ms. */
const DRIVE_WAIT_MAX = 12;
/** A driven vehicle is heard by bots (an engine noise, Match.noteCombat) when going this fast (m/s), every this many ticks, out to at most this far (m). */
const ENGINE_HEARD_SPEED = 2;
const ENGINE_NOISE_TICKS = 30;
const ENGINE_NOISE_RANGE = 40;
const RAM_MIN_SPEED = 5;
/** A vehicle nobody drives brakes at this rate (m/s²) when its data has no `vehicle.idleBrake`. */
const DEFAULT_IDLE_BRAKE = 10;
/** A rider steps out of a vehicle on the ground only where there is ground within this far (m) under the spot (leaveMount, exitReachable). */
const EXIT_STEP_DOWN = 2;
/** A turret with a traverse rate fires once its barrel is within this of its gunner's aim (rad: about 3 degrees). */
const TURRET_ON_AIM = 0.05;
/** The share of a vehicle's half width a bot's route must be clear for (MountView.routeHalfWidth) without `vehicle.routeFit`: its probe's (0.95). */
const ROUTE_FIT = 0.95;
const RAM_DAMAGE = 8;
/** Bots see hostile sentries as targets with these IDs (+ mount index); never a real actor ID. */
const SENTRY_VIEW_BASE = 1_000_000;

export interface WeaponState {
  def: WeaponDefinition;
  mag: number;
  reserve: number;
  /** Rounds for a second trigger with its own ammo (the rifle's underbarrel grenades). */
  alt: number;
  /** Heat weapons: 0..1, and whether it overheated (locked until it cools right down). */
  heat?: number;
  overheated?: boolean;
  /** A second trigger with its own cooldown (AltFire.cooldownTicks): the tick it is ready again. */
  altReadyAt?: number;
  /** A weapon that recharges (WeaponDefinition.recharge): ticks toward its next round. */
  recharging?: number;
  /** Mounted guns: the tick it last fired (they cool when idle, manned or not). */
  firedTick?: number;
  /**
   * A shield (`guard.health`): the share of its health left, absent while whole (docs/GUNPLAY_SPEC.md, "Shields wear
   * down and break"). A planted shield starts from it and gives back what it kept.
   */
  wear?: number;
  /** The fire mode it is set to (index into its `fireModes`, sim/fireModes.ts; absent: its first). */
  mode?: number;
  /** A magazine is in but no round is chambered (an empty reload stopped before the bolt). */
  unchambered?: boolean;
  /**
   * Dual wielding (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield"): the second gun of a pair, with its own magazine over
   * the weapon's one reserve. `away`: put away with the fire-mode key (one gun in hand, with its sights; the second
   * keeps its magazine). Only ever set for a person, when the match allows pairs (Match.canPair).
   */
  off?: { mag: number; unchambered?: boolean; away?: boolean };
  /** Mounted guns with limited ammunition (SeatDef.ammo): rounds aboard, and ticks toward the next one back. */
  shells?: number;
  shellTicks?: number;
}

/** Driven with the throttle open, moving under WEDGE_STEP m a tick for WEDGE_TICKS (3 s): wedged (MountRt.wedged). */
const WEDGE_STEP = 0.01;
const WEDGE_TICKS = 180;
/** A wedged vehicle counts as got out once it is this far (m) from where it wedged. */
const WEDGE_FREED = 3;
/** A flyer blocked with the throttle open climbs on its own for this many ticks after the last blocked one. */
const CLIMB_ASSIST_TICKS = 30;

/** The controls of a vehicle an EMP has stopped. */
const NO_DRIVE: MountRt['drive'] = { forward: 0, right: 0 };

/** A turret, sentry or vehicle in play (see mounts.ts). */
interface MountRt {
  /** Index of its map entity (snapshots refer to it). */
  index: number;
  def: MountDef;
  home: { pos: Vec3; yaw: number };
  pos: Vec3;
  yaw: number;
  velY: number;
  /** Signed speed along the heading (vehicles). */
  speed: number;
  push: { x: number; z: number };
  /** Where the gunner (or the sentry) is aiming. */
  aimYaw: number;
  aimPitch: number;
  health: number;
  alive: boolean;
  respawnAt: number;
  respawnTicks: number;
  /** Resupplies left (MountDef.resupply: the Supply Buggy's back); 0 without one. */
  supply: number;
  /** Occupant per seat (actor slot), or null. */
  seats: (number | null)[];
  /** Mounted gun per seat. */
  guns: (WeaponState | null)[];
  /** Some gun aboard has limited ammunition (SeatDef.ammo): resupply() runs. */
  ammoGuns: boolean;
  body: RAPIER.Collider;
  probe: RAPIER.Collider | null;
  /**
   * Ground vehicles whose probe capsule stands taller than the hull (all of them: its radius follows the hull's
   * width): a probe of the same round bottom cut off at the hull's top (PhysicsWorld.createLowVehicleProbe). It
   * carries the vehicle while something is over the hull that the capsule's dome would catch on (`low`: a deck,
   * a beam, a low roof), so a vehicle goes, and gets out, wherever its hull fits (Match.moveVehicleProbe).
   */
  lowProbe: RAPIER.Collider | null;
  low: boolean;
  faction: string | null;
  /** The driver's controls this tick. */
  /** Driver's controls: throttle, steering and the handbrake (jump); in a flyer, jump climbs and crouch dives (`lift`). */
  drive: { forward: number; right: number; brake?: boolean; lift?: number };
  /** Sideways slide (m/s along the vehicle's right), kept between ticks so it drifts. */
  slide: number;
  airborne: boolean;
  /** Placed to ride on water (MountEntity.onWater), and riding on it right now (see FLOAT). */
  floats: boolean;
  afloat: boolean;
  /** Skipped this tick's drive (Match.farVehicle): the next one covers two ticks. */
  moveOwed?: boolean;
  /** Parked and settled since this tick (driveVehicle skips the physics until something moves it). */
  restSince?: number;
  /** Ambient traffic (a track's NPC cars): driven by a TrackDriver with nobody in the seat, so never idle-braked. */
  ambient?: boolean;
  /** Raycast suspension (wheeled light vehicles, sim/suspension.ts): its tuning and the sprung body. */
  suspSetup?: SuspensionSetup;
  susp?: SuspensionState;
  /**
   * Rigid driving (sim/wheelPhysics.ts: a real body on sprung raycast wheels; MountDef.vehicle.rigid): its numbers,
   * its state, the hull's sweep capsule, and the pose and speed it last left in pos, yaw and speed (so a move from
   * outside, a respawn or a test putting it somewhere, starts it again there).
   */
  rigidSetup?: RigidSetup;
  rigid?: RigidState;
  chassisProbe?: RAPIER.Collider;
  /** Driving physics 4: the hull as a Rapier body (PhysicsWorld.createChassisBody); absent with `?drive=own` (the probe's sweep). */
  chassisBody?: ChassisBody;
  /**
   * The driver's inputs applied this tick: a driven rigid vehicle steps once for each, as the driver's own prediction
   * steps once per input (Match.driveRigid).
   */
  driveQueue?: MountRt['drive'][];
  /** Ticks waited for the driver's next input, and whether the driver is sending them (not just got in, not gone quiet). */
  driveWait?: number;
  driveFed?: boolean;
  rigidSeen?: { pos: Vec3; yaw: number; speed: number };
  cooldown: number;
  /** Who damaged it last (credit for the explosion). */
  lastHitBy: number | null;
  runOver: Map<number, number>;
  /** On fire (health under MOUNT_BURN_FRACTION, or driven into lava): it loses health on its own until it blows. */
  burning: boolean;
  /** Destroyed vehicles: the charred wreck stays, solid but with no seats, until this tick (0: no wreck). */
  wreckUntil: number;
  /** Velocity (m/s) it was driven at last tick, for crashes; and the tick each other mount (by index) may crash into it again. */
  vel: { x: number; z: number };
  rammed: Map<number, number>;
  /** A sentry a player built (Classes): their slot. It never comes back by itself. */
  builtBy?: number;
  /** An arc sentry's state (mounts.ts ArcSentrySpec): wind-up ticks done, the slot it is on, ticks locked, vent ticks left. */
  arc?: ArcSentryState;
  /**
   * Wedged: driven with the throttle open and going nowhere for WEDGE_TICKS. Bots see it (MountView.wedged) and leave
   * it for something else until it has moved WEDGE_FREED metres from `at` (someone got it out); a respawn clears it.
   */
  stall: number;
  wedged?: { at: Vec3 };
  /** Flyers: ticks left of the climb a flyer driven into something it can't pass makes on its own (driveVehicle). */
  climbAssist: number;
  /** Flyers: the height (m) it was flying at when climbAssist lifted it; past the obstacle it settles back down to it. */
  assistFrom: number | null;
  /** The transport plane: the route it flies and how players board it (see airplane.ts). */
  route?: AirRoute;
  airdrop?: 'off' | 'start' | 'always';
  /** Where along the route riders may jump out (worked out on first use: dropPlanFor). */
  drops?: DropPlan;
  /** The tick its route's clock started (play began). */
  routeT0?: number;
  /**
   * Stopped by an EMP (Match.pulse) up to and with this tick: no drive (Match.stopped), its guns and an automatic one
   * dead. The time is the mount's own, whoever gets in, out or was aboard; a respawn and a new round clear it.
   */
  offUntil?: number;
}

/** An arc sentry's runtime state (see Match.runArcSentry). */
export interface ArcSentryState {
  /** Ticks of wind-up done on `target` (the arc locks on once they reach the spec's wind-up). */
  charge: number;
  /** The slot it is winding up on or locked onto, or null. */
  target: number | null;
  /** Ticks the arc has been locked on. */
  lockTicks: number;
  /** Ticks left venting after a full lock (it can't charge or fire). */
  vent: number;
}

/** A spectator by choice (Match.spectate), or someone gone from the match (Match.leavers): who they are and the score they had, kept for when they join again. */
export interface Spectator {
  name: string;
  look: string;
  account?: boolean;
  /** Their party (Combatant.party), kept for when they join again. */
  party?: string;
  /** Their career rank points (Combatant.rankPoints). */
  rankPoints?: number;
  /** Their emblem and title (Combatant.emblem, .title). */
  emblem?: string;
  title?: string;
  /** Their optic choices (Combatant.optics). */
  optics?: OpticChoices;
  kills: number;
  deaths: number;
  selfKills: number;
  objective: number;
  /** Assists (Combatant.assists). */
  assists: number;
  /** Tick they started watching. */
  since: number;
  /** The team they were on (team modes) and the match it was in (Match.matchNo): they go back to it in that match. */
  team?: string;
  match: number;
  /** They were down as they left, with no respawn coming, or a friend has the life they left with: the round (Zombies: the wave) they sit out. */
  out?: number;
  /**
   * A life of their own is waiting for them: their respawn was running as they left (Breakthrough: paid for), or in
   * Zombies they stood; and nobody has used it since.
   */
  due?: boolean;
  /** They chose to watch before play began: they haven't played in this match, so their first Join is no way back into it. */
  early?: boolean;
  /** Tick they left the match altogether: their link closed as they watched, or their held place ran out (Match.leavers). */
  gone?: number;
}

/** Lunar (MatchRules.lunar): the least knockback any blast has (the disc launcher's), so explosions throw players about. */
const LUNAR_BLAST_KNOCK = 10;

export interface Combatant {
  /** Actor ID: the player slot (0..MAX_PLAYER_SLOTS-1), or NPC_ID_BASE + n for NPCs. */
  slot: number;
  kind: 'human' | 'bot' | 'npc';
  /** Faction; null = free-for-all player (deathmatch). */
  faction: string | null;
  /** Movement speed multiplier (NPC roles are slower). */
  speedMul: number;
  /** Body size scale (BODY_SIZES): height, width and eyes. 1 for standard. */
  size: number;
  /**
   * Measured hit shapes (sim/hitbox.ts) of the look `hitLook` they were taken for, and their scale before `size`
   * (an NPC role's drawn scale, a creature skin's fit). Refreshed whenever the look changes (hitboxOf).
   */
  hitbox: LookHitbox;
  hitLook: string;
  hitScale: number;
  /** Character stats it plays with (sim/characterStats.ts): its look's, its size class's, or standard. */
  stats: CharacterStats;
  /**
   * The look it chose, kept while it plays another: random ones (rules.randomCharacters), or a free one while somebody
   * else plays its character (sim/oneOfEach.ts); and lives begun with random ones.
   */
  ownLook?: string;
  /** Its own character, while it has turned and wears a zombie's body (sim/modes/turned.ts). */
  risen?: string;
  /** How its look was chosen (sim/oneOfEach.ts: who gives way); absent until it is. */
  pick?: LookPick;
  /** A weapon put in hand at each spawn (the Armory's Try it in the range: Match holdOnSpawn). */
  hand?: string;
  lives?: number;
  /** Lives begun in this match (1 from the first spawn): a weapon set's random spawn gun is rolled for each (sim/weaponSets.ts). */
  spawns?: number;
  /** Health on spawn and the most health pickups can give. */
  maxHealth: number;
  /** Dancing until this tick (emote); and the next tick a quick message or emote may be sent. */
  emoteUntil?: number;
  sayAt?: number;
  pingAt?: number;
  /** Highest point of the current fall, and whether a jump pad threw you (fall damage). */
  fallPeak?: number;
  padFlight?: boolean;
  /** Lifted by a Gravity Inverter and not down yet: whose it was, their side then (Match.trackFall: the landing), and until which tick it counts. */
  lifted?: { by: Combatant; side: string | null; until: number };
  /** No Gravity Inverter lifts them before this tick (LIFT_REST after they landed from one). */
  liftFrom?: number;
  /** Tick it last took damage (squad spawns avoid teammates in a fight). */
  hurtAt?: number;
  /** Tick an enemy last hit it this life (the respawn key waits: respawnKeyIn). */
  enemyHitAt?: number;
  /** Ticks spent standing outside the play area (stepOutOfBounds): warned, then returned. */
  outsideTicks?: number;
  /** Takes no damage (the browser's test mode, offline only); falling out of the map still kills. */
  invulnerable?: boolean;
  /** Kills since this one last died (kill-streak rewards). */
  streak?: number;
  /** A teammate's order to a bot: follow them, or hold a spot, until `until`. */
  order?: { kind: 'follow' | 'hold'; leader: number; pos: Vec3; until: number };
  /** Their last ping (Fireteams: Go there and Attack that read it): where, the enemy it marked, when. */
  lastPing?: { pos: Vec3; target: number | null; tick: number; kind?: PingKind };
  /** Damage taken lately (humans: the death recap): [tick, attacker slot (-1: none), weapon, damage, head]. */
  taken?: [number, number, string, number, 0 | 1][];
  /** The next tick a Fireteams order may be given. */
  orderAt?: number;
  /**
   * A Player Bot from the host's bot set (sim/botSet.ts): which entry it plays (by index), its own skill and
   * style (absent: the match's), and its squad label (bots of one squad on one side stick together).
   */
  botSet?: { index: number; skill?: BotDifficulty['id']; style?: BotStyle; squad?: string };
  /** NPC details. */
  /** `damage`: the encounter's damage multiplier (MapMaker). */
  npc?: { encounter: string; role: NpcRole; removeAt: number; damage: number };
  /** Character look (players and bots). */
  look: string;
  /**
   * A player who is away (AWAY): a bot plays their body until they come back.
   * `name` is theirs; `key` (account or browser key) lets their next
   * connection reclaim the place; `until` (tick) is when a dropped player's
   * hold runs out (null: idle but still connected).
   */
  away?: { name: string; key: string | null; why: 'afk' | 'dropped'; until: number | null; since?: number };
  /** A signed-in player playing under their username, checked by the host (account ticket): shown as a verified account. */
  account?: boolean;
  /**
   * The party this person came with (net/party.ts: the tag in the invite link they joined by, or their own): team
   * modes put a joining member on the team most of their party is on (takeOverBot). People only; the roster says it (`py`).
   */
  party?: string;
  /** A person's career rank points as their browser sent them on joining (content/ranks.ts): only passed on in the roster (`rx`), cosmetic. */
  rankPoints?: number;
  /** A person's emblem (content/emblems.ts) and title (content/titles.ts) as their browser sent them: only passed on in the roster (`em`, `tt`), cosmetic. */
  emblem?: string;
  title?: string;
  /**
   * A person's optic choice per gun (sim/opticChoice.ts; Match.setOptics, already made valid): passed on in the
   * roster (`op`) so every client draws it, and read for `zm` (a magnified optic's picture is up). People only.
   */
  optics?: OpticChoices;
  name: string;
  collider: RAPIER.Collider;
  /** The way the last input wanted to go (m/s, level): physics barrels walked into are pushed (Match.pushBarrels). */
  wish?: { x: number; z: number };
  move: MoveState;
  yaw: number;
  pitch: number;
  health: number;
  armor: number;
  alive: boolean;
  respawnTick: number;
  kills: number;
  deaths: number;
  /**
   * Assists this round (every mode, docs/GAME_MODES.md "Assists"): enemies they hurt that someone else downed within
   * ASSIST_SECONDS. The player's own score only (the scoreboard's A, rank points, career); never the team score.
   */
  assists: number;
  /** Suicides: each costs the player a point (in `kills`) but not their team. */
  selfKills: number;
  /** Objective plays this round (flag captures, bomb plants and defuses, hostage rescues), for the scoreboard. */
  objective: number;
  /** Owned weapons by weapon code. */
  weapons: Map<number, WeaponState>;
  /** Code of the held weapon. */
  current: number;
  /** Carried grenades or mines (G), or none. */
  throwable: { kind: ThrowableKind; count: number } | null;
  // Timers below count applied inputs (not server ticks) so client prediction can mirror them exactly.
  fireCooldown: number;
  /** Dual wielding: the second gun's own timers and trigger latch (0 / false / null without a pair in hand). */
  fireCooldown2: number;
  reloadTicks2: number;
  semiLatch2: boolean;
  reload2: ReloadRun | null;
  /** The shield on the off arm raised (the second trigger held: sim/offhand.ts raisableShield), this tick. */
  shieldUp: boolean;
  throwCooldown: number;
  /** Unarmed quick melee: ticks until the next strike, and the tick of the last punch (punch, then kick). */
  meleeCooldown: number;
  /** Humans: damage dealt lately, for their damage numbers (PrivateState `dd`; [tick, amount, flags, x, y, z, key]). */
  dealt?: [number, number, number, number, number, number, number][];
  punchedAt: number;
  reloadTicks: number;
  raiseTicks: number;
  speedTicks: number;
  damageTicks: number;
  /** The other power-ups' timers (sim/powerups.ts): inputs left of each. */
  power: PowerTicks;
  /** Tick an enemy's Overdrive last knocked this one over (one bump a second; set from the start, so every combatant keeps one shape). */
  bumpedAt: number;
  /** Trigger state: buttons last input, spin-up/charge, semi-auto latch, burst in progress, spread bloom. */
  prevButtons: number;
  /** Tick this player last pressed Use (E): objective modes read it (Bomb: plant / defuse). */
  useTick?: number;
  /** Tick from which this player may resupply again (sim/resupply.ts: a short wait between two). */
  resupplyAt?: number;
  /** A hold to use in progress (sim/holdUse.ts: resupplying, or healing with the Medkit). */
  hold?: HoldUse;
  windup: number;
  /** A person on foot in the third-person view (their input's BUTTON_THIRD_PERSON): rounds go toward the crosshair. */
  thirdPerson?: boolean;
  /** The shoulder their third-person camera is over (sim/thirdPerson.ts stepShoulder: 1 right, -1 left, between them on the way). */
  shoulder?: number;
  /** Their page keeps that camera's near edge clear of walls (BUTTON_CAMERA_ROOM), so their rounds are aimed from there. */
  cameraRoom?: boolean;
  /** How far out that camera is by now, 0 to 1 (sim/thirdPerson.ts stepReach); undefined in first person, seated or down. */
  cameraReach?: number;
  /** The life (PlayerInput `lf`) that way out belongs to: a new one starts as far out as there is room. */
  cameraLife?: number;
  semiLatch: boolean;
  /** A person's press of a semi or burst trigger made while the gun cycled, kept this many inputs more (gunplay.ts triggerBuffer). */
  fireBuffer: number;
  burstLeft: number;
  burstTimer: number;
  /** Ticks between a burst's rounds (the mode it was fired in: a mode switch mid-burst doesn't change it). */
  burstEvery?: number;
  bloom: number;
  /** Mechanical recoil offset, spray and sights (gunplay.ts), counted in applied inputs like the timers. */
  gun: GunState;
  /** The reload in progress (stages, shells); `reloadTicks` is what is left of it. */
  reload: ReloadRun | null;
  /** Horizontal speed over the last tick (m/s), for movement spread. */
  moveSpeed: number;
  /** Riding in a standing place (a flatbed, a roof gun), ducked down: the crouch button, read each tick (seatMove). */
  rideCrouch?: boolean;
  /** Skipped this tick's move (Match.relaxedMove): the next one covers two ticks. */
  moveOwed?: boolean;
  /** Status effects (ticks left; chill builds 0..1 into a freeze), and who caused them (kill credit). */
  burnTicks: number;
  /** Jetpack fuel units (see JET), or null without a jetpack. */
  jetFuel: number | null;
  /** Ticks of air used up under water, coming back out of it (liquids.ts stepBreath; drowning starts after BREATH_SECONDS). */
  breath: number;
  poisonTicks: number;
  slowTicks: number;
  /** Stopping power: the stagger (shove, slow) from hits, its caps and immunity (sim/impact.ts). */
  impact: ImpactState;
  chill: number;
  frozenTicks: number;
  /** The Frost-Bore's shards of one blast on this body so far (sim/frost.ts): enough of them freeze it solid. */
  frost?: FrostTally;
  /** No chill freeze before this tick (sim/frost.ts FREEZE_IMMUNE_SECONDS after the last thawed). */
  freezeImmuneUntil?: number;
  /** Reeled in by a harpoon (sim/reel.ts). */
  reel?: Reel;
  /** Held in a block of ice by a freeze blast (its IceBlock's id): can't move or act, takes FREEZE_DPS (Match.freezeSolid). */
  ice?: number;
  /** Lifted by a Gravity Inverter (MoveEnv `float`): no jump or sprint until it ends (Match.lift). */
  float?: { t: number; total: number; height: number } | undefined;
  /** An enemy's EMP has their minimap, hit markers and ammo count: the tick they come back (PrivateState.eu). It ends with the life. */
  emp?: number;
  /** Their last 3 s, for a Rewind Mine (sim/rewind.ts): only where the match holds one (Match.rewinds). */
  past?: Past;
  /**
   * Who started the burn, poison or ice on them and the side they did it for (a Zone's or a round's `by` and `side`,
   * BT04-P): it goes on by their rules (Match.firedBy) and is credited only while they are still in their place.
   */
  statusBy: { by: Combatant; side: string | null } | null;
  statusWeapon: string;
  queue: PlayerInput[];
  lastSeq: number;
  bot?: BotBrain;
  /** Seat in a turret or vehicle: mount index (into Match.mounts) and seat. */
  mount?: { index: number; seat: number };
  /** Carrying a glider (an item): canopies open as gliders. Lost on death. */
  glider?: boolean;
  /** Movement multiplier set by an objective mode (flag carriers are slower); absent = 1. */
  modeSpeed?: number;
  /** Bots: the last shot that hit or passed close (for taking cover). */
  shotAt?: { tick: number; from: Vec3 };
  /** Classes: the player's class and its ability state, and the class's movement multiplier. */
  cls?: ClassState;
  classSpeed?: number;
  /** Disc Arena: a power disc's throws left. */
  discPower?: { kind: DiscPower; shots: number };
  /**
   * Who last shoved this player (a disc, Overdrive, a harpoon) and the side they did it for: credit for a fall soon
   * after, by their rules then (Match.firedBy) and only while they are still in their place (BT04-P).
   */
  knockedBy?: { by: Combatant; side: string | null; tick: number; weapon: string };
  /** Tick it last spawned (or the round began): Disc Arena's spawn guard. */
  spawnedAt?: number;
  /** Spawn protection runs until this tick (0: none, or dropped by firing): Match.shielded. */
  shieldUntil?: number;
  /** MapMaker's Play from here: where this player's lives start (feet, facing) until play begins (Match.startHere). */
  startAt?: { pos: Vec3; yaw: number; pitch: number };
  /**
   * The tick this life's facing was set (its spawn, or Play from here turning it): until the player's inputs name it
   * (PlayerInput `lf`), their yaw and pitch were made before the view saw it and are not taken (applyInputs).
   */
  facedAt?: number;
}

interface Projectile {
  id: number;
  /** Its shooter's slot, as events and the snapshot name them (only while they are still in their place: Match.shotSlot). */
  owner: number;
  /**
   * Who fired, threw or laid it, and the team they did it for (their faction then), as a Bullet's (audit A3 / BT04-P):
   * it goes by their rules (Match.firedBy) and lands for them only while they are still in their place (Match.here).
   * What a projectile spawns (bomblets, an airstrike's bombs, a split disc, a disc left lying) is the same shooter's.
   */
  by: Combatant;
  side: string | null;
  spec: ProjectileSpec;
  /** Weapon (or thrown equipment) credited for kills. */
  weapon: string;
  pos: Vec3;
  vel: Vec3;
  ticksLeft: number;
  age: number;
  /** Mines: stuck in place, and the tick they arm. */
  stuck?: boolean;
  armAt?: number;
  /** A bolt, dart or spear stuck in a thing: which (its collider), and the way into it (Match.loosened). */
  in?: { handle: number; dir: Vec3 };
  /** A planted shootable mine hit (Match.popMine): it goes off, or breaks, on the next step of the projectiles. */
  popped?: boolean;
  /** A Gravity Inverter with its weapon set's own fuse (WeaponSetDef `rare.fuseSeconds`, as it was thrown): its time up, it goes off if an enemy is anywhere it would lift. */
  lastLook?: boolean;
  /** Switched off by an EMP (Match.pulse) until this tick, the one it is armed again (its `armAt`): its own time stands still till then. */
  offUntil?: number;
  bounces?: number;
  /**
   * Sticky projectiles riding on a player: who (the person, not their slot: it never jumps to whoever takes the slot
   * after them, BT04-P), and where on them.
   */
  stuckTo?: Combatant;
  stuckOffset?: Vec3;
  /** Fire falling from a burst high in the air (Match.fireFalls): it lays its patch on the floor it comes to, or none. */
  ember?: boolean;
  /** Arena discs: an extra disc (triple throws, splits) that doesn't come back to its thrower. */
  extra?: boolean;
  /**
   * Fired from a gun in the shooter's hands (Match `launch` without a lift, a disc throw): the snapshot names its
   * shooter so clients draw it leaving their muzzle (STREAM_VISUALS). Not a throw, a mounted gun's shot, nor what a
   * projectile spawns (bomblets, an airstrike's bombs) or leaves lying (a disc on the ground).
   */
  muzzle?: boolean;
  /** Walkers (the sheep): on the ground, which way they're heading, and ticks until they may hop again. */
  walking?: boolean;
  heading?: Vec3;
  hopIn?: number;
  /** Fired by a rider: the vehicle (index into the match's mounts) it passes through rather than hitting. */
  fromMount?: number;
}

/**
 * A conventional bullet in flight (GUNPLAY_SPEC §3.2). Server-only and light:
 * clients draw their own tracers from the shot event, so bullets never go out
 * in snapshots.
 */
interface Bullet {
  owner: number;
  /**
   * Who fired it: the shooter themselves, not their slot (audit A3 / BT04). A round lands for them only while they
   * are still in their place (Match.here); once they have left the match it lands for nobody, whoever has their slot.
   * It still flies by their rules (Match.firedBy): who it can hit, friendly fire, spawn protection and damage are as
   * if they stood there.
   */
  by: Combatant;
  /** The team they fired it for (their faction then): a round keeps its side whatever its shooter does next. */
  side: string | null;
  trig: Trigger;
  /** Muzzle point (for falloff and the impact event). */
  origin: Vec3;
  pos: Vec3;
  vel: Vec3;
  gravity: number;
  drag: number;
  travelled: number;
  age: number;
  energy: number;
  /** Damage left after penetrations and ricochets (1 = full). */
  scale: number;
  /**
   * Damage by impact speed (gunplay.ts impactFalloff): the speed its muzzle speed has become through what it passed
   * (penetration, water, a ricochet: their damage is in `scale`), so speed / ref is what drag alone left; and its
   * speed at the start of the segment being flown (the strike's speed is read along it).
   */
  ref: number;
  seg: number;
  pens: number;
  rics: number;
  /** Surfaces it passed through or glanced off (drawn as impacts). */
  marks: Tuple3[];
  /** Tick it was fired (it already flew that tick). */
  born: number;
  /** A person's round: the input that fired it (the `impact` event's `q`). */
  q?: number;
}

/** Where a bullet ended up: a player (with damage to apply), a surface, or nowhere. */
interface BulletEnd {
  at: Vec3;
  victim: Combatant | null;
  zone: HitZone;
  damage: number;
  dir: Vec3;
  /** Ran out of range or time in the air (nothing to draw where it ends). */
  gone?: boolean;
}

/** Bodies a shot can hit; `who` is the actor (lists kept for a whole bullet pass skip anyone killed during it). */
type ShotTargets = readonly ShotBody[];
/** A body as a shot sees it: where it stands and, for the measured shapes, its yaw, stance, scale and shapes. */
type ShotBody = { slot: number; feet: Vec3; height: number; radius: number; box: LookHitbox; yaw: number; stance: Stance; scale: number; lean?: number; shield: ShieldShape | null; who?: Combatant };
/** One body in the lag-compensation history. */
type PastBody = Vec3 & { h: number; yaw: number; stance: Stance; scale: number; box: LookHitbox; lean: number; shield: ShieldShape | null };

/** A ground hazard or field (see ZONE_KINDS). */
interface Zone {
  kind: ZoneKind;
  pos: Vec3;
  radius: number;
  /** When it came (smoke billows out from then: smokeRadius). */
  start: number;
  endTick: number;
  /** Its shooter's slot, as events name them (only while they are still in their place: Match.shotSlot). */
  owner: number;
  /**
   * Who made it and the side they made it for, as the Projectile it came from (BT04-P): it burns, poisons and pulls by
   * their rules (Match.firedBy) and is credited only while they are still in their place, whoever has the slot now.
   */
  by: Combatant;
  side: string | null;
  weapon: string;
}

const MAX_ZONES = 48;
/** Fort Wars rebuilds the navmesh mid-match only on maps up to this many square metres (about 150 × 150 m). */
const NAV_REBUILD_MAX_AREA = 22_500;
/** Deployed sandbag walls and planted shields standing at once; the oldest goes when another lands. */
const MAX_COVERS = 16;
/** A planted shield stands this far in front of the feet (m), nearer before a wall (Match.plantShield). */
const PLANT_REACH = 0.8;
/** Use within this of your planted shield's foot (m, level) takes it back. */
const TAKE_REACH = 1.8;

interface Cover {
  id: number;
  /** What it is (protocol CoverSnapshot): 0 sandbags, else a weapon's code: the one planted (a `deploy` weapon, the Riot Shield) or the one that shot it (the Barrier Foam Cannon). */
  kind: number;
  /** Who shot it, for how many of theirs stand (ProjectileSpec.cover `each`); nobody takes it back, so nobody is told. */
  by?: Combatant;
  /** Who planted it (a planted weapon: only they take it back). */
  owner?: number;
  /** Ground point under its centre. */
  pos: Vec3;
  yaw: number;
  /** Its overall half extents (sandbags: its one box; a planted shield: around all its boxes). */
  half: Vec3;
  health: number;
  max: number;
  /** Its solid parts (sandbags: one box; a planted weapon: its `deploy.boxes`). */
  bodies: RAPIER.Collider[];
}
/**
 * An ammo box (sim/resupply.ts): a placed one (a map's Ammo Box pickup, as a solid crate) or one deployed from an Ammo
 * Box Kit. `body` is its collider while it stands (null while a placed one waits to come back).
 */
interface AmmoBox {
  id: number;
  kind: 'placed' | 'deployed';
  /** The map pickup it stands for (placed). */
  pickupId?: string;
  /** Ground point under its centre. */
  pos: Vec3;
  yaw: number;
  health: number;
  max: number;
  uses: number;
  maxUses: number;
  body: RAPIER.Collider | null;
  /** Who set it down (deployed). */
  owner: number | null;
  /** Deployed: the tick it goes. Placed, while gone: the tick it is back. */
  until: number;
  /** Placed: ticks it stays gone once emptied or destroyed (its pickup's respawn time). */
  respawnTicks: number;
  /** Last to hurt it (the cook-off is theirs). */
  lastHitBy: number | null;
}
/** An armed Proximity Mine as bots know it (ProxMine), its trigger's box, and who laid it (firedBy). */
type ArmedMine = ProxMine & { by: Combatant; min: Vec3; max: Vec3 };

/** Per-tick damage of hazards and status effects. */
const BURN_DPS = 12;
const POISON_DPS = 9;
const FIRE_ZONE_DPS = 14;
const FROZEN_TICKS = Math.round(TICK_RATE * 1.4);
/**
 * A gun's shot names its shooter in the snapshot only this young (Projectile.muzzle): clients use it when they first
 * see the shot, so one first seen later (joining mid-flight, out of interest range) stays on the host's path instead
 * of jumping back to the gun.
 */
const MUZZLE_NAMED_TICKS = Math.round(TICK_RATE * 0.5);
/** Damage a second while held in a freeze blast's ice (owner, 2026-11-24: "about 5 HP/s"). */
export const FREEZE_DPS = 5;
/** A freeze blast's block of ice round the body it holds (half sizes, m, at size 1): a little more than the body. */
export const ICE_HALF = { x: 0.55, y: 1.05, z: 0.55 } as const;

/**
 * A freeze blast's block of ice (owner, 2026-11-24): it holds `slot` where they stood until `until`, and is solid to
 * everyone else while it lasts (a force-field collider: it stops movement, never shots, so the one inside still takes
 * every hit). It melts when the time is up, and shatters when they die.
 */
interface IceBlock {
  id: number;
  slot: number;
  /** Ground point under its centre. */
  pos: Vec3;
  half: Vec3;
  until: number;
  body: RAPIER.Collider;
}

interface PickupState {
  id: string;
  /** What lies there now (a random pickup's latest roll). */
  item: ItemDefinition;
  /** The item as placed in the map. */
  placed: ItemDefinition;
  /** Random from category (or mixed up by the host): what it rolls from; null keeps the placed item. */
  pool: readonly ItemDefinition[] | null;
  /** Rolls so far (the next roll's number, sim/pickupRoll.ts). */
  rolls: number;
  /** The map entity's own random settings. */
  entity: Pick<PickupEntity, 'item' | 'random' | 'keepFixed'>;
  pos: Vec3;
  respawnTicks: number;
  availableAt: number;
  /** Scenario logic can switch pickups off. */
  enabled: boolean;
  /** A power-up the host switched off (MatchRules.powerupsOff): it never lies there this match. */
  ruledOut?: true;
}

const r3 = (v: number): number => Math.round(v * 1000) / 1000;

/** An arc sentry's snapshot bits: winding up on a target, or its arc locked on. */
function arcFlags(m: MountRt): number {
  const st = m.arc!;
  const arc = m.def.sentry?.arc;
  if (!arc || st.target === null || st.vent > 0) return 0;
  return st.charge < Math.round(arc.windUpSeconds * TICK_RATE) ? MOUNT_FLAG_CHARGING : MOUNT_FLAG_ARC;
}
/** The vehicle probe's feet ride this far over the ground (the character controller's skin): the wheels' rest. */
const VEHICLE_SKIN = 0.02;
/**
 * Melee against a shield (docs/GUNPLAY_SPEC.md, "Shields that block"): the swing that connected is asked of the shield's
 * face this much further than its reach (m; the capsule it hit stands out past the body) and with the shield this much
 * larger all round (m; a blade or fist is not a line).
 */
const MELEE_SHIELD_REACH = 0.6;
const MELEE_SHIELD_PAD = 0.08;
/** Suspension rays a tick before vehicles start reusing last tick's ground (24 four-wheelers). */
const SUSPENSION_RAY_BUDGET = 96;
const tuple = (v: Vec3): Tuple3 => [r3(v.x), r3(v.y), r3(v.z)];
/** Chest height above the feet (m). */
const CHEST = PLAYER.height * 0.55;
const chest = (p: Vec3): Vec3 => ({ x: p.x, y: p.y + CHEST, z: p.z });
/** A planted shootable mine's hit sphere (Match.shootMines): its radius, and its middle above where it sits. */
const MINE_HIT_RADIUS = 0.25;
const MINE_HIT_LIFT = 0.1;
/** Feet `feet` on a floor mine at `at` (a Gravity Inverter, a Rewind Mine): within `r` across, its top a little under them to their knees. */
const onMine = (feet: Vec3, at: Vec3, r: number): boolean => Math.abs(feet.x - at.x) <= r && Math.abs(feet.z - at.z) <= r && (feet.x - at.x) ** 2 + (feet.z - at.z) ** 2 <= r * r && feet.y > at.y - 0.6 && feet.y < at.y + 0.9;
/** Mines that hurt nobody and go off under a foot: the Gravity Inverter (an enemy's) and the Rewind Mine (anyone's). */
const underfoot = (spec: Projectile['spec']): boolean => !!(spec.float || spec.rewind);
/**
 * A Gravity Inverter's levels: whom it lifts has their feet less than this above or below it (m), one and a half of
 * MapMaker's 4 m storeys: its own level, the one above and the one below (docs/GUNPLAY_SPEC.md: how far apart our maps' floors are).
 */
const LIFT_LEVELS = 6;
/**
 * A landing from one (Match.trackFall): nothing up to `safe` m, all of `most` health from `full` m, in between by the drop
 * (a lift in the open drops you about 3.6 m, under a ceiling less).
 */
const LIFT_LANDING = { most: 5, safe: 1, full: 3.5 } as const;
/** Down again, nobody lifts them for this long (ticks); and a lift whose landing never came is forgotten this long after it. */
const LIFT_REST = Math.round(1.5 * TICK_RATE);
const LIFT_LOST = 5 * TICK_RATE;
/** Whether someone with their feet at `feet` is within a lying mine's trigger: a Gravity Inverter's or a Rewind Mine's to step on, a Proximity Mine's round the chest. */
const standsOn = (p: Pick<Projectile, 'pos' | 'spec'>, feet: Vec3): boolean => {
  const r = p.spec.mine?.triggerRadius ?? 0;
  return underfoot(p.spec) ? onMine(feet, p.pos, r) : distance(chest(feet), p.pos) <= r;
};

export const heldWeapon = (c: Combatant): WeaponState => c.weapons.get(c.current)!;
/** The worn shield's health left in whole percent (0..99; the snapshot's `sw`), or null while whole or without one. */
export function shieldLeftPercent(c: Combatant): number | null {
  const def = offhandShield(c.weapons.get(c.current)?.def, carriedDefs(c));
  const wear = def ? c.weapons.get(weaponCode(def))?.wear : undefined;
  return wear === undefined || wear >= 0.995 ? null : Math.max(0, Math.min(99, Math.round(wear * 100)));
}
/** The held weapon's handling (spec §27): its running speed and sprint-exit time; full speed with nothing in hand. */
const NO_HANDLING = { move: 1, sprintExit: 0 };
const handlingOf = (c: Combatant): { move: number; sprintExit: number } => {
  const w = c.weapons.get(c.current);
  if (!w) return NO_HANDLING;
  const h = gunplayOf(w.def).handling;
  const pair = pairOf(w);
  return pair && pair.move !== 0 ? { move: akimboMove(h.move, pair), sprintExit: h.sprintExit } : h;
};
/** The pair in hand: the weapon has a second gun and it is out (not put away with the fire-mode key); its trade, or null. */
const pairOf = (w: WeaponState): AkimboSpec | null => (w.off && !w.off.away ? akimboOf(w.def) : null);

/**
 * Authoritative Deathmatch simulation. Contains no networking or Node/DOM
 * APIs, so the dedicated server, tests, load harness and the in-browser
 * MapMaker TEST all drive the same code by calling step().
 */
/** The weapons a combatant carries (for the shield on the left arm: sim/offhand.ts). */
function* carriedDefs(c: { weapons: Map<number, { def: WeaponDefinition }> }): Iterable<WeaponDefinition> {
  for (const w of c.weapons.values()) yield w.def;
}

/** How long a page's word on its hands holds (it says one every second: sim/inputs.ts `sp`); after that the view counts. */
const HAND_SAID_TICKS = 5 * TICK_RATE;
/** A wave's soldier that fired this lately is in a fight, not lost (ZombieHost.fighting). */
const SOLDIER_FIGHT_TICKS = 5 * TICK_RATE;

export class Match {
  readonly geometry: WorldBox[];
  /** The map's environment colliders (map/environment.ts): physics and navigation. */
  readonly envShapes: EnvWorldShape[];
  /** Falling below this height kills (some way under the lowest floor). */
  readonly killY: number;
  /** Gravity multiple and fall damage in force (match rules over the map's own). */
  readonly phys: { gravity: number; fallDamage: boolean };
  readonly physics: PhysicsWorld;
  /** The map's prop shot shapes (Match opts `propMeshes`), or null: props are their boxes to shots. */
  readonly propShots: PropShotShapes | null = null;
  /** Bots' shared, briefly cached sight lines between actors (see SightCache). */
  readonly sight: SightCache;
  /**
   * The navmesh (bots' routes, the play area's stranded patches, spawn rings). Rebuilt mid-match only by Fort Wars
   * (when the forts are done). A lean match (MatchOptions `lean`: a solo test on a range) builds it only when
   * something first asks for it: a bot added, a player returned to the play area.
   */
  get nav(): NavWorld {
    return (this.navNow ??= this.makeNav());
  }
  set nav(n: NavWorld) {
    this.navNow = n;
  }
  private navNow: NavWorld | null = null;
  /** Whether the navmesh has been made (a lean match may not have one yet). */
  get navMade(): boolean {
    return this.navNow !== null;
  }
  readonly slots: (Combatant | null)[] = new Array(MAX_PLAYER_SLOTS).fill(null);
  /** The map's spawn points, then any made up for this match (see ensureSpawnCapacity). */
  readonly spawnPoints: SpawnSpot[];
  readonly pickups: PickupState[];
  /** Weapons dropped by the fallen (rules.dropWeapons, sim/drops.ts), oldest first. */
  readonly drops: WeaponDrop[] = [];
  private nextDropId = 1;
  /** Doors, buttons, destructibles, zones, traps and the map's logic rules. */
  readonly scenario: Scenario;
  /** NPC squads spawned by encounter entities. */
  readonly encounters: Encounters;
  /** The wave director in Zombies (null in every other mode). */
  readonly zombies: ZombieSurvival | null;
  /** Living and recently dead NPCs by actor ID. */
  readonly npcs = new Map<number, Combatant>();
  private nextNpcId = NPC_ID_BASE;

  tick = 0;
  phase: MatchPhase = 'playing';
  /** Tick when the current phase ends (round time limit or intermission). */
  private phaseEndTick: number;
  private pendingEvents: GameEvent[] = [];
  private readonly rng: () => number;
  private projectiles: Projectile[] = [];
  private bullets: Bullet[] = [];
  private zones: Zone[] = [];
  private readonly pads: JumpPad[];
  /** Foliage to hide in (bushes, ferns, tall crops): footprint centre, radius, base and top. */
  private readonly hides = new Squares<{ x: number; z: number; r: number; y0: number; y1: number }>();
  /** The tick each actor last fired (giving away where they hide). */
  private readonly lastShot = new Map<number, number>();
  private readonly ladders: Ladder[];
  /** The map's ziplines (zipline.ts): riders' MoveState.zip indexes this. */
  readonly ziplines: Zipline[];
  /** Each zipline's ride as bots see it (its navmesh link's ends) and the team it is for. */
  private readonly zipRides: { start: Vec3; end: Vec3; team?: string }[];
  private readonly liquids: LiquidBox[];
  /** Whether feet at `p` would burn as in lava (BotWorldView.burnsAt); a route may lead through acid, so not that, as dropOptions' `deadly`. */
  private readonly burnsAt = (p: Vec3): boolean => {
    const l = liquidAt(this.liquids, { x: p.x, y: p.y + 0.1, z: p.z });
    return !!l && LIQUID_SPECS[l.liquid].dps >= 30;
  };
  /** Out of its depth standing at `p` (bots stepping down: BotWorldView.deepAt). */
  private readonly deepAt = (p: Vec3): boolean => !!liquidAt(this.liquids, { x: p.x, y: p.y + 1, z: p.z });

  /** In the play area and not out of its depth: a lake's bed is in play where a way leads up out of it, but nobody starts down there. */
  private startable(p: Vec3): boolean {
    return this.inPlay(p) && !(this.liquids.length > 0 && this.deepAt(p));
  }
  /** Low-gravity (or heavy) zones: movement falls by their factor inside. */
  private readonly gravityZones: GravityZone[];
  private readonly mounts: MountRt[] = [];
  /** Collider handle -> mount, so shots and blasts can hurt vehicles. */
  private readonly mountBodies = new Map<number, MountRt>();
  /** Air drop: who has had this round's start in the plane, and where each bot aboard means to jump (target, last distance). */
  private readonly airdropped = new Set<number>();
  private readonly planeDrops = new Map<number, { target: Vec3; prev?: number; at?: number }>();
  /** The tick each rider was last told they can't jump out here (the hint isn't repeated every tick the key is held). */
  private readonly dropHints = new Map<number, number>();
  private nextProjectileId = 1;
  private covers: Cover[] = [];
  private ices: IceBlock[] = [];
  /** A harpoon's reel is under way on someone (Combatant.reel): stepReels has work. */
  private reeling = false;
  private nextIceId = 1;
  /** The match holds a Rewind Mine: everybody's last 3 s are remembered (recordPast). Without one, nothing is. */
  rewinds = false;
  /** Ammo boxes: placed crates and deployed ones (sim/resupply.ts). */
  private boxes: AmmoBox[] = [];
  private nextBoxId = 1;
  /** Cook-off blasts still to go off: when, where, whose. */
  private cookOffs: { tick: number; at: Vec3; owner: number | null }[] = [];
  /** UAV sweeps running: side (team, or one player in free-for-all) -> tick it ends. */
  private readonly uavUntil = new Map<string, number>();
  /** Counter-UAVs running: the jamming side -> tick it ends (everyone else's minimap is jammed). */
  private readonly jamUntil = new Map<string, number>();
  private nextCoverId = 1;
  /** Positions of everyone at recent ticks, for lag-compensated hitscan. */
  /**
   * Where everyone was over the last HISTORY_TICKS ticks (lag compensation), as a ring: each tick reuses the
   * oldest entry's map and position objects instead of making new ones (they lived just long enough to be
   * promoted out of the young generation, then died: work for the full collections behind the hiccups).
   */
  private readonly history: { tick: number; at: Map<number, PastBody>; pool: Map<number, PastBody> }[] = [];
  /** Bot AI time spent in the most recent tick, for instrumentation. */
  lastAiMs = 0;

  /**
   * The in-game bot debug view's frame (`?botdebug=1`, host or offline: bots/debugView.ts), built only when the page
   * asks (a few times a second while the view is on). Player Bots only.
   */
  botDebugFrame(): BotDebugFrame {
    this.botDebug ??= new BotDebugCollector();
    const d = this.director;
    const slots = this.slots;
    const tick = this.tick;
    return this.botDebug.frame({
      tick,
      *bots() {
        for (const c of slots) {
          if (!c?.bot || c.kind !== 'bot') continue;
          yield { slot: c.slot, faction: c.faction, pos: c.move.pos, alive: c.alive, brain: c.bot, role: d?.roleOf(c.slot) ?? null, callouts: d && c.faction ? d.calloutsFor(c.faction).recent(tick, TICK_RATE * 3) : [] };
        }
      },
    });
  }
  private botDebug: BotDebugCollector | null = null;
  /**
   * Slots that count as people watching for movement detail (load tests stand
   * bots in for players with it; see relaxedMove).
   */
  readonly watchers = new Set<number>();
  /** The movement environment handed to stepMovement, refilled per actor (applyInputs). */
  private readonly moveEnv: MoveEnv = { liquids: undefined, jet: false, ladders: undefined, scale: 1, gravity: 1, gravityZones: undefined, airJumps: undefined, jetpack: undefined, glider: undefined, autoChute: undefined, ground: undefined, jump: 1, stamina: 1, weaponMove: 1, locomotion: undefined, float: undefined };
  /** Where the people (and watchers) are this tick, in big matches only (relaxedMove). */
  private watched: Vec3[] | null = null;
  /** The cuts buried tunnels make in the ground (groundBore.ts): bots in or over one never move coarsely (relaxedMove). */
  private get groundBores(): readonly GroundCut[] {
    return this.map.terrain ? mapGroundBores(this.map).cuts : NO_BORES;
  }
  /** The terrain's height, for coarse moves (relaxedMove), on maps with terrain. */
  private groundFn: GroundHeight | null | undefined;
  private get groundAt(): GroundHeight | null {
    if (this.groundFn === undefined) {
      const t = this.map.terrain;
      this.groundFn = t ? (x, z) => terrainHeightAt(t, x, z) : null;
    }
    return this.groundFn;
  }
  /** Objective rules (Capture the Flag, King of the Hill, Elimination); null in other modes. */
  readonly mode: ModeLogic | null;
  /** The map's track (its path used as a track, `race`), if it has one: vehicles grip better on the road, and ambient NPC cars lap it. */
  private readonly road: TrackGeometry | null;
  /** Routes and roads bots driving vehicles follow (bots/guides.ts). */
  private readonly guides: readonly Guide[];
  /** Ambient cars: NPC-driven vehicles lapping the track in any mode (mount index, driver, ticks stuck). */
  private readonly ambient: { mount: number; driver: TrackDriver; stuck: number }[] = [];
  /** Recent gunfire and explosions, for bots' hearing. */
  private noises: NoiseView[] = [];
  /** Blasts of force being wound up (the Repulsion Cannon's wail), kept half a second: what bots in front of them hear (wailsFor). */
  private wails: WailView[] = [];
  /** Recent footsteps (bots/notice.ts STEPS), for bots' noticing; and each mover's last place, time in the air and next step. */
  private steps: StepView[] = [];
  private readonly stepX = new Float64Array(MAX_PLAYER_SLOTS).fill(NaN);
  private readonly stepZ = new Float64Array(MAX_PLAYER_SLOTS);
  private readonly stepAir = new Float64Array(MAX_PLAYER_SLOTS);
  private readonly stepNext = new Float64Array(MAX_PLAYER_SLOTS);
  /**
   * A stream's small splashes, one sent per shooter (sim/smallSplash.ts; docs/LOOK.md "Small splashes"): a stream's
   * splashes go out as the ones the clients draw. `merged` counts the ones left out (perf tools).
   */
  readonly splashThin = new SplashThin();
  /** Classes (rules.classes): loadouts, abilities and class bots; null without classes. */
  readonly classes: ClassPlay | null;

  /** A solo test on a range (MatchOptions `lean`). */
  readonly lean: boolean;
  /** A lean match's navmesh, made when first asked for (the process's navCache, else built), its flags set. */
  private makeNav(): NavWorld {
    const nav = loadMapNav(this.map, this.geometry, this.envShapes, this.phys, this.opts.nav).nav;
    this.markNav(nav);
    return nav;
  }
  private markNav(nav: NavWorld): void {
    nav.markOpenings([...this.scenario.openings(), ...this.scenario.surfaces()], this.scenario.openings().length);
    nav.markLifts(liftLinks(this.map));
    // (NAV-PLANKS: ground behind something you can break through is in the play area, not cut off.)
    nav.joinThrough([
      ...this.map.entities.flatMap((e) => (e.kind === 'block' && e.behaviour === 'breakable' ? [oboxAabb(blockOBox(e))] : [])),
      ...cachedWallSections(this.map, this.geometry).map((w) => oboxAabb(w.bounds)),
    ]);
  }
  /** The navmesh came from `opts.nav` (built ahead) or the process's navCache, not built at load. */
  readonly navReused: boolean;
  /** The navmesh built at load, as data (a browser host keeps it in its storage: client game/navCache.ts); null when reused. Set it to null once kept. */
  navBuilt: PrebuiltNav | null;

  /** Dual wielding is in play in this match (rules.ts akimboReady when it was made, or MatchOptions.akimbo); the rule decides on top. */
  private readonly pairs: boolean;
  /** The combat rules this match plays (sim/combatRules.ts: the host's, else the map's, else the standard; GUNPLAY G5). */
  readonly combat: CombatPlay;

  /** Requires initPhysics() and initNavigation() to have resolved. */
  constructor(
    readonly map: MapDocument,
    readonly rules: MatchRules = DEFAULT_DEATHMATCH_RULES,
    readonly seed = 1,
    /**
     * `startGate`: hold the start until every person has loaded (`ready`:
     * players and spectators alike, so a match only spectators watch starts
     * once they have), at most START_WAIT_SECONDS, then count down; every
     * later round counts down too. Off (play at once) for headless matches
     * and tests. `nav`: a navmesh built ahead from this map (MapMaker's navigation check, for its Test; a browser
     * host's storage): taken instead of building one when it was built from the same (sim/mapNav.ts navInputKey;
     * `navReused`), as the process's navCache is.
     */
    private readonly opts: {
      startGate?: boolean;
      nav?: PrebuiltNav | null;
      drive?: 'classic' | 'rigid' | 'own';
      /** Dual wielding on or off for this match whatever rules.ts akimboReady says (the client's `?akimbo=1`). */ akimbo?: boolean;
      /**
       * A solo test on a range (the Armory's Practice range and Test my loadout: main.ts playRange; owner, 2026-11-28:
       * "not running code that is unnecessary"): no navmesh until something asks for one (no bots: nothing does), no
       * bot thinking with no bots, no countdown once loaded, the play area by its bounds only. Everything a shot does is
       * as in any match.
       */
      lean?: boolean;
      /**
       * Every small splash sent as its own `explode` event, as before the match merged a stream's (false; the client's
       * `?perfoff=splashnet`, for measuring). Default: merged (Match.explode, sim/smallSplash.ts).
       */
      splashNet?: boolean;
      /**
       * Bullets hit props by their real shape (sim/propShotShapes.ts): reads a prop model file (relative to the client's
       * public folder) for its shot shape, built once for the map. Unset: props are their boxes to shots, as before.
       */
      propMeshes?: PropMeshReader;
    } = {},
  ) {
    this.pairs = opts.akimbo ?? akimboReady();
    this.geometry = buildMapGeometry(map);
    this.killY = mapKillY(this.geometry, map);
    this.phys = matchPhysics(rules, map);
    this.combat = combatRulesOf(rules, map);
    this.envShapes = environmentShapes(map);
    this.physics = new PhysicsWorld(this.geometry, mapTerrainMesh(map), this.envShapes);
    if (opts.propMeshes) {
      this.propShots = PropShotShapes.build(map, opts.propMeshes);
      this.physics.usePropShots(this.propShots, map);
    }
    this.sight = new SightCache(this.physics);
    // Bots plan around breakable props too (they are scenario colliders, not static geometry).
    this.lean = !!opts.lean;
    if (this.lean) {
      this.navReused = false;
      this.navBuilt = null;
    } else {
      const nav = loadMapNav(map, this.geometry, this.envShapes, this.phys, opts.nav);
      this.navNow = nav.nav;
      this.navReused = nav.reused;
      this.navBuilt = nav.built;
    }
    this.rng = createRng(seed);
    this.spawnPoints = map.entities
      .filter((e) => e.kind === 'spawn')
      .map((e) => ({ pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, yaw: e.yaw, team: e.faction }));
    const solid: FacingRay = (o, d, max) => this.physics.raycastWorld(o, d, max);
    const walled = this.spawnPoints.filter((sp) => looksAtWall(sp.pos, sp.yaw, solid));
    const discs = rules.weapons === 'discs' || rules.startingWeapons.includes(ARENA_DISC) || map.entities.some((e) => e.kind === 'pickup' && e.item === 'core.weapon_arena_disc');
    this.pickups = [];
    for (const e of map.entities) {
      if (e.kind !== 'pickup') continue;
      const item = getItem(e.item);
      if (!item) continue;
      // A placed Ammo Box is a resupply crate, not a pickup (sim/resupply.ts; not where weapons are restricted).
      if (isAmmoBoxPickup(e)) {
        if (!restrictedWeapons(rules)) this.addBox('placed', { x: e.position[0], y: e.position[1], z: e.position[2] }, 0, null, e.id, Math.round(Math.max(item.respawnSeconds, e.respawnSeconds ?? 0, 20) * TICK_RATE));
        continue;
      }
      const p: PickupState = { id: e.id, item, placed: item, pool: null, rolls: 0, entity: { item: e.item, random: e.random, keepFixed: e.keepFixed }, pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, respawnTicks: Math.round((e.respawnSeconds ?? item.respawnSeconds) * TICK_RATE), availableAt: 0, enabled: true };
      if (item.effect.kind === 'powerup' && powerupOff(rules, item.effect.powerup)) p.ruledOut = true;
      // Nor anything lies about that nobody could take: other weapons, ammo and grenades under Spears only or in Disc Arena, disc powers where nobody throws discs.
      const kind = item.effect.kind;
      if ((restrictedWeapons(rules) && (kind === 'weapon' || kind === 'ammo' || kind === 'throwable')) || (kind === 'disc' && !discs)) p.ruledOut = true;
      this.pickups.push(p);
    }
    this.repool();
    for (const e of map.entities) {
      if (e.kind !== 'prop') continue;
      // Environment species carry their own concealment cylinder (content/environment.ts); props read their size.
      const env = getEnvSpecies(e.model);
      if (env) {
        if (env.conceals) this.hide({ x: e.position[0], z: e.position[2], r: env.conceals.radius * e.scale, y0: e.position[1] - 0.3, y1: e.position[1] + env.conceals.height * e.scale });
        continue;
      }
      const def = getProp(e.model);
      if (!def?.conceals) continue;
      this.hide({ x: e.position[0], z: e.position[2], r: (Math.min(def.size[0], def.size[2]) * e.scale) / 2, y0: e.position[1] - 0.3, y1: e.position[1] + def.size[1] * e.scale });
    }
    map.entities.forEach((e, index) => {
      if (e.kind !== 'mount') return;
      const def = getMountDef(e.model);
      if (def) this.addMount(index, def, { x: e.position[0], y: e.position[1], z: e.position[2] }, e.yaw, e.faction, e.respawnSeconds, !!e.onWater && !!def.vehicle);
    });
    this.road = trackGeometry(map);
    this.guides = vehicleGuides(map.paths);
    // Ambient cars (any mode): out on the track at first; wrecked ones come back in the pit lane.
    if (this.road) {
      const base = map.entities.length;
      for (const [i, car] of ambientCarEntities(map).entries()) {
        const def = getMountDef(car.entity.model);
        if (!def) continue;
        const index = this.mounts.length;
        this.addMount(base + i, def, { x: car.entity.position[0], y: car.entity.position[1], z: car.entity.position[2] }, car.entity.yaw, null, 12);
        this.mounts[index]!.home = { pos: { x: car.pit[0], y: car.pit[1], z: car.pit[2] }, yaw: car.pitYaw };
        this.mounts[index]!.ambient = true;
        this.ambient.push({ mount: index, driver: new TrackDriver(((i % 3) - 1) * 0.4, 0.86 + (i % 4) * 0.04), stuck: 0 });
      }
    }
    // Transport planes: mounts that fly their route, can't be hurt and don't block anything.
    map.entities.forEach((e, index) => {
      if (e.kind !== 'airplane') return;
      const route = airRoute(e);
      const pose = routePose(route, 0);
      this.addMount(index, airCraftDef(e.craft), { x: pose.pos.x, y: pose.pos.y, z: pose.pos.z }, pose.yaw, null, null);
      const m = this.mounts[this.mounts.length - 1]!;
      m.route = route;
      m.airdrop = e.airdrop;
      this.physics.setBoxEnabled(m.body, false);
    });
    // Lunar: stronger jump pads (client prediction scales them the same).
    this.pads = mapPads(map.entities, rules.lunar ? LUNAR_PAD_BOOST : 1);
    this.ladders = mapLadders(map.entities);
    this.ziplines = mapZiplines(map.entities);
    this.zipRides = this.ziplines.flatMap((z) => ziplineLinks([z], this.physics).map((l) => ({ ...l, ...(z.team ? { team: z.team } : {}) })));
    this.liquids = mapLiquids(map.entities, map.terrain, map.paths);
    this.gravityZones = mapGravityZones(map.entities);
    this.phaseEndTick = this.roundEndTick();
    if (opts.startGate) {
      this.phase = 'waiting';
      this.phaseEndTick = START_WAIT_SECONDS * TICK_RATE;
    }
    const match = this;
    // Breakable walls are worked out from the geometry already built (sim/breakWalls.ts; the scenario's bodies read them).
    cachedWallSections(map, this.geometry);
    this.scenario = new Scenario(map, this.physics, {
      get tick() {
        return match.tick;
      },
      players: () => this.combatants().map((c) => ({ slot: c.slot, alive: c.alive, pos: c.move.pos, team: c.faction })),
      actors: () => this.actors().map((c) => ({ slot: c.slot, alive: c.alive, pos: c.move.pos, team: c.faction })),
      teamOf: (slot) => this.actor(slot)?.faction ?? null,
      hurt: (slot, amount, weapon) => {
        const c = this.actor(slot);
        if (c) this.damage(c, amount, null, weapon);
      },
      push: (slot, dir, speed) => {
        const c = this.actor(slot);
        if (c?.alive) this.push(c, dir, speed);
      },
      blast: (at, radius, damage, edge, owner, weapon) => {
        this.pendingEvents.push({ e: 'explode', s: owner ?? -1, p: tuple(at), r: radius, ...(weapon ? { w: weapon } : {}) });
        this.splash(at, radius, damage, edge, owner === null ? null : (this.actor(owner) ?? null), weapon, 1, blastKnockback({ splashDamage: damage }));
      },
      endRound: (winner, outcome, next) => {
        // A map that offers co-op tells its mission there: its "players win" or "lose" is no end of a team match or a wave game played on it.
        if (outcome && !next && !this.rules.missionEnds && this.rules.mode !== 'core.coop' && this.map.metadata.supportedModes.includes('core.coop')) return;
        this.endRound(winner, outcome, next);
      },
      encounter: (id, op, order) => {
        if (op === 'start') this.encounters.start(id);
        else if (op === 'stop') this.encounters.stop(id);
        else if (order) this.encounters.setOrder(id, order);
      },
      encounterAlive: (id) => this.encounters.alive(id),
      budgetWarning: (text) => this.budgetWarning(`logic:${text}`, text),
      setPickupEnabled: (id, enabled) => {
        const p = this.pickups.find((q) => q.id === id);
        if (p) p.enabled = enabled;
      },
      emit: (ev) => this.pendingEvents.push(ev),
    });
    // Whoever starts at one that looks at a wall faces the nearest open direction (sim/spawnFacing.ts), now that doors and
    // what can be broken stand too. The start's own yaw stays what it is chosen and shared by (besideSpot).
    for (const sp of walled) {
      const facing = openFacing(sp.pos, sp.yaw, solid);
      if (facing !== sp.yaw) sp.facing = facing;
    }
    // Doors and walls that block paths, and lift rides, as navmesh flags: a bot's route can keep out of the ones shut
    // to it, and off a lift it's tired of waiting for (a lean match's when it makes its navmesh: makeNav).
    if (this.navNow) this.markNav(this.navNow);
    this.encounters = new Encounters(map, {
      get tick() {
        return match.tick;
      },
      get nav() {
        return match.nav;
      },
      players: () => this.combatants().filter((c) => c.alive).map((c) => ({ slot: c.slot, pos: c.move.pos })),
      hostiles: (faction) => this.actors().filter((c) => c.alive && relation(this.factions, faction, c.faction) === 'enemy').map((c) => ({ id: c.slot, pos: c.move.pos })),
      spawnNpc: (e, role, pos, yaw) => this.spawnNpc(e, role, pos, yaw),
      npc: (id) => {
        const c = this.npcs.get(id);
        return c && { alive: c.alive, pos: c.move.pos, brain: c.bot! };
      },
      inShutDoor: (pos) => this.scenario.inShutDoor(pos, PLAYER.radius),
      entityPos: (id) => {
        const e = map.entities.find((x) => x.id === id);
        return e && { x: e.position[0], y: e.position[1], z: e.position[2] };
      },
      fire: (event, target, instigator) => this.scenario.fire(event, target, instigator),
      random: () => this.rng(),
    });
    const modeHost: ModeHost | null = this.teams || rules.mode === 'core.lastman'
      ? {
          get tick() {
            return match.tick;
          },
          teams: this.teams ?? [],
          rules,
          map,
          killY: this.killY,
          combatants: () => this.combatants(),
          emit: (ev) => this.pendingEvents.push(ev),
          endRound: (winner, why) => (winner === undefined ? this.endRound() : this.endRound(undefined, undefined, undefined, winner, why)),
          endFor: (slot) => this.endRound(slot),
          scoreLimitReached: () => this.scoreLimitReached(),
          hurt: (c, amount, cause) => this.damage(c, amount, null, cause),
          newRound: () => this.powerBack(),
          respawn: (c) => {
            this.leaveMount(c, false);
            this.spawn(c);
          },
          groundBelow: (p) => {
            const hit = this.physics.raycastHit(p, { x: 0, y: -1, z: 0 }, 8);
            return hit ? p.y - hit.dist : null;
          },
          deadly: (p) => {
            const l = this.liquids.length ? liquidAt(this.liquids, { x: p.x, y: p.y + 0.3, z: p.z }) : null;
            return !!l && LIQUID_SPECS[l.liquid].dps >= 30;
          },
          path: (a, b) => this.nav.findPath(a, b),
          floorNear: (p, reach) => this.nav.closestPoint(p, { x: reach, y: 2, z: reach }),
          explode: (at, radius, damage, by) => {
            this.pendingEvents.push({ e: 'explode', s: by?.slot ?? -1, p: tuple(at), r: radius, w: 'core.bomb' });
            this.splash(at, radius, damage, damage * 0.15, by, 'core.bomb', 1, 12);
          },
          physics: this.physics,
          spawnPoints: this.spawnPoints,
          rebuildNav: (extra) => this.rebuildNav(extra),
          retrip: () => {
            this.trips = null;
          },
          playedTicks: () => this.tick - this.liveFrom,
          forgetDue: () => {
            for (const s of [...this.spectators.values(), ...this.leavers.values()]) delete s.due;
          },
          owed: (team) =>
            [...this.spectators.values(), ...this.leavers.values()].some(
              (s) => !!s.due && s.team === team && s.match === this.matchNo && this.tick - (s.gone ?? this.tick) < AWAY.holdSeconds * TICK_RATE,
            ),
        }
      : null;
    this.turned = modeHost && turnedOn(rules) ? new TurnedMode(modeHost, this.turnedHost()) : null;
    this.mode = this.turned ?? (modeHost && createMode(rules.mode, modeHost));
    const enemies = waveEnemies(rules);
    this.zombies = enemies ? this.waveDirector(enemies) : null;
    this.classes = classesInPlay(rules) ? this.classDirector() : null;
    this.roulette = rouletteOn(rules) ? this.rouletteDirector() : null;
  }

  /** Holdout where the fallen turn (sim/modes/turned.ts): `mode`, where it is that; null in any other match. */
  readonly turned: TurnedMode | null;

  /**
   * Roulette (sim/roulette.ts): decks, rolls, picks, tokens, the awards and Lunar's gravity storm, when the match
   * plays it (the Roulette mode, or `rules.roulette` in another).
   */
  readonly roulette: RouletteDirector | null;

  /** End-of-match awards and the revenge and nemesis callouts (sim/awards.ts), every mode. */
  readonly awards = new MatchAwards();
  /** Assists in every mode (sim/squadScores.ts AssistTracker): who hurt whom lately. */
  private readonly assistHits = new AssistTracker();

  private rouletteDirector(): RouletteDirector {
    const match = this;
    const base = this.phys.gravity;
    return new RouletteDirector({
      seed: this.seed,
      get rules() {
        return match.rules;
      },
      tick: () => match.tick,
      emit: (ev) => match.pendingEvents.push(ev),
      weaponSet: () => match.weaponSet,
      baseGravity: base,
      taken: (slot) => this.charactersTaken(slot),
    });
  }

  /** Roulette, Swap on kill: `c` becomes `look` at once, keeping its share of health and its weapons. */
  private swapLook(c: Combatant, look: string): void {
    if (this.bare(c)) return;
    const share = c.maxHealth > 0 ? c.health / c.maxHealth : 1;
    c.look = look;
    this.roulette?.took(c.slot, lookBase(look));
    this.applyBodySize(c);
    c.health = Math.max(1, Math.round(share * c.maxHealth));
    if (c.bot) c.bot.playAs(this.bodyProfile(c));
    this.pendingEvents.push({ e: 'rl', a: 'swap', s: c.slot, l: look });
  }

  /**
   * Bots play to their body (docs/BOT_AI_PLAN.md Phase B; Roulette deals a new one every life): the look's own
   * personality, then a small body flanks (a lone wolf that roams wide), a large one pushes (more aggressive, closes in,
   * keeps after its target).
   */
  private bodyProfile(c: Combatant): BotProfile {
    const base = c.bot!.baseProfile;
    const own = profileFor(c.look, base, c.botSet?.style ?? this.rules.botStyle);
    if (c.size < 0.9) return { ...own, aggression: Math.max(0, own.aggression - 10), exploration: Math.min(100, own.exploration + 20), rangePreference: Math.min(100, own.rangePreference + 5), tags: [...new Set([...own.tags.filter((t) => t !== 'GRUNT' && t !== 'BERSERKER'), 'LONE_WOLF'])] };
    if (c.size > 1.1) return { ...own, aggression: Math.min(100, own.aggression + 20), pursuitPersistence: Math.min(100, own.pursuitPersistence + 20), riskTolerance: Math.min(100, own.riskTolerance + 15), rangePreference: Math.max(0, own.rangePreference - 20), tags: own.tags.filter((t) => t !== 'LONE_WOLF' && t !== 'COWARD' && t !== 'CAMPER') };
    return own;
  }

  /** A vehicle as a track driver sees it. */
  private trackVehicle(m: MountRt): DrivenVehicle {
    return { pos: m.pos, yaw: m.yaw, speed: m.speed, maxSpeed: m.def.vehicle?.maxSpeed ?? 0 };
  }

  /** Other vehicles out and about near `m` (for a track driver's overtaking). */
  private vehiclesNear(m: MountRt): DrivenVehicle[] {
    const out: DrivenVehicle[] = [];
    for (const o of this.mounts) if (o !== m && o.alive && o.def.vehicle && Math.abs(o.pos.x - m.pos.x) < 40 && Math.abs(o.pos.z - m.pos.z) < 40) out.push(this.trackVehicle(o));
    return out;
  }

  /**
   * Ambient cars: each one nobody has taken the wheel of drives the track
   * (TrackDriver). One stuck for a while (or lost far off the road) is
   * taken back to the pit lane; wrecked ones come back there on their own.
   */
  private driveAmbient(track: TrackGeometry): void {
    for (const a of this.ambient) {
      const m = this.mounts[a.mount]!;
      if (!m.alive) continue;
      const driverSeat = m.def.seats.findIndex((s) => s.role === 'driver');
      if (driverSeat >= 0 && m.seats[driverSeat] !== null) continue;
      // (Stopped by an EMP: standing by order, not stuck.)
      if (this.stopped(m)) continue;
      const d = a.driver.drive(track, this.trackVehicle(m), this.tick, this.vehiclesNear(m));
      m.drive = { forward: d.forward, right: d.right, brake: d.brake };
      const near = track.nearest(m.pos.x, m.pos.z, 100);
      a.stuck = Math.abs(m.speed) < 1 || !near || near.dist > track.width / 2 + 40 ? a.stuck + 1 : 0;
      if (a.stuck > TICK_RATE * 8) {
        a.stuck = 0;
        for (const slot of m.seats) if (slot !== null) this.leaveMount(this.actor(slot)!, true);
        this.respawnMount(m);
      }
    }
  }

  /** Classes: what the class rules may see and do in the match. */
  private classDirector(): ClassPlay {
    const match = this;
    return new ClassPlay({
      get tick() {
        return match.tick;
      },
      rules: this.rules,
      get teams() {
        return match.teams;
      },
      combatants: () => this.combatants(),
      hostile: (a, b) => this.hostile(a, b),
      emit: (ev) => this.pendingEvents.push(ev),
      groundBelow: (p) => {
        const hit = this.physics.raycastHit(p, { x: 0, y: -1, z: 0 }, 4);
        return hit ? p.y - hit.dist : null;
      },
      lineOfSight: (a, b) => this.physics.lineOfSight(a, b),
      buildSentry: (c, at, yaw) => this.buildSentry(c, at, yaw),
      sentryOf: (slot) => {
        const m = this.mounts.find((x) => x.builtBy === slot && x.alive);
        return m ? m.pos : null;
      },
      removeSentry: (slot) => {
        const m = this.mounts.find((x) => x.builtBy === slot);
        if (m?.alive) {
          m.alive = false;
          m.health = 0;
          m.respawnAt = Infinity;
          this.physics.setBoxEnabled(m.body, false);
          this.physics.commit();
        }
      },
    });
  }

  /**
   * Classes: a Mechanic's sentry, on the floor at `at` facing `yaw`, on their
   * side (credit for its kills is theirs). Each builder has one: building
   * again moves it. False when someone or something is in the way.
   */
  private buildSentry(c: Combatant, at: Vec3, yaw: number): boolean {
    const def = MOUNT_DEFS.sentry;
    const half = { x: def.half[0], y: def.half[1], z: def.half[2] };
    if (!this.physics.headroom({ x: at.x, y: at.y + 0.05, z: at.z }, half.y * 2, Math.max(half.x, half.z))) return false;
    if (this.actors().some((o) => o.alive && horizontalDistance(o.move.pos, at) < half.x + PLAYER.radius && Math.abs(o.move.pos.y - at.y) < 1.5)) return false;
    let m = this.mounts.find((x) => x.builtBy === c.slot);
    if (!m) {
      this.addMount(BUILT_MOUNT_BASE + c.slot, def, at, yaw, c.faction, Infinity);
      m = this.mounts[this.mounts.length - 1]!;
      m.builtBy = c.slot;
    }
    m.faction = c.faction;
    m.home = { pos: { ...at }, yaw };
    this.respawnMount(m);
    this.physics.commit();
    return true;
  }

  /**
   * A fresh navmesh with extra obstacles (Fort Wars forts); bots replan on it.
   * Recast rebuilds the whole mesh, which on big terrain maps takes seconds,
   * so those keep the mesh they have (false).
   */
  private rebuildNav(extra: readonly WorldBox[]): boolean {
    const t = this.map.terrain;
    const xs = this.geometry.filter((b) => b.sourceId !== 'ground').flatMap((b) => [b.min[0], b.max[0]]);
    const zs = this.geometry.filter((b) => b.sourceId !== 'ground').flatMap((b) => [b.min[2], b.max[2]]);
    if (t) {
      xs.push(t.origin[0], t.origin[0] + (t.cols - 1) * t.spacing);
      zs.push(t.origin[1], t.origin[1] + (t.rows - 1) * t.spacing);
    }
    const area = xs.length ? (Math.max(...xs) - Math.min(...xs)) * (Math.max(...zs) - Math.min(...zs)) : 0;
    if (area > NAV_REBUILD_MAX_AREA) return false;
    const old = this.navNow;
    this.nav = buildMapNav(this.map, this.geometry, this.physics, this.envShapes, this.phys, extra, false);
    old?.destroy();
    this.markNav(this.nav);
    this.nav.places();
    this.sight.clear();
    // (The trips' corridors again, on the new navmesh, the next time they are asked for.)
    this.trips = null;
    return true;
  }

  /** Zombies and Horde: where one of a wave stands, null once it is down. */
  private waveNpcAt(id: number): Vec3 | null {
    const c = this.npcs.get(id);
    return c?.alive ? c.move.pos : null;
  }

  /**
   * The waves of Zombies and Horde (sim/holdout.ts): the spawner the director raises them through, and its link to the
   * match. Soldiers are the NPC roles' own, with their bot brains.
   */
  private waveDirector(enemies: WaveEnemies): ZombieSurvival {
    const kind = WAVE_KINDS[enemies];
    const horde = EncounterSchema.parse({ id: enemies === 'soldiers' ? 'horde_wave' : 'zombie_horde', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: mapFactions(this.map)[0]?.id ?? 'syndicate' });
    const match = this;
    return new ZombieSurvival(
      {
        ...this.riseHost(horde, kind),
        get tick() {
          return match.tick;
        },
        players: () => this.combatants().map((c) => ({ slot: c.slot, alive: c.alive, pos: c.move.pos, eye: { x: c.move.pos.x, y: c.move.pos.y + PLAYER.eyeHeight, z: c.move.pos.z }, bot: c.kind === 'bot' })),
        revive: (slot) => {
          const c = this.slots[slot];
          if (c && !c.alive) this.spawn(c);
        },
        cleared: () => this.resupplySide(),
        emit: (ev) => this.pendingEvents.push(ev),
        defeat: () => this.endRound(null, 'defeat'),
      },
      !kind.tellKills
        ? kind.tuning
        : {
            ...kind.tuning,
            overLine: (w) => {
              const k = this.combatants().reduce((n, c) => n + c.kills, 0);
              return `${kind.tuning.overLine(w)} · ${k} kill${k === 1 ? '' : 's'}`;
            },
          },
    );
  }

  /** How one of the enemies who come for the players is raised, looked after and taken away (`horde`: whose side it is on). */
  private riseHost(horde: EncounterEntity, kind: WaveKind): RiseHost {
    let spots: Vec3[] | null = null;
    const match = this;
    return {
      get tick() {
        return match.tick;
      },
      // The map's NPC spawners (their vents, hatches and burrows) and spawn points, then open floor all over.
      spawnSpots: () =>
        (spots ??= [
          ...this.map.entities.filter((e) => e.kind === 'encounter' || e.kind === 'spawn').map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] })),
          ...this.dryPlaces(),
        ]),
      inPlay: (p) => this.inPlay(p, true),
      sees: (a, b) => this.physics.lineOfSight(a, b),
      spawnZombie: (pos, wave) => {
        let soldiers = 0;
        for (const c of this.npcs.values()) if (c.alive && c.npc?.role !== 'zombie') soldiers++;
        const side = zombieHeadcount(this.combatants().map((c) => ({ bot: c.kind === 'bot' })));
        const role = kind.role(wave, side, soldiers, () => this.rng());
        const id = this.spawnNpc(horde, role, pos, this.rng() * Math.PI * 2);
        const c = id === null ? undefined : this.npcs.get(id);
        if (!c) return null;
        const tough = waveToughness(role, wave);
        c.health = c.maxHealth = Math.round(c.maxHealth * tough.health);
        c.speedMul *= tough.speed;
        return id;
      },
      zombieAt: (id) => this.waveNpcAt(id),
      fighting: (id) => {
        const c = this.npcs.get(id);
        return !!c && this.waveSoldier(c) && match.tick - (this.lastShot.get(id) ?? -Infinity) < SOLDIER_FIGHT_TICKS;
      },
      takeAway: (id) => this.removeNpc(id),
      random: () => this.rng(),
    };
  }

  /** What the turned side's zombies rise through (sim/modes/turned.ts): zombies as in the waves, and never in a room the living hold shut. */
  private turnedHost(): TurnedHost {
    const crowd = EncounterSchema.parse({ id: 'zombie_horde', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: TURNED_SIDES[1].id });
    const match = this;
    // What was found out about each place within the last seconds: what a tick's searches don't reach, the next ones do.
    const known = new Map<Vec3, { tick: number; ok: boolean }>();
    const spent = () => this.shutSearches.tick === this.tick && this.shutSearches.out;
    return {
      ...this.riseHost(crowd, WAVE_KINDS.zombies),
      get tick() {
        return match.tick;
      },
      inPlay: (p) => {
        const was = known.get(p);
        if (was && this.tick - was.tick < PLACE_KNOWN_TICKS) return was.ok;
        // (Nothing more is asked in a tick whose searches are used up: inPlay's own, for a place asked about first, cost as much.)
        if (spent()) return false;
        const shut = this.inPlay(p, true) ? this.shutInWith(p) : true;
        if (shut !== null) known.set(p, { tick: this.tick, ok: !shut });
        return shut === false;
      },
      spent,
      putOn: (c, side) => this.joinTeam(c, side),
    };
  }

  /**
   * Is `p` in a room one of the living holds shut? They get to it past no shut door, but to most of the map only through
   * one: what rose there would be in with them, behind their door. Null: this tick's searches ran out before it was known.
   */
  private shutInWith(p: Vec3): boolean | null {
    if (!this.scenario.anyShut(TURNED_SIDES[1].id)) return false;
    for (const c of this.combatants()) {
      if (!c.alive || this.bare(c)) continue;
      const behind = this.behindDoors(c);
      if (behind === false) continue;
      if (behind === null || !this.maySearch()) return null;
      if (this.openWay(c.move.pos, p)) return true;
    }
    return false;
  }

  /** The searches shutInWith made in `tick`, and whether it was refused one (`out`). */
  private shutSearches = { tick: -1, made: 0, out: false };

  /** One more search this tick? */
  private maySearch(): boolean {
    if (this.shutSearches.tick !== this.tick) this.shutSearches = { tick: this.tick, made: 0, out: false };
    if (this.shutSearches.made >= SHUT_IN_SEARCHES) this.shutSearches.out = true;
    else this.shutSearches.made++;
    return !this.shutSearches.out;
  }

  /** Who stands in a room held shut (shutInWith), as worked out within the last second. */
  private readonly shutIn = new Map<number, { tick: number; shut: boolean }>();

  /**
   * Is most of the map shut off from `c` by a door? Only what a door shuts off counts: a place with no way to it at all
   * (from a roof, another island, the air on the way down from a start up high) says nothing about a room. Counting those
   * too had most of a side shut in on maps without a door, and a rise asking about every place there (0.8 s in one tick).
   * Null: no searches left this tick.
   */
  private behindDoors(c: Combatant): boolean | null {
    const was = this.shutIn.get(c.slot);
    if (was && this.tick - was.tick < TICK_RATE) return was.shut;
    const all = this.nav.mainPlaces();
    // (A few places all over: most of them, as the room itself may hold one.)
    const n = Math.min(all.length, SHUT_IN_PLACES);
    let cut = 0;
    let open = 0;
    for (let i = 0; i < n; i++) {
      const to = all[Math.floor(((i + 0.5) * all.length) / n)]!;
      if (!this.maySearch()) return null;
      if (this.openWay(c.move.pos, to)) open++;
      else {
        this.shutSearches.made++;
        if (this.nav.findPath(c.move.pos, to)) cut++;
      }
    }
    const shut = cut > open;
    this.shutIn.set(c.slot, { tick: this.tick, shut });
    return shut;
  }

  /** A way over the ground from `a` to `b` through nothing that stands shut. */
  private openWay(a: Vec3, b: Vec3): boolean {
    const way = this.nav.findPath(a, b, this.scenario.openingsShut(TURNED_SIDES[1].id));
    return !!way && !this.scenario.shutAcross(way);
  }

  /** Has `c` turned (sim/modes/turned.ts)? They have their claws and nothing else: no pickups, seats, rewards. */
  private bare(c: Combatant): boolean {
    return !!this.turned?.has(c);
  }

  /** The breather after a wave: everyone standing back to full health and ammo, grenades topped up to the start's. */
  private resupplySide(): void {
    for (const c of this.combatants()) {
      if (!c.alive) continue;
      c.health = c.maxHealth;
      for (const w of c.weapons.values()) {
        w.mag = w.def.magazine;
        w.reserve = Math.max(w.reserve, w.def.reserveMax);
      }
      const kind = c.throwable?.kind ?? 'frag';
      if (this.rules.startingGrenades > 0 && classCarries(c.cls, kind)) c.throwable = { kind, count: Math.max(c.throwable?.count ?? 0, Math.min(this.rules.startingGrenades, THROWABLE_DEFS[kind].max)) };
    }
    this.pendingEvents.push({ e: 'msg', text: 'Resupplied: health, ammo and grenades', secs: 3 });
  }

  /** Open floor all over the map where a wave may rise: not under deep water. */
  private dryPlaces(): readonly Vec3[] {
    return this.liquids.length ? this.nav.places().filter((p) => !this.deepAt(p)) : this.nav.places();
  }

  private factionList?: readonly Faction[];

  /** The map's NPC factions (or the default enemy faction), after the teams in Team Deathmatch. */
  get factions(): readonly Faction[] {
    if (!this.factionList) {
      const npc = mapFactions(this.map);
      this.factionList = this.teams ? [...this.teams, ...npc.filter((f) => !this.teams!.some((t) => t.id === f.id))] : npc;
    }
    return this.factionList;
  }

  private teamList?: readonly Faction[] | null;

  /** The sides in team modes (2–8; Capture the Flag always has two); null in other modes. */
  get teams(): readonly Faction[] | null {
    if (this.teamList === undefined) this.teamList = hasSides(this.rules) ? matchTeams(this.map, this.rules) : null;
    return this.teamList;
  }

  /** Target players per team: the rules' sizes, or even teams. */
  teamTargets(): Map<string, number> {
    const teams = this.teams ?? [];
    return new Map(teams.map((t, i) => [t.id, (this.turned ? undefined : this.rules.teamSizes?.[i]) ?? 16]));
  }

  /**
   * Faction players join: everyone shares one side in co-op; deathmatch is
   * free-for-all; team modes put each newcomer on the team furthest below its
   * size (as a share of it, so a 12-player team fills alongside 2-player ones).
   */
  private get playerFaction(): string | null {
    return this.factionFor('bot');
  }

  /**
   * The team a newcomer joins. People follow the rules' team assignment
   * (fixed: the first person to `hostTeam`; random: any team with room);
   * bots, and people under 'balanced', go where playerFaction puts them.
   */
  private factionFor(kind: Combatant['kind']): string | null {
    if (this.turned) return this.sideNow(kind) ?? TURNED_SIDES[0].id;
    if (this.teams && kind === 'human') {
      const assign = this.rules.teamAssign;
      const people = this.combatants().filter((c) => c.kind === 'human').length;
      const fixed = this.rules.hostTeam;
      if (assign === 'fixed' && people === 0 && fixed !== undefined && Number.isInteger(fixed) && this.teams[fixed]) return this.teams[fixed].id;
      if (assign === 'random') {
        const targets = this.teamTargets();
        const open = this.teams.filter((t) => this.combatants().filter((c) => c.faction === t.id && c.kind === 'human').length < targets.get(t.id)!);
        const pool = open.length ? open : this.teams;
        return pool[Math.min(pool.length - 1, Math.floor(this.rng() * pool.length))]!.id;
      }
    }
    if (this.teams) {
      const targets = this.teamTargets();
      const count = (id: string) => this.combatants().filter((c) => c.faction === id).length;
      let best = this.teams[0]!.id;
      let bestFill = Infinity;
      for (const t of this.teams) {
        const fill = count(t.id) / targets.get(t.id)!;
        if (fill < bestFill - 1e-9) {
          bestFill = fill;
          best = t.id;
        }
      }
      return best;
    }
    return this.rules.mode === 'core.coop' || this.rules.mode === 'core.zombies' || this.rules.mode === 'core.horde' ? PLAYERS_FACTION : null;
  }

  /**
   * Where the fallen turn: the side whoever comes into the match now is on, whatever side was meant for them. Undefined:
   * that one, else the living. After the first seconds it is the turned side; but for a bot in the place one of the
   * living has just left (vacate).
   */
  private sideNow(kind: Combatant['kind']): string | undefined {
    if (!this.turned?.late() || this.phase !== 'playing') return undefined;
    const [living, turned] = TURNED_SIDES;
    const v = this.vacated.get(living.id);
    return kind === 'bot' && v?.tick === this.tick && v.up > 0 ? living.id : turned.id;
  }

  /**
   * Team Deathmatch's score: each team's points (kills, Roulette's bonus kills, the Leader variant's bounties), credited
   * to the team that earned them when they were earned. Roster changes never move them: a switch, a spectator, someone
   * leaving or coming back, a bot taking a place (docs/GAME_MODES.md, "Switching team"). A new match clears them.
   */
  private readonly teamPoints = new Map<string, number>();

  /** `team` earned `n` points (Team Deathmatch's ledger; objective modes keep their own score). */
  private creditTeam(team: string | null | undefined, n: number): void {
    if (!team || !n || !this.teams) return;
    this.teamPoints.set(team, (this.teamPoints.get(team) ?? 0) + n);
  }

  /** Points per team in Team Deathmatch (the ledger, teamPoints); objective modes keep their own score. */
  teamScores(): Map<string, number> {
    if (this.mode) return this.mode.teamScores();
    const out = new Map<string, number>((this.teams ?? []).map((t) => [t.id, 0]));
    for (const [team, n] of this.teamPoints) if (out.has(team)) out.set(team, out.get(team)! + n);
    return out;
  }

  private readonly hostility = new Map<string, boolean>();

  /** Should `a` attack (and be able to hurt) `b`? */
  hostile(a: Combatant, b: Combatant): boolean {
    if (a === b) return false;
    // Fast paths: deathmatch players fight everyone; same faction never fights.
    if (a.faction === null && b.faction === null) return true;
    if (a.faction === b.faction) return false;
    const key = `${a.faction}|${b.faction}`;
    let h = this.hostility.get(key);
    if (h === undefined) {
      h = relation(this.factions, a.faction, b.faction) === 'enemy';
      this.hostility.set(key, h);
    }
    return h;
  }

  /**
   * Can `a`'s shots, blasts, blades and fire hurt `b`? An enemy always; a teammate (anyone not hostile) only with
   * the match's friendly fire on, and never between NPCs and players (as `damage` rules). Hit tests use this, so with
   * friendly fire on a teammate in the line of fire takes the round (and stops it) instead of letting it through;
   * aiming, homing and bots' choice of target stay on `hostile`.
   */
  canHurt(a: Combatant, b: Combatant): boolean {
    if (a === b) return false;
    if (this.hostile(a, b)) return true;
    return (this.rules.friendlyFire ?? 'off') !== 'off' && !a.npc && !b.npc;
  }

  /** Players and NPCs. */
  actors(): Combatant[] {
    return [...this.combatants(), ...this.npcs.values()];
  }

  actor(id: number): Combatant | undefined {
    return id >= NPC_ID_BASE ? this.npcs.get(id) : (this.slots[id] ?? undefined);
  }

  /**
   * Is `c` still in their place in the match? Not once they have left it (Match.remove), even with someone new in
   * their slot: a newcomer is a new combatant. A body a bot plays for an away player, or took over where it stood
   * (setAway, handToBot), and a player back in theirs (comeBack) are the same combatant throughout.
   */
  private here(c: Combatant): boolean {
    return this.actor(c.slot) === c;
  }

  /**
   * Whose rules a round in flight goes by (audit A3 / BT04): its shooter's, on the team they fired it for. Usually
   * the shooter themselves. One who has left the match still stands for their round (the combatant is kept by it:
   * their team, stats and boosts as they left), so it passes their former teammates with friendly fire off, hurts
   * them by the setting with it on, and hits their enemies, as it would have; it is credited to nobody (damage and
   * kill ask `here`). One who has changed team since stands in as they were on the old team (a copy, so no credit either).
   */
  private firedBy(b: { by: Combatant; side: string | null }): Combatant {
    if (b.by.faction !== b.side) b.by = { ...b.by, faction: b.side };
    return b.by;
  }

  /**
   * A projectile's shooter while they are still in their place (case a: dead or respawned in it, the same combatant),
   * else null: no credit, ammo back, steering or facing for whoever has their slot now (BT04-P). firedBy is what it
   * goes by for who it strikes, trips on and hurts.
   */
  private shooterHere(p: { by: Combatant; side: string | null }): Combatant | null {
    const by = this.firedBy(p);
    return this.here(by) ? by : null;
  }

  /** The slot a projectile's events name: its shooter's while they are here, else -1 (as `impact`: nobody's). */
  private shotSlot(p: { owner: number; by: Combatant; side: string | null }): number {
    return this.shooterHere(p) ? p.owner : -1;
  }

  /** Recent NPC spawn ticks (the per-second and per-minute spawn budgets). */
  private npcSpawnTicks: number[] = [];

  private spawnNpc(e: EncounterEntity, role: NpcRole, pos: Vec3, yaw: number): number | null {
    // Map-wide NPC budgets: alive at once, and spawned per second and per minute. Callers try again later.
    let alive = 0;
    for (const n of this.npcs.values()) if (n.alive) alive++;
    if (alive >= RESOURCE_BUDGETS.activeNpcs) {
      this.budgetWarning('npcs', `${RESOURCE_BUDGETS.activeNpcs} NPCs alive at once: more wait until some fall`);
      return null;
    }
    const t = this.tick;
    this.npcSpawnTicks = this.npcSpawnTicks.filter((x) => x > t - 60 * TICK_RATE);
    const lastSecond = this.npcSpawnTicks.filter((x) => x > t - TICK_RATE).length;
    if (lastSecond >= RESOURCE_BUDGETS.npcSpawnsPerSecond || this.npcSpawnTicks.length >= RESOURCE_BUDGETS.npcSpawnsPerMinute) {
      this.budgetWarning('npcSpawns', `NPCs spawning faster than ${RESOURCE_BUDGETS.npcSpawnsPerSecond} a second or ${RESOURCE_BUDGETS.npcSpawnsPerMinute} a minute: spawns wait`);
      return null;
    }
    this.npcSpawnTicks.push(t);
    const spec = NPC_ROLE_SPECS[role];
    const id = this.nextNpcId++;
    const def = getWeapon(spec.weapon);
    const npcHit = npcHitbox(role, id, waveLook(this.rules, role));
    const c: Combatant = {
      ...this.blankCombatant(id, 'npc', spec.label),
      faction: e.faction,
      speedMul: spec.speed,
      npc: { encounter: e.id, role, removeAt: Infinity, damage: e.damage ?? 1 },
      move: { pos: { ...pos }, velY: 0, grounded: false },
      yaw,
      health: spec.health * (e.health ?? 1),
      maxHealth: spec.health * (e.health ?? 1),
      size: e.size ?? 1,
      // Hit as drawn: its creature body, its character look or the mannequin, at the role's scale.
      hitbox: npcHit.box,
      hitScale: npcHit.scale,
      alive: true,
      weapons: new Map([[weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 }]]),
      current: weaponCode(def),
    };
    c.bot = new BotBrain(id, NPC_ROLE_PROFILES[role], BOT_DIFFICULTIES[e.difficulty], this.seed);
    c.bot.onSpawn(yaw);
    this.npcs.set(id, c);
    return id;
  }

  private blankCombatant(slot: number, kind: Combatant['kind'], name: string, team?: string | null): Combatant {
    return {
      slot,
      kind,
      name,
      look: DEFAULT_LOOK,
      faction: kind === 'npc' ? null : (this.sideNow(kind) ?? (team !== undefined ? team : this.factionFor(kind))),
      speedMul: 1,
      size: 1,
      hitbox: DEFAULT_HITBOX.box,
      hitLook: DEFAULT_LOOK,
      hitScale: DEFAULT_HITBOX.scale,
      stats: classStats('standard'),
      maxHealth: PLAYER.maxHealth,
      collider: this.physics.createPlayerCollider(true),
      move: { pos: { x: 0, y: 0, z: 0 }, velY: 0, grounded: false },
      yaw: 0,
      pitch: 0,
      health: PLAYER.maxHealth,
      armor: 0,
      alive: false,
      respawnTick: 0,
      kills: 0,
      selfKills: 0,
      objective: 0,
      deaths: 0,
      assists: 0,
      weapons: new Map(),
      current: 0,
      throwable: null,
      fireCooldown: 0,
      fireCooldown2: 0,
      reloadTicks2: 0,
      semiLatch2: false,
      reload2: null,
      shieldUp: false,
      meleeCooldown: 0,
      punchedAt: -1000,
      throwCooldown: 0,
      reloadTicks: 0,
      raiseTicks: 0,
      speedTicks: 0,
      damageTicks: 0,
      power: noPowers(),
      bumpedAt: -1e9,
      prevButtons: 0,
      moveSpeed: 0,
      windup: 0,
      semiLatch: false,
      fireBuffer: 0,
      burstLeft: 0,
      burstTimer: 0,
      bloom: 0,
      gun: newGunState(),
      reload: null,
      burnTicks: 0,
      jetFuel: null,
      breath: 0,
      poisonTicks: 0,
      slowTicks: 0,
      impact: newImpact(),
      chill: 0,
      frozenTicks: 0,
      statusBy: null,
      statusWeapon: '',
      queue: [],
      lastSeq: 0,
      // The fields play sets later, present (undefined) from the start in one order, so every combatant keeps one
      // shape: added as they came up (hurt before or after being shot at, a hold to use or none, a seat), each order
      // was a hidden class of its own, and the hot loops over combatants (runBots, applyInputs, stepMovement) kept
      // deoptimizing and recompiling on the new ones, most in a clumped fight (clumpPerf.test.ts).
      streak: undefined,
      order: undefined,
      ice: undefined,
      float: undefined,
      past: undefined,
      glider: undefined,
      fallPeak: undefined,
      padFlight: undefined,
      lifted: undefined,
      liftFrom: undefined,
      spawns: undefined,
      discPower: undefined,
      knockedBy: undefined,
      spawnedAt: undefined,
      facedAt: undefined,
      shieldUntil: undefined,
      bot: undefined,
      moveOwed: undefined,
      thirdPerson: undefined,
      shoulder: undefined,
      cameraRoom: undefined,
      cameraReach: undefined,
      cameraLife: undefined,
      outsideTicks: undefined,
      shotAt: undefined,
      hurtAt: undefined,
      enemyHitAt: undefined,
      hold: undefined,
      useTick: undefined,
      mount: undefined,
      rideCrouch: undefined,
      resupplyAt: undefined,
      burstEvery: undefined,
      emoteUntil: undefined,
      sayAt: undefined,
      pingAt: undefined,
      lastPing: undefined,
      orderAt: undefined,
      modeSpeed: undefined,
    };
  }

  private removeNpc(id: number): void {
    const c = this.npcs.get(id);
    if (!c) return;
    this.physics.removeCollider(c.collider);
    this.npcs.delete(id);
    this.assistHits.leave(id);
  }

  private roundEndTick(): number {
    return this.rules.timeLimitSeconds > 0 ? this.tick + this.rules.timeLimitSeconds * TICK_RATE : Infinity;
  }

  combatants(): Combatant[] {
    return this.slots.filter((c): c is Combatant => c !== null);
  }

  /** `team`: the faction to join (default: the rules' team assignment). */
  /**
   * MapMaker's Play from here (editor/playFromHere.ts): put a player at a spot now, feet there and facing that way,
   * and start any life before play begins there too (the countdown's). Once play begins, the spawn points again.
   */
  startHere(c: Combatant, at: { pos: Vec3; yaw: number; pitch: number }): void {
    c.startAt = { pos: { ...at.pos }, yaw: at.yaw, pitch: at.pitch };
    if (!c.alive) return;
    // Out of a vehicle or the drop plane the spawn may have put them in: on foot, where asked.
    this.leaveMount(c, false);
    c.move = { pos: { ...at.pos }, velY: 0, grounded: false };
    c.yaw = at.yaw;
    c.pitch = at.pitch;
    c.facedAt = this.tick;
  }

  /** `left`: they are back in the match they left (leaver). */
  addHuman(name: string, look?: string, team?: string | null, left?: Spectator): Combatant | null {
    const c = this.addCombatant('human', name, team, undefined, left);
    if (c) this.chooseLook(c, validLookId(look), 'own');
    return c;
  }

  /**
   * `asCharacter`: play the look's own profile (under the match's bot style) instead of `profile` when it has one.
   * `o`: a bot of the host's bot set: its team (a faction ID), look, and own skill, style and squad.
   */
  addBot(name: string | ((look: string) => string), profile: BotProfile, difficulty: BotDifficulty = BOT_DIFFICULTIES.normal, asCharacter = false, o?: { team?: string; look?: string; botSet?: NonNullable<Combatant['botSet']>; mapCast?: boolean }): Combatant | null {
    const team = o?.team !== undefined && this.teams?.some((t) => t.id === o.team) ? o.team : undefined;
    const c = this.addCombatant('bot', typeof name === 'string' ? name : '', team);
    if (c) {
      const own = o?.look ? validLookId(o.look) : this.botLook(c.slot);
      const pick = !o?.look ? 'auto' : !o.mapCast ? 'host' : this.rules.mode === 'core.coop' ? 'story' : 'map';
      // A random bot is named after what it wears (BotFiller: the look's own name, else its theme's).
      if (typeof name === 'function') c.name = name(own);
      this.chooseLook(c, own, pick);
      if (o?.botSet) c.botSet = { ...o.botSet };
      const skill = c.botSet?.skill ? BOT_DIFFICULTIES[c.botSet.skill] : difficulty;
      c.bot = new BotBrain(c.slot, asCharacter ? profileFor(c.ownLook ?? c.look, profile, c.botSet?.style ?? this.rules.botStyle) : profile, skill, this.seed);
      c.bot.onSpawn(c.yaw);
      // Bots choose routes from the navmesh's sample places: build them now, not mid-match.
      this.nav.places();
      this.refreshRoles();
    }
    return c;
  }

  /** Every name in the match now: players, bots and spectators (bot naming skips them). */
  namesInUse(): string[] {
    return [...this.combatants().map((c) => c.name), ...[...this.spectators.values()].map((s) => s.name)];
  }

  /**
   * Which looks random bots wear (content/botNames.ts): the host's choice (rules.botCast), else the map's
   * (MapDocument.botCast); empty: every look.
   */
  get botCast(): readonly string[] {
    return this.rules.botCast ?? validBotCast(this.map.botCast);
  }

  /** Each cast's deal (botLookOrder over castLooks), by cast key. */
  private botDeals = new Map<string, string[]>();

  /**
   * A random bot's look for its slot: the match's own shuffle of the looks the bot-characters setting allows (all:
   * the whole core roster), each bot a different look until the pool runs out. The deal starts at the slot's place
   * and steps past characters anybody in the match has (people, a set's hand picks, a pick somebody waits for, the looks
   * of people who watch or may be back: sim/oneOfEach.ts).
   * The deal is of characters (base looks: Ziggy with ten looks is no likelier than anyone); the bot then wears one of
   * that character's looks, the base included, by the seed and its slot (botVariantPick; seed 1: the base).
   */
  botLook(slot: number): string {
    const cast = this.botCast;
    const key = cast.join(',');
    let order = this.botDeals.get(key);
    if (!order) this.botDeals.set(key, (order = botLookOrder(castLooks(cast), this.seed)));
    // By character: a bot in Cowboy Ziggy wears Ziggy, so no other bot is dealt Ziggy while others are left.
    const at = slot % order.length;
    const deal = [...order.slice(at), ...order.slice(0, at)];
    const taken = this.charactersTaken(slot, false);
    let base = deal.find((id) => !taken.has(id));
    if (!base) {
      // One of somebody who left and may be back; else, with more bots than the setting has characters, some come twice
      // (said once), a bot's before a person's.
      const here = this.charactersTaken(slot, false, false);
      const people = this.peoplesPicks(slot);
      base = deal.find((id) => !here.has(id));
      if (!base) this.tellShort();
      base ??= deal.find((id) => !people.has(id)) ?? deal[0]!;
    }
    return botVariantPick(castVariants(cast, base), this.seed, slot) ?? base;
  }

  private shortTold = false;
  private tellShort(): void {
    if (this.shortTold) return;
    this.shortTold = true;
    this.pendingEvents.push({ e: 'msg', text: 'Fewer characters to choose from than players: some appear twice', secs: 4 });
  }

  /** Whether the match deals the characters (Roulette, random characters), rather than everyone keeping their own. */
  get dealsLooks(): boolean {
    return !!this.roulette || !!this.rules.randomCharacters;
  }

  /** Everybody in the match as they were dealt: whoever has turned in their own character (a zombie's body is nobody's). */
  private asThemselves(): readonly (Wearer | null)[] {
    return this.turned ? this.slots.map((c) => (c?.risen === undefined ? c : { slot: c.slot, look: c.risen, ownLook: c.ownLook, alive: c.alive, pick: c.pick })) : this.slots;
  }

  /** The characters a draw for `slot` leaves alone (sim/oneOfEach.ts charactersTaken), those of people who watch and (`gone`) of people who left and may be back included. */
  private charactersTaken(slot: number, dealt = this.dealsLooks, gone = true): Set<string> {
    return charactersTaken(this.asThemselves(), slot, dealt, dealt ? [] : [...this.spectators.values(), ...(gone ? this.leavers.values() : [])].map((s) => s.look));
  }

  /** The characters the people in the match picked, but for `slot`. */
  private peoplesPicks(slot: number): Set<string> {
    return new Set(this.combatants().filter((c) => c.slot !== slot && c.pick === 'own').map((c) => lookBase(ownCharacter(c))));
  }

  private mayWear(c: Combatant, look: string): boolean {
    return mayWear(this.asThemselves(), c, look, [...this.spectators.values()].map((s) => s.look));
  }

  /** A free character for whoever can't have `pick` just now: one that plays the same (size, health, speed) while there is one; every one taken, `pick`. */
  private standIn(c: Combatant, pick: string): string {
    const own = matchStats(pick, this.rules);
    const same = (l: string): boolean => {
      const s = matchStats(l, this.rules);
      return (Object.keys(own) as (keyof CharacterStats)[]).every((k) => s[k] === own[k]);
    };
    const look = freeLook(this.seed, c.slot, c.spawns ?? 0, this.charactersTaken(c.slot, false), same);
    if (!look) this.tellShort();
    return look ?? pick;
  }

  /** Says to a person who plays another character than they picked why that is: as they join, or once their client has loaded (ready). */
  private tellStandIn(c: Combatant): void {
    if (c.kind !== 'human' || this.dealsLooks || c.ownLook === undefined || c.look === c.ownLook || this.mayWear(c, c.ownLook)) return;
    this.pendingEvents.push({ e: 'msg', text: `Somebody plays ${getLook(c.ownLook).name}: you are ${getLook(c.look).name} until a spawn finds them free`, secs: 5, s: c.slot });
  }

  /**
   * A host handoff: `c` wears what it wore under the old host, unless somebody has that character here, and has that
   * character's size, speed and full health: a later spawn that leaves the look as it is sets none of them
   * (relookOnSpawn). Before restoreCombatant, which cuts the health it had to the full health it has here.
   */
  restoreLook(c: Combatant, look: string): void {
    if (this.charactersTaken(c.slot).has(lookBase(look))) return;
    c.look = look;
    this.applyBodySize(c);
    // (Roulette: a tiny roll of the life it began here stays.)
    if (!c.cls) this.roulette?.shrink(c);
  }

  /**
   * A person back in their place (or carrying the match on) with `look` as their pick: another than they had is theirs from
   * the start of their next life, once it is free (relookOnSpawn). Nobody changes in the middle of one.
   */
  pickAnew(c: Combatant, look: string | undefined): void {
    if (look === undefined) return;
    const next = validLookId(look);
    if (next === ownCharacter(c)) return;
    c.pick = 'own';
    if (c.risen !== undefined) {
      c.ownLook = undefined;
      c.risen = next;
      return;
    }
    c.ownLook = next === c.look && !this.dealsLooks ? undefined : next;
  }

  /** How a random bot is named for a look (BotFiller): it takes a name for the character it changes to. */
  nameBot: ((look: string, self: Combatant) => string) | null = null;

  /**
   * The bot-characters setting changed mid-match: a random bot (not the host's set's, not playing for an away
   * player) wearing a look it no longer allows wears an allowed one and takes a name for it. Returns how many changed.
   */
  recastBots(name: (look: string, self: Combatant) => string): number {
    let n = 0;
    const cast = this.botCast;
    const pool = castLooks(cast);
    for (const c of this.combatants()) {
      // A variant counts as its character (botLook): kept while its character, and that look of it, are allowed.
      if (c.kind !== 'bot' || c.away || c.botSet || c.risen !== undefined) continue;
      // While the match deals the characters, the setting has a say in what the bot wears after that only.
      if (this.dealsLooks && c.ownLook !== undefined) {
        if (!castAllows(cast, c.ownLook)) c.ownLook = this.botLook(c.slot);
        continue;
      }
      if ((pool.some((l) => l.id === lookBase(c.look)) && castVariants(cast, lookBase(c.look)).some((l) => l.id === c.look))) continue;
      c.look = this.botLook(c.slot);
      this.applyBodySize(c);
      c.name = name(c.look, c);
      this.rebrain(c, c.bot!.difficulty);
      n++;
    }
    if (n) this.rolesFor = -1;
    return n;
  }

  /**
   * A player joining a running match makes room by removing a Player Bot: the
   * worst-scoring bot (fewest kills less deaths) on the team that most needs a
   * player (fewest people for its size). The player then spawns like anyone
   * else, at a spawn point, never in the bot's place. Null when there is no bot
   * to remove or no free slot after.
   */
  takeOverBot(name: string, look?: string, party?: string, team?: string, left?: Spectator, beside?: string): Combatant | null {
    const all = this.combatants();
    // An away player's place is held for them: never given to someone else.
    const bots = all.filter((c) => c.kind === 'bot' && !c.away && !this.lastLiving(c));
    if (!bots.length) return null;
    const targets = this.teamTargets();
    const people = (team: string | null) => all.filter((c) => c.kind === 'human' && c.faction === team).length / (team ? (targets.get(team) ?? 1) : 1);
    const score = (c: Combatant) => c.kills - c.deaths;
    // Random or fixed assignment: the team is chosen first and one of its bots makes room.
    // `team`: someone back in the match they played on that team (`left`: leaver): a bot there makes room.
    // `beside`: another player at one screen: beside its first player, whichever side the assignment gave that one.
    const forced = team !== undefined && this.teams?.some((t) => t.id === team) ? team : undefined;
    const want = this.sideNow('human') ?? forced ?? beside ?? (this.teams && this.rules.teamAssign && this.rules.teamAssign !== 'balanced' ? this.factionFor('human') : undefined);
    const mine = (c: Combatant) => (want !== undefined && c.faction === want ? 0 : 1);
    // A party stays together: the team most of the joiner's party is on (`beside`: the one asked for), while it has a bot to give way.
    const with_ = beside ?? (party ? this.partyTeam(party) : undefined);
    const near = (c: Combatant) => (with_ !== undefined && c.faction === with_ ? 0 : 1);
    // Someone back: a bot that sits out makes room first, so their side loses nobody, or one that stands where its place is theirs (as in BotFiller.rejoin).
    const room = left && (this.roomFrom(left, want) ?? 'down');
    const life = (c: Combatant) => (room && this.hasLife(c) !== (room === 'up') ? 1 : 0);
    // Among bots alike, the one who plays the character they come as: it is theirs at once.
    const pick = lookBase(validLookId(look));
    const same = (c: Combatant) => (!this.dealsLooks && c.pick !== 'story' && lookBase(c.look) === pick ? 0 : 1);
    bots.sort((a, b) => mine(a) - mine(b) || near(a) - near(b) || people(a.faction) - people(b.faction) || life(a) - life(b) || setRank(a) - setRank(b) || same(a) - same(b) || score(a) - score(b) || a.kills - b.kills || b.slot - a.slot);
    const out = bots[0]!;
    const from = out.name;
    this.botThought.delete(out.slot);
    this.remove(out.slot);
    const c = this.addHuman(name, look, forced ?? (want !== undefined && out.faction === want ? want : out.faction), left);
    if (c) {
      if (party) c.party = party;
      this.pendingEvents.push({ e: 'takeover', s: c.slot, from, to: name });
    }
    return c;
  }

  /** Where the fallen turn: the last of the living, and whoever comes in now would not be one. A bot that is makes room for nobody: the match would be over. */
  lastLiving(c: Combatant): boolean {
    return !!this.turned && this.sideNow('human') !== undefined && !this.bare(c) && !this.combatants().some((o) => o !== c && !this.bare(o));
  }

  /**
   * Who left this match and may be back in it, by their reconnect key (hashed, as a checkpoint has it), the latest last
   * (LEAVERS_KEPT at most): whoever's link closed while they watched, or whose held place ran out (BotFiller.hold,
   * release). It is the record a spectator has, and back in the same match they are taken as a spectator who joins again
   * (joinFromSpectating, comeIn): on the team they were on (HU08: a reconnect is no way to change side), with their score
   * and their wait. A new match forgets them.
   */
  private readonly leavers = new Map<string, Spectator>();

  /**
   * Whoever has the place at `slot` is gone from it, to be known by `key`. What a spectator had is kept as it is: a life
   * that waits for them (`due`) is used by others only in the tick they left play in (useDue), and from then on theirs
   * until they are back or the match is over. A held place stays with the bot in it, its score and its respawn too: kept
   * are only their team and, if it is out, the round or wave they sit out.
   */
  keepLeaver(key: string, slot: number): void {
    const c = this.slots[slot];
    const out = this.satOut();
    const s = c ? this.leftWith({ look: ownCharacter(c), team: this.sideKept(c), out: out !== null && !this.hasLife(c) ? out : undefined }) : this.spectators.get(slot);
    // (Whoever has only watched, since an earlier match or since before play began, is new to this one.)
    if (s?.match === this.matchNo && !s.early) this.remember(handoffKey(key), s);
  }

  /** The side somebody who leaves play now comes back to: theirs. Where the fallen turn, always the turned one: leaving saves nobody. */
  private sideKept(c: Combatant): string | undefined {
    return (this.turned && this.phase === 'playing' ? TURNED_SIDES[1].id : this.teams && c.faction) || undefined;
  }

  /** What is kept of whoever comes back under one of `keys` (keepLeaver); undefined: they are new to this match. */
  leaver(keys: readonly string[]): Spectator | undefined {
    return keys.map((k) => this.leavers.get(handoffKey(k))).find((s) => s !== undefined);
  }

  /** `seconds`: how long they had been gone already as an earlier host's record was made. */
  private remember(id: string, s: Spectator, seconds = 0): void {
    this.leavers.delete(id);
    this.leavers.set(id, s);
    s.gone = this.tick - seconds * TICK_RATE;
    if (this.leavers.size > LEAVERS_KEPT) this.leavers.delete(this.leavers.keys().next().value!);
  }

  /** The record of someone who left play and isn't watching: `o`, else nothing (who they are comes with their next connection). */
  private leftWith(o: Partial<Spectator>): Spectator {
    return { name: '', look: '', kills: 0, deaths: 0, selfKills: 0, objective: 0, assists: 0, since: this.tick, match: this.matchNo, ...o };
  }

  /** Free-for-all: the living people (and kept places) of `c`'s party, besides `c` (none: an empty set). */
  private partyNear(c: Combatant): Set<Combatant> {
    const out = new Set<Combatant>();
    for (const o of this.combatants()) if (o !== c && o.alive && o.party === c.party && (o.kind === 'human' || o.away)) out.add(o);
    return out;
  }

  /** Team modes: the team most of `party`'s people are on now (ties: the first team), or undefined (none in the match, or no teams). */
  partyTeam(party: string): string | undefined {
    if (!this.teams) return undefined;
    const n = new Map<string, number>();
    for (const c of this.combatants()) if (c.party === party && (c.kind === 'human' || c.away) && c.faction) n.set(c.faction, (n.get(c.faction) ?? 0) + 1);
    let best: string | undefined;
    for (const t of this.teams) if ((n.get(t.id) ?? 0) > (best === undefined ? 0 : (n.get(best) ?? 0))) best = t.id;
    return best;
  }

  /**
   * The side a member of `party` joins on when no bot makes room for them (BotFiller.join), where it isn't simply the
   * usual one (factionFor): their party's, as long as no other side is filled less, each against its own size. So friends
   * who come to a match without bots play each other rather than nobody. Undefined: the usual side, as for a stranger,
   * and always so with random or fixed sides.
   */
  partySide(party: string): string | undefined {
    const with_ = this.partyTeam(party);
    if (with_ === undefined || (this.rules.teamAssign && this.rules.teamAssign !== 'balanced')) return undefined;
    const targets = this.teamTargets();
    const fill = (id: string) => this.combatants().filter((c) => c.faction === id).length / targets.get(id)!;
    const theirs = fill(with_);
    return this.teams!.some((t) => fill(t.id) < theirs - 1e-9) ? undefined : with_;
  }

  /**
   * Between matches (sim/mapVote.ts): keep the scoreboard up until at least `tick` (the vote, then its winner, before
   * the host travels), so the match doesn't start itself over meanwhile. Never shortens a longer hold.
   */
  holdIntermission(tick: number): void {
    if (this.phase === 'intermission') this.phaseEndTick = Math.max(this.phaseEndTick, tick);
  }

  /** The tick the intermission ends at (the next round starts) while there is one, else null. */
  get intermissionEnds(): number | null {
    return this.phase === 'intermission' ? this.phaseEndTick : null;
  }

  /**
   * A player left: a Player Bot takes their slot back in place (same body,
   * position, team, loadout and score) instead of the slot emptying.
   */
  handToBot(slot: number, name: string, profile: BotProfile, difficulty: BotDifficulty = BOT_DIFFICULTIES.normal, asCharacter = false): Combatant | null {
    const c = this.slots[slot];
    if (!c || c.kind !== 'human') return null;
    const from = c.name;
    c.kind = 'bot';
    c.pick = 'auto';
    if (!this.dealsLooks) c.ownLook = undefined;
    c.name = name;
    delete c.party;
    c.queue = [];
    c.prevButtons = 0;
    this.readySlots.delete(slot);
    c.bot = new BotBrain(c.slot, asCharacter ? profileFor(c.look, profile, this.rules.botStyle) : profile, difficulty, this.seed);
    c.bot.onSpawn(c.yaw);
    this.nav.places();
    this.refreshRoles();
    this.squadsDirty = true;
    this.pendingEvents.push({ e: 'takeover', s: c.slot, from, to: name, bot: 1 });
    return c;
  }

  /**
   * The host changed bot skill or style mid-match: every Player Bot gets a
   * fresh brain with the new skill, playing its character under the new style
   * (rules.botStyle), from where it stands.
   */
  retuneBots(difficulty: BotDifficulty, style?: MatchRules['botStyle']): void {
    if (style) this.setRules({ botStyle: style === 'mixed' ? undefined : style });
    for (const c of this.combatants()) {
      if (c.kind !== 'bot' || !c.bot) continue;
      // A bot of the host's set with its own skill or style keeps it.
      this.rebrain(c, c.away ? difficulty : c.botSet?.skill ? BOT_DIFFICULTIES[c.botSet.skill] : difficulty);
    }
    this.rolesFor = -1;
    this.refreshRoles();
  }

  /** A fresh brain for a Player Bot from where it stands: `difficulty`, playing its character under its style (its own, else the match's). */
  private rebrain(c: Combatant, difficulty: BotDifficulty): void {
    if (!c.bot) return;
    c.bot = new BotBrain(c.slot, profileFor(c.look, c.bot.profile, c.botSet?.style ?? this.rules.botStyle), difficulty, this.seed);
    c.bot.onSpawn(c.yaw);
    this.botThought.delete(c.slot);
  }

  /**
   * The host's bot set changed for this bot (BotFiller.setBotSet): its name, look, skill, style and squad from
   * `entry` (index `index`), where it stands. `difficulty`: the match's skill, for an entry without its own.
   * A new look rebuilds its character on every screen (the clients' character queue spreads that out).
   */
  updateSetBot(c: Combatant, index: number, entry: BotEntry, difficulty: BotDifficulty): void {
    if (c.kind !== 'bot' || c.away) return;
    const before = c.botSet;
    c.botSet = { index, ...(entry.skill ? { skill: entry.skill } : {}), ...(entry.style ? { style: entry.style } : {}), ...(entry.squad ? { squad: entry.squad } : {}) };
    c.name = entry.name;
    const look = entry.look ? validLookId(entry.look) : c.look;
    c.pick = entry.look ? 'host' : 'auto';
    // (Somebody's, or the match deals the characters: it is the bot's at the first spawn that finds it free.)
    const wait = entry.look !== undefined && (this.dealsLooks ? c.ownLook !== undefined : !this.mayWear(c, look));
    if (wait) c.ownLook = look;
    else if (!this.dealsLooks) c.ownLook = undefined;
    const relook = !wait && look !== c.look;
    if (relook) {
      c.look = look;
      this.applyBodySize(c);
    }
    if (relook || before?.skill !== c.botSet.skill || before?.style !== c.botSet.style) {
      this.rebrain(c, c.botSet.skill ? BOT_DIFFICULTIES[c.botSet.skill] : difficulty);
      this.rolesFor = -1;
    }
    this.squadLeads = null;
  }

  /** A bot no longer plays an entry of the host's set (the set changed): a random bot from now on, under `name`. */
  dropSetBot(c: Combatant, name: string, difficulty: BotDifficulty): void {
    if (!c.botSet) return;
    const own = c.botSet.skill !== undefined || c.botSet.style !== undefined;
    delete c.botSet;
    c.pick = 'auto';
    if (!this.dealsLooks) c.ownLook = undefined;
    c.name = name;
    if (own) this.rebrain(c, difficulty);
    this.squadLeads = null;
  }

  /** The faction the next bot joins (the team that most needs a player), or null outside team modes. */
  nextBotTeam(): string | null {
    return this.teams ? this.factionFor('bot') : null;
  }

  /** How many are on a team now, and how many it should have (team modes). */
  teamRoom(team: string): { on: number; size: number } {
    return { on: this.combatants().filter((c) => c.faction === team).length, size: this.teamTargets().get(team) ?? 0 };
  }

  /**
   * The host changed a setting mid-match (team sizes, bot style): the match
   * takes a new rules object (the one it was given may be shared, e.g. a
   * mode's defaults). Team count stays as it started.
   */
  setRules(patch: Partial<MatchRules>): void {
    (this as { rules: MatchRules }).rules = { ...this.rules, ...patch };
    // "Mix up weapon pickups" turned on or off, or another weapon set: every pickup it touches rolls (or goes back to
    // what was placed) now; everyone's next life spawns with the set's loadout.
    if ('mixPickups' in patch || 'weaponSet' in patch) this.repool();
    // Weapon drops turned off: the ones lying about go too.
    if (!dropsInPlay(this.rules)) this.drops.length = 0;
  }

  /** The host ends the match now: the results as they stand, then the scoreboard (and a fresh round after the intermission). */
  endMatch(): boolean {
    if (this.phase !== 'playing') return false;
    this.endRound();
    return true;
  }

  /** The host starts the match over on the same map: scores cleared, everyone respawned, the countdown again. */
  restartMatch(): void {
    this.startRound();
  }

  /**
   * A look's size and stats (sim/characterStats.ts): small and large looks play differently unless the match turns
   * body sizes off, and a look's own stats count unless it turns character stats off.
   */
  private applyBodySize(c: Combatant): void {
    const spec = matchStats(c.look, this.rules);
    c.stats = spec;
    c.size = spec.size;
    // Classes set health and speed themselves.
    if (c.cls) return;
    c.speedMul = spec.speed;
    // At full health (as everyone is, joining: they spawn before their look is set), full health of the new size.
    if (!c.alive || c.health >= c.maxHealth) c.health = spec.health;
    c.maxHealth = spec.health;
  }

  /**
   * A player's or bot's own choice of look: worn now, or (while Random characters gives it random ones) kept for
   * when that goes off.
   */
  private chooseLook(c: Combatant, look: string, pick: LookPick): void {
    c.pick = pick;
    // (Turned: for when they are themselves again.)
    if (c.risen !== undefined) {
      c.risen = look;
      c.ownLook = undefined;
      return;
    }
    if (c.ownLook !== undefined) {
      c.ownLook = look;
      return;
    }
    // Before play begins a bot who has it comes in again as somebody else. In play it keeps it until it is down.
    const early = this.phase === 'waiting' || this.phase === 'countdown';
    const again = early && !this.dealsLooks ? this.combatants().filter((o) => o !== c && o.alive && givesWay(o.pick, pick) && lookBase(o.look) === lookBase(look)) : [];
    for (const o of again) o.alive = false;
    const free = this.dealsLooks || pick === 'auto' || this.mayWear(c, look);
    if (!free) {
      c.ownLook = look;
      c.look = this.standIn(c, look);
      if (this.readySlots.has(c.slot)) this.tellStandIn(c);
    } else c.look = look;
    this.applyBodySize(c);
    for (const o of again) {
      this.leaveMount(o, false);
      this.spawnOrQueue(o);
    }
  }

  /**
   * A player or bot (not an NPC) starting a life: the character it plays, nobody else's (sim/oneOfEach.ts). Random
   * characters: a random roster look (sim/randomLooks.ts), its own choice kept for when the setting goes off again. Else
   * its own, or a free one while somebody has it. True when its look changed (the spawn event carries it).
   */
  private relookOnSpawn(c: Combatant): boolean {
    if (c.kind === 'npc') return false;
    const was = c.look;
    if (this.bare(c)) {
      c.risen ??= c.look;
      c.look = this.turned!.lookFor(c);
      this.applyBodySize(c);
      return c.look !== was;
    }
    // Among the living again: its own character.
    if (c.risen !== undefined) {
      c.look = c.risen;
      c.risen = undefined;
      this.applyBodySize(c);
    }
    if (this.roulette) {
      // Roulette: the next card of the player's own deck (or the streak pick chosen), every life.
      c.ownLook ??= c.look;
      c.lives = (c.lives ?? 0) + 1;
      c.look = this.roulette.deal(c).look;
      this.applyBodySize(c);
      return true;
    }
    if (this.rules.randomCharacters) {
      c.ownLook ??= c.look;
      c.lives = (c.lives ?? 0) + 1;
      c.look = randomLook(this.seed, c.slot, c.lives, c.look, undefined, this.charactersTaken(c.slot));
    } else {
      // (Just made: its look is chosen in a moment.)
      if (!c.pick) return c.look !== was;
      const own = c.ownLook ?? c.look;
      if (this.mayWear(c, own)) {
        c.ownLook = undefined;
        c.look = own;
      } else if (c.pick === 'auto') {
        c.ownLook = undefined;
        // (None free: it plays on as it is, unless a person wants the character.)
        const next = this.botLook(c.slot);
        if (!this.charactersTaken(c.slot).has(lookBase(next)) || this.peoplesPicks(c.slot).has(lookBase(c.look))) c.look = next;
        if (c.look !== was && c.bot) {
          if (this.nameBot && !c.botSet && !c.away) {
            c.name = this.nameBot(c.look, c);
            // Everyone's roster says the new name.
            this.teamMoved++;
          }
          this.rebrain(c, c.bot.difficulty);
          this.rolesFor = -1;
        }
      } else {
        // The one it has meanwhile, while that is free.
        if (c.ownLook === undefined || !this.mayWear(c, c.look)) c.look = this.standIn(c, own);
        c.ownLook = own;
      }
    }
    if (c.look === was) return false;
    this.applyBodySize(c);
    return true;
  }

  /**
   * `at`: this slot (a spectator joining again takes back the slot kept for them); else the first free one. `left`: what
   * is kept of someone who left play in this match and is back in it, from watching or by their key: their score, once,
   * and their wait (comeIn).
   */
  private addCombatant(kind: Combatant['kind'], name: string, team?: string | null, at?: number, left?: Spectator): Combatant | null {
    const slot = at ?? this.slots.findIndex((s, i) => s === null && !this.spectators.has(i));
    if (slot < 0 || this.slots[slot]) return null;
    const c = this.blankCombatant(slot, kind, name, team);
    this.slots[slot] = c;
    this.squadsDirty = true;
    // (The place one of the living left is taken: the next to come in has it no more.)
    if (this.turned && kind === 'bot' && !this.bare(c)) this.takePlace(c.faction, 'up');
    this.comeIn(c, left);
    if (left) {
      const { kills, deaths, selfKills, objective, assists } = left;
      Object.assign(c, { kills, deaths, selfKills, objective, assists });
      for (const [key, s] of this.leavers) if (s === left) this.leavers.delete(key);
    }
    return c;
  }

  /**
   * Places given up this tick, by side ('' without teams): `up` by someone with a life (standing, or a respawn coming),
   * `down` by someone who sits out. Whoever takes one in the same tick takes it as it is. `bot`: a bot made room.
   */
  private readonly vacated = new Map<string, { tick: number; up: number; down: number; bot: boolean }>();
  /**
   * Who sits out since this tick for want of a place: the next one given up in it by somebody with a life is theirs (a bot
   * making room), at once or `after` so many ticks. `from`: the bots that make room first (roomFrom).
   */
  private readonly wantPlace = new Map<number, { tick: number; after: number; from: 'up' | 'down' }>();

  /** Standing, or with a respawn coming; not whoever waits for the next round, wave or refill. */
  hasLife(c: Combatant): boolean {
    return c.alive || c.respawnTick < Infinity;
  }

  private takePlace(team: string | null, kind: 'up' | 'down'): boolean {
    const v = this.vacated.get(team ?? '');
    if (!v || v.tick !== this.tick || v[kind] <= 0) return false;
    v[kind]--;
    return true;
  }

  /** `c` gives up their place while the match plays: to whoever came in this tick and waits for one, else it is free until the tick ends. */
  private vacate(c: Combatant): void {
    const up = this.hasLife(c);
    if (up) {
      for (const [slot, { tick, after }] of this.wantPlace) {
        const w = this.slots[slot];
        if (tick !== this.tick) this.wantPlace.delete(slot);
        else if (w && w.faction === c.faction) {
          this.wantPlace.delete(slot);
          this.mode?.sitsIn?.(w);
          this.placeUsed = w;
          if (w.kind !== 'bot') this.useDue(w);
          return this.comeInAfter(w, after);
        }
      }
    }
    const key = c.faction ?? '';
    const now = this.vacated.get(key);
    const v = now?.tick === this.tick ? now : { tick: this.tick, up: 0, down: 0, bot: false };
    v[up ? 'up' : 'down']++;
    v.bot ||= c.kind === 'bot' && !c.away;
    this.vacated.set(key, v);
  }

  /** The round (Zombies: the wave) in play that whoever fell in it sits out; null: none now, or a mode with respawns. */
  private satOut(): number | null {
    if (this.phase !== 'playing') return null;
    if (this.zombies) return this.zombies.fought;
    const m = this.mode;
    return m?.roundToPlay && (this.teams ? this.teams.some((t) => m.livesFixed?.(t.id)) : this.livesFixed(null)) ? m.roundToPlay() : null;
  }

  /** Whether coming in now gives `side` no life (ModeLogic.livesFixed); a player without a side only where the match has no teams. */
  private livesFixed(side: string | null | undefined): boolean {
    return (!!side || !this.teams) && !!this.mode?.livesFixed?.(side ?? '');
  }

  /**
   * Someone comes into the match (docs/GAME_MODES.md, "Joining while it plays"): joining never gives a side a life.
   * `left`: a player who left play in this same match and joins again.
   */
  private comeIn(c: Combatant, left?: Spectator): void {
    if (this.phase !== 'playing') return this.spawnOrQueue(c);
    const sitting = this.satOut();
    const from = left && this.roomFrom(left, c.faction);
    if (this.zombies) {
      // A bot takes the place of whoever fell in this wave as it is; people who join for the first time play at once.
      if (sitting !== null && !left && c.kind === 'bot' && this.takePlace(c.faction, 'down')) return this.sitOut(c);
      // Whoever is back in it with no life of their own has the place of a bot that stands, or waits for the next wave.
      if (this.takePlace(c.faction, 'up')) {
        if (from) this.useDue(c);
      } else if (from) {
        this.wantPlace.set(c.slot, { tick: this.tick, after: 0, from });
        return this.sitOut(c);
      }
    } else if (this.mode && this.livesFixed(c.faction) && (this.mode.roundToPlay ? this.combatants().some((o) => o !== c && o.faction === c.faction) : !left?.due)) {
      // (With nobody else on their side a round mode's round starts anew; Breakthrough's empty pool stays empty.)
      // (Breakthrough's empty pool: whoever is back has a place someone standing gives up too, but no sooner than after a death.)
      const after = left && sitting === null ? this.rules.respawnDelayTicks : 0;
      // (Whoever fell in the round too: a bot that is out makes room for them first, so it is one that stands only when
      // their side has no other. Its going for nothing would cost the side a fighter, or the round.)
      if (this.takePlace(c.faction, 'up')) {
        if (c.kind !== 'bot') this.useDue(c);
        return this.comeInAfter(c, after);
      }
      this.wantPlace.set(c.slot, { tick: this.tick, after, from: 'down' });
      this.sitOut(c);
      return this.mode.sitsOut?.(c);
    }
    if (!left || this.mode?.roundToPlay || this.zombies) return this.comeInNow(c);
    // (Back in the tick they left: nobody else has the place they gave up.)
    if (left.due && left.since === this.tick) this.takePlace(c.faction, 'up');
    this.sitOut(c);
    c.respawnTick = this.tick + (this.mode?.comesBack?.(c, !!left.due) ?? this.rules.respawnDelayTicks);
  }

  /**
   * `left`, back on `side` with no life of their own unless somebody who has one makes room (comeIn): which bots do so
   * first. `down`: one that is out too, so the side loses nobody. `up`: one that stands, for whoever left a wave of
   * Zombies standing: a bot has had their life since, and has theirs now or has lost it. Undefined: they have a life.
   */
  private roomFrom(left: Spectator, side: string | null | undefined): 'up' | 'down' | undefined {
    if (this.phase !== 'playing') return undefined;
    if (this.zombies) {
      const wave = this.satOut();
      if (wave === null || left.due) return undefined;
      if (left.out === wave) return 'down';
      // (With no bot in the match, nor one that has just made room, nobody has it: their held place went empty.)
      const v = this.vacated.get(side ?? '');
      return this.combatants().some((o) => o.kind === 'bot' && !o.away) || (v?.bot && v.tick === this.tick) ? 'up' : undefined;
    }
    return this.livesFixed(side) && !(left.due && !this.mode!.roundToPlay) ? 'down' : undefined;
  }

  /** Which bots make room first for `c`, just back in the match (roomFrom); for someone with a life of their own one that is out, too. */
  placeFrom(c: Combatant): 'up' | 'down' {
    const w = this.wantPlace.get(c.slot);
    return w?.tick === this.tick ? w.from : 'down';
  }

  private comeInAfter(c: Combatant, ticks: number): void {
    if (ticks <= 0) return this.comeInNow(c);
    this.sitOut(c);
    c.respawnTick = this.tick + ticks;
  }

  /** `c` has the place of a player of their side who left this tick with a life of their own (Spectator.due): it is used. */
  private useDue(c: Combatant): void {
    const left = [...this.spectators.values(), ...this.leavers.values()].filter((o) => o.since === this.tick && (o.team === undefined || o.team === c.faction));
    // (Or whose held place ran out in it, in a match without bots: it stands empty.)
    const s = left.find((o) => o.due) ?? (c.kind === 'bot' || this.combatants().some((o) => o.kind === 'bot' && !o.away) ? undefined : left.find((o) => o.out === undefined));
    if (s) this.gaveLife(s, c);
  }

  /** `to` has the life `s` left with. Where that is a person, whoever left sits the wave out as if they had fallen in it (a bot would make room for them: roomFrom). */
  private gaveLife(s: Spectator, to: Combatant): void {
    delete s.due;
    if (to.kind !== 'bot') s.out = this.satOut() ?? undefined;
  }

  /** Who has the place given up last, if somebody waited for it (vacate). */
  private placeUsed: Combatant | null = null;

  private comeInNow(c: Combatant): void {
    if (c.kind === 'bot') this.useDue(c);
    this.spawnOrQueue(c);
  }

  /** In the match with no body yet: down until the mode (or `respawnTick`) brings them in, their view at their side's start. */
  private sitOut(c: Combatant): void {
    this.queueSpawn(c);
    c.respawnTick = Infinity;
    const base = c.faction ? this.baseOf(c.faction) : null;
    const at = this.mode?.spawnSpots?.(c)?.[0] ?? this.spawnPoints.find((s) => s.team === base) ?? this.spawnPoints[0];
    if (!at) return;
    c.move = { pos: { ...at.pos }, velY: 0, grounded: false };
    c.yaw = at.yaw;
  }

  remove(slot: number): void {
    const c = this.slots[slot];
    // A spectator leaving (or removed): the slot kept for them is free again.
    if (!c) {
      if (this.spectators.delete(slot)) {
        this.activity.delete(slot);
        this.readySlots.delete(slot);
      }
      return;
    }
    this.activity.delete(slot);
    if (this.phase === 'playing') this.mode?.onLeave(c);
    this.wantPlace.delete(slot);
    this.fireteams?.scores.leave(c.slot);
    this.assistHits.leave(c.slot);
    this.classes?.onLeave(c);
    this.roulette?.forget(slot);
    // Awards and callouts follow the person: the next to take this slot starts fresh (audit BT04).
    this.awards.forget(slot);
    this.readySlots.delete(slot);
    this.leaveMount(c, false);
    this.physics.removeCollider(c.collider);
    this.slots[slot] = null;
    if (this.phase === 'playing') this.vacate(c);
    this.squadsDirty = true;
    this.director?.forget(slot);
    this.rolesFor = -1;
    this.leadGoals.delete(slot);
    this.squadLeads = null;
    this.dropTeamMove(slot);
  }

  // ------------------------------------------------------------------ Switch team

  /** Team switches waiting for the player's next spawn: slot -> the team they go to, and the bot moving the other way (if one keeps the teams even). */
  private readonly teamMoves = new Map<number, { to: string; bot?: number }>();
  /** Bots set aside to move the other way for a player's switch (they move with the player, never alone): bot slot -> the team. */
  private readonly botMoves = new Map<number, string>();
  /** When each player last asked to switch (tick). */
  private readonly teamAsked = new Map<number, number>();
  /** Counts team switches that took effect, and idle players back by asking for something (`asking`): hosts send everyone the roster again when it changes. */
  teamMoved = 0;
  /** Teams are locked for the rest of this match (updateTeamLock); a new match opens them again. */
  private teamLock = false;
  /** The tick this match's live play began (the team lock's clock). */
  private liveFrom = 0;
  /** Counts matches on this instance (startRound): a spectator's team is kept for the match it was in. */
  private matchNo = 0;

  /** The team a player moves to at their next spawn (an index into `teams`), or -1. */
  pendingTeam(slot: number): number {
    const m = this.teamMoves.get(slot);
    return m && this.teams ? this.teams.findIndex((t) => t.id === m.to) : -1;
  }

  /**
   * Whether voluntary team switches are closed for the rest of this match (docs/GAME_MODES.md, "Switching team"): in a
   * round mode once play is live; otherwise at the earliest of TEAM_LOCK_SECONDS of live play, TEAM_LOCK_SHARE of the
   * time limit, or any team reaching TEAM_LOCK_SHARE of the score limit (Breakthrough: its first sector taken). Limits
   * that are off don't count. Once locked it stays locked until a new match, whatever happens to the clock or scores.
   */
  teamsLocked(): boolean {
    this.updateTeamLock();
    return this.teamLock;
  }

  /** Latches the team lock when a threshold is reached (every tick in play, and when asked); switches still waiting expire then. */
  private updateTeamLock(): void {
    if (this.teamLock || !this.teams) return;
    // (Who turned is decided by the match.)
    if (this.turned) this.teamLock = true;
    if (this.teamLock || this.phase !== 'playing') return;
    const r = this.rules;
    const live = this.tick - this.liveFrom;
    let lock = ROUND_MODES.has(r.mode) || live >= TEAM_LOCK_SECONDS * TICK_RATE || (r.timeLimitSeconds > 0 && live >= TEAM_LOCK_SHARE * r.timeLimitSeconds * TICK_RATE);
    if (!lock && !this.zombies) {
      // (Fractions compared as they are, before any rounding: 10 of 40 locks, 9 doesn't.)
      const top = Math.max(0, ...this.teamScores().values());
      lock = r.mode === 'core.breakthrough' ? top > 0 : r.scoreLimit > 0 && top >= TEAM_LOCK_SHARE * r.scoreLimit;
    }
    if (!lock) return;
    this.teamLock = true;
    this.expireTeamMoves('Teams are locked for this match: your switch was called off');
  }

  /** Every switch still waiting is called off (the team lock, the match's end): nobody moves, the bots set aside included. */
  private expireTeamMoves(text: string | null): void {
    if (text) for (const slot of this.teamMoves.keys()) this.pendingEvents.push({ e: 'msg', text, secs: 4, s: slot });
    this.teamMoves.clear();
    this.botMoves.clear();
  }

  /**
   * Switch team (pause menu, Tab board, O; docs/MULTIPLAYER_PROTOCOL.md "Switch team"): the player moves to team `to`
   * (an index; undefined: the next team round) at their next spawn, which doesn't count as a death; before play begins
   * (waiting, the countdown), at once. Asking again while a switch waits (or `to` -1, or their own team) cancels it. A
   * short cooldown between asks. Refused when it would leave the teams uneven, unless a bot on the other team can move
   * the other way (with the player, at the same moment) to keep them even; refused once the teams are locked for the
   * match (teamsLocked). The player is told how it went (a `msg` event). Returns whether a switch now waits (or, before
   * play, was made).
   */
  switchTeam(slot: number, to?: number): boolean {
    const c = this.asking(slot);
    const teams = this.teams;
    if (!c || c.kind !== 'human' || c.away || !teams || !c.faction || this.zombies) return false;
    const tell = (text: string) => this.pendingEvents.push({ e: 'msg', text, secs: 3, s: slot });
    const name = (id: string) => teams.find((t) => t.id === id)?.name ?? 'the other team';
    const waiting = this.teamMoves.get(slot);
    const from = teams.findIndex((t) => t.id === c.faction);
    const target = to === undefined ? (from + 1) % teams.length : to;
    if (waiting && (to === undefined || to < 0 || teams[target]?.id === waiting.to || target === from)) {
      this.dropTeamMove(slot);
      tell(`Staying on ${name(c.faction)}`);
      return false;
    }
    if (target < 0 || target === from || !teams[target]) return false;
    // The host decides, whatever a client's menu showed: nobody changes side once the teams are locked, or between matches.
    if (this.phase === 'intermission' || this.teamsLocked()) {
      if (waiting) this.dropTeamMove(slot);
      tell('Teams are locked for this match');
      return false;
    }
    const last = this.teamAsked.get(slot);
    if (last !== undefined && this.tick - last < TEAM_SWITCH_COOLDOWN_SECONDS * TICK_RATE) {
      tell(`Wait ${Math.ceil((last + TEAM_SWITCH_COOLDOWN_SECONDS * TICK_RATE - this.tick) / TICK_RATE)} s to switch team again`);
      return false;
    }
    if (this.isLeader(c)) {
      tell("A team's leader can't switch team");
      return false;
    }
    const dest = teams[target]!.id;
    if (waiting) this.dropTeamMove(slot);
    let bot: Combatant | undefined;
    if (this.switchNeedsBot(c, dest)) {
      bot = this.balancingBot(dest);
      if (!bot) {
        tell(`${name(dest)} has more players: switching would leave the teams uneven`);
        return false;
      }
    }
    this.teamAsked.set(slot, this.tick);
    this.teamMoves.set(slot, { to: dest, ...(bot ? { bot: bot.slot } : {}) });
    if (bot) this.botMoves.set(bot.slot, c.faction);
    // Before play begins everyone stands at their spawn: the switch is made now (the player, and the bot with them).
    if (this.phase !== 'playing') {
      tell(`Switching to ${name(dest)}`);
      if (c.alive) {
        this.leaveMount(c, false);
        this.spawn(c);
      }
      return true;
    }
    tell(`Switching to ${name(dest)} ${c.alive ? 'when you next respawn' : 'at your respawn'}`);
    return true;
  }

  /** Whether `c` moving to `dest` leaves the teams more uneven than now (against their targets), so a bot must move the other way. */
  private switchNeedsBot(c: Combatant, dest: string): boolean {
    const teams = this.teams!;
    // Each team's size as it will be once the switches waiting now are done, against its target (uneven team sizes).
    const targets = this.teamTargets();
    const count = new Map(teams.map((t) => [t.id, 0]));
    for (const o of this.combatants()) {
      if (o.kind === 'npc' || !o.faction || !count.has(o.faction)) continue;
      const t = (o === c ? undefined : this.teamMoves.get(o.slot)?.to) ?? this.botMoves.get(o.slot) ?? o.faction;
      count.set(t, (count.get(t) ?? 0) + 1);
    }
    const total = [...targets.values()].reduce((a, b) => a + b, 0) || 1;
    const all = [...count.values()].reduce((a, b) => a + b, 0);
    // A team's players over its share of everyone (even teams: over the average).
    const over = (n: Map<string, number>, id: string) => n.get(id)! - (all * targets.get(id)!) / total;
    const spread = (n: Map<string, number>) => Math.max(...teams.map((t) => over(n, t.id))) - Math.min(...teams.map((t) => over(n, t.id)));
    const after = new Map(count);
    after.set(c.faction!, after.get(c.faction!)! - 1);
    after.set(dest, after.get(dest)! + 1);
    return spread(after) > Math.max(1, spread(count)) + 1e-9;
  }

  /**
   * A bot on `team` to move the other way for a switch (a random bot: the host's own set bots keep their teams): the
   * dead first (nobody sees them go), then the lowest scorer. One that is out (hasLife) is the last choice: it would
   * bring its new side nobody.
   */
  private balancingBot(team: string): Combatant | undefined {
    return this.combatants()
      .filter((o) => this.canBalance(o, team))
      .sort((a, b) => Number(this.hasLife(b)) - Number(this.hasLife(a)) || Number(a.alive) - Number(b.alive) || a.kills - b.kills || b.slot - a.slot)[0];
  }

  private canBalance(o: Combatant | null | undefined, team: string): o is Combatant {
    return !!o && o.kind === 'bot' && !o.away && o.faction === team && !this.botMoves.has(o.slot) && !this.isLeader(o) && !o.botSet;
  }

  /**
   * The sides are more than one bot apart for their sizes (a set of "only these bots" after somebody left): a bot of the
   * fuller side that is down changes to the emptier one, score kept, and comes back there. `free`: whether a bot may play
   * for that side. 'wait': nobody it could be is down now, or a player's own switch comes first; 'even': nothing to do.
   */
  evenOut(free: (bot: Combatant, team: string) => boolean): 'moved' | 'wait' | 'even' {
    if (!this.teams || this.turned) return 'even';
    const targets = this.teamTargets();
    const on = (id: string) => this.combatants().filter((c) => c.faction === id).length;
    const by = this.teams.map((t) => ({ id: t.id, now: on(t.id) / targets.get(t.id)!, more: (on(t.id) + 1) / targets.get(t.id)! }));
    const to = by.reduce((a, b) => (b.more < a.more - 1e-9 ? b : a));
    const could = this.combatants().filter((c) => c.kind === 'bot' && !c.away && !this.isLeader(c) && !!c.faction && by.find((t) => t.id === c.faction)!.now > to.more + 1e-9 && free(c, to.id));
    if (!could.length) return 'even';
    // (A side with no reinforcements left gets nobody back this way.)
    const spent = !this.mode?.roundToPlay && !!this.mode?.livesFixed?.(to.id);
    if (this.phase === 'intermission' || this.teamMoves.size || spent) return 'wait';
    const c = could.filter((b) => !b.alive).sort((a, b) => a.kills - a.deaths - (b.kills - b.deaths) || b.slot - a.slot)[0];
    if (!c) return 'wait';
    this.joinTeam(c, to.id);
    return 'moved';
  }

  /** A player's waiting switch is called off (they cancelled, left or spectate; it expired): the bot set aside for it stays where it is. */
  private dropTeamMove(slot: number): void {
    const m = this.teamMoves.get(slot);
    if (m) {
      this.teamMoves.delete(slot);
      if (m.bot !== undefined) this.botMoves.delete(m.bot);
    }
    // (A bot set aside for someone's switch leaving: that switch finds another at its spawn, or is called off.)
    this.botMoves.delete(slot);
  }

  /**
   * At the player's spawn: their waiting switch takes effect, together with the bot moving the other way (one moment,
   * both or neither: HU07). Checked again first: the teams not locked, the player still theirs to move, a bot still
   * there to keep the teams even (another one if that one has gone); otherwise it is called off and nobody moves.
   * To a side with no reinforcements left (Breakthrough) they go only for a bot of theirs that has a life: joining never
   * gives a side one.
   */
  private commitTeamMove(c: Combatant): void {
    const m = this.teamMoves.get(c.slot);
    if (!m) return;
    this.dropTeamMove(c.slot);
    const teams = this.teams;
    const from = c.faction;
    if (!teams || !from || c.kind !== 'human' || c.away || from === m.to || !teams.some((t) => t.id === m.to)) return;
    const tell = (text: string): void => void this.pendingEvents.push({ e: 'msg', text, secs: 4, s: c.slot });
    if (this.phase === 'intermission' || this.teamsLocked()) return tell('Teams are locked for this match: your switch was called off');
    let bot: Combatant | undefined;
    const spent = !this.mode?.roundToPlay && !!this.mode?.livesFixed?.(m.to);
    if (m.bot !== undefined || spent || this.switchNeedsBot(c, m.to)) {
      const kept = m.bot !== undefined ? this.slots[m.bot] : null;
      bot = this.canBalance(kept, m.to) && (!spent || this.hasLife(kept)) ? kept : this.balancingBot(m.to);
      const off = spent && !(bot && this.hasLife(bot)) ? 'has no reinforcements left' : !bot ? 'has more players' : null;
      if (off) return tell(`Switch called off: ${teams.find((t) => t.id === m.to)!.name} ${off}`);
    }
    this.joinTeam(c, m.to);
    if (bot) {
      this.joinTeam(bot, from);
      // A bot alive in the fight goes to its new side's spawn now (no death counted), carrying nothing over.
      if (bot.alive) {
        if (this.phase === 'playing') this.mode?.onLeave(bot);
        this.leaveMount(bot, false);
        this.spawn(bot);
      }
    }
  }

  /**
   * `c` plays for `to` from now on (a switch; also a bot moved to keep the teams even). Points they earned stay with
   * the team that earned them (teamPoints). Their built sentry comes down (Classes.onTeamChange).
   */
  private joinTeam(c: Combatant, to: string): void {
    c.faction = to;
    this.classes?.onTeamChange(c);
    this.teamMoved++;
    this.squadsDirty = true;
    this.rolesFor = -1;
    this.leadGoals.delete(c.slot);
    this.squadLeads = null;
    this.fireteams?.scores.leave(c.slot);
    this.assistHits.leave(c.slot);
    if (c.kind === 'human' && !this.turned) this.pendingEvents.push({ e: 'msg', text: `You're on ${this.teams!.find((t) => t.id === to)!.name} now`, secs: 3, s: c.slot });
  }

  /**
   * Spectators by choice (pause menu → Spectate): out of the match (no body, no team, not counted for team
   * sizes or the bot fill, so a bot can take the place), their slot kept for them with nothing in it, and
   * their score kept for when they join again (joinFromSpectating). Their connection keeps its slot.
   */
  private readonly spectators = new Map<number, Spectator>();

  /** A player leaves play to watch: their body goes (as if they left), their slot and score wait for them. False if not a player in the match. */
  spectate(slot: number): boolean {
    const c = this.asking(slot);
    if (!c || c.kind !== 'human') return false;
    const s: Spectator = { name: c.name, look: ownCharacter(c), kills: c.kills, deaths: c.deaths, selfKills: c.selfKills, objective: c.objective, assists: c.assists, since: this.tick, ...(c.account ? { account: true } : {}), ...(c.party ? { party: c.party } : {}), ...(c.rankPoints !== undefined ? { rankPoints: c.rankPoints } : {}), ...(c.optics ? { optics: c.optics } : {}), ...(c.emblem ? { emblem: c.emblem } : {}), ...(c.title ? { title: c.title } : {}), match: this.matchNo, ...((team) => (team ? { team } : {}))(this.sideKept(c)) };
    const out = this.satOut();
    if (this.phase === 'waiting' || this.phase === 'countdown') s.early = true;
    if (this.phase === 'playing' && (!c.alive || this.zombies)) {
      if (this.hasLife(c)) s.due = true;
      else if (out !== null) s.out = out;
    }
    // Their client stays loaded: a spectator counts for the start gate as a player does.
    const loaded = this.readySlots.has(slot);
    this.placeUsed = null;
    this.remove(slot);
    if (this.placeUsed) this.gaveLife(s, this.placeUsed);
    this.spectators.set(slot, s);
    if (loaded) this.readySlots.add(slot);
    // Watching counts as being there (camera input: noteActivity); the clock starts now.
    this.activity.set(slot, { tick: this.tick, yaw: NaN, pitch: NaN });
    return true;
  }

  /**
   * A spectator joins play again, in the slot kept for them, with the score they had. Team modes: the team they left in
   * this match (HU08: never the other one, with their kills; the team's points stayed where they were earned), with a bot
   * there making room (BotFiller.rejoin). Null when that team is full of people (they keep watching, told so). In a later
   * match, or one they never played: the rules' assignment.
   */
  joinFromSpectating(slot: number): Combatant | null {
    const s = this.spectators.get(slot);
    if (!s) return null;
    const team = s.team !== undefined && s.match === this.matchNo && this.teams?.some((t) => t.id === s.team) ? s.team : undefined;
    if (team !== undefined) {
      const on = this.combatants().filter((c) => c.faction === team);
      if (on.length >= (this.teamTargets().get(team) ?? Infinity) && !on.some((c) => c.kind === 'bot' && !c.away)) {
        this.pendingEvents.push({ e: 'msg', text: `${this.teams!.find((t) => t.id === team)!.name} is full: you can join when a place opens`, secs: 4, s: slot });
        return null;
      }
    }
    this.spectators.delete(slot);
    const c = this.addCombatant('human', s.name, team, slot, s.match === this.matchNo && !s.early ? s : undefined);
    if (!c) return null;
    this.chooseLook(c, validLookId(s.look), 'own');
    if (s.account) c.account = true;
    if (s.party) c.party = s.party;
    if (s.rankPoints !== undefined) c.rankPoints = s.rankPoints;
    if (s.emblem) c.emblem = s.emblem;
    if (s.title) c.title = s.title;
    if (s.optics) c.optics = s.optics;
    // Their client has the match loaded already (the start gate needn't wait for them).
    this.readySlots.add(slot);
    this.resetIdle(slot);
    return c;
  }

  /** Whether this slot is kept for a spectator. */
  isSpectator(slot: number): boolean {
    return this.spectators.has(slot);
  }

  /** How many spectators there are (each keeps a slot). */
  get spectatorCount(): number {
    return this.spectators.size;
  }

  /** The spectators' slots. */
  spectatorSlots(): number[] {
    return [...this.spectators.keys()];
  }

  /** When each player last really played (moved, turned or pressed something), and where they last looked. */
  private activity = new Map<number, { tick: number; yaw: number; pitch: number; held?: number; life?: number; saidAt?: number }>();

  /**
   * Note what a player's inputs say about them being there: moving, a button, a
   * quick message (or ping, or pick) or turning counts (a client sends inputs all
   * the time, even untouched). Returns whether they played. Works for a player who is away too (AWAY: they come back).
   */
  noteActivity(slot: number, inputs: readonly PlayerInput[]): boolean {
    const c = this.slots[slot];
    // Spectators (and the dead watching) count too: their camera input (`sp`, or turning) says they're there.
    if (c ? c.kind !== 'human' && !c.away : !this.spectators.has(slot)) return false;
    const was = this.activity.get(slot);
    let active = false;
    let { yaw = NaN, pitch = NaN, held = 0, life, saidAt = -Infinity } = was ?? {};
    for (const i of inputs) {
      // Only what a hand does (sim/inputs.ts, the three kinds of button): an option's bit is sent all the while it is on,
      // and of crouched, lying and aiming only the change counts. (`say` is a key pressed too: from an idle player
      // standing still it brought nobody back, and the message was lost.)
      const state = i.buttons & STATE_BUTTONS;
      // The page says when a hand turned the view (`sp`). Only an older page, which says nothing, is gone by its view: input
      // by input, and not by the turn to a new life's facing (`lf`), which the match made.
      if (i.sp !== undefined) saidAt = this.tick;
      const turned = this.tick - saidAt > HAND_SAID_TICKS && i.lf === life && (Math.abs(i.yaw - yaw) > 0.02 || Math.abs(i.pitch - pitch) > 0.02);
      if (i.forward || i.right || i.buttons & PRESS_BUTTONS || (was && state !== held) || i.sp || i.say || turned) active = true;
      yaw = i.yaw;
      pitch = i.pitch;
      held = state;
      life = i.lf;
    }
    this.activity.set(slot, { tick: active || !was ? this.tick : was.tick, yaw, pitch, held, life, saidAt });
    return active;
  }

  /** Seconds since this player last played (0 when unknown: just joined). */
  idleSeconds(slot: number): number {
    const a = this.activity.get(slot);
    return a ? (this.tick - a.tick) / TICK_RATE : 0;
  }

  /** Start counting idle time again now (a new round, a player back from being away). */
  resetIdle(slot?: number): void {
    for (const [s, a] of this.activity) if (slot === undefined || s === slot) a.tick = this.tick;
  }

  /**
   * A player is away: a bot plays their body where it is (team, score and
   * loadout stay), shown as "Name (away)", until they come back (comeBack).
   */
  setAway(slot: number, away: NonNullable<Combatant['away']>, profile: BotProfile, difficulty: BotDifficulty = BOT_DIFFICULTIES.normal): Combatant | null {
    const c = this.slots[slot];
    if (!c || c.kind !== 'human') return null;
    c.kind = 'bot';
    c.away = away;
    c.name = `${away.name.slice(0, 25)} (away)`;
    c.queue = [];
    c.prevButtons = 0;
    this.readySlots.delete(slot);
    c.bot = new BotBrain(c.slot, profileFor(c.look, profile, this.rules.botStyle), difficulty, this.seed);
    c.bot.onSpawn(c.yaw);
    this.nav.places();
    this.refreshRoles();
    this.squadsDirty = true;
    return c;
  }

  /**
   * Whoever asks for something (to spectate, to switch team) is there: idle until now, a bot playing for them (AWAY), they
   * have their place again first, and everyone's roster says so (teamMoved). Before, the menu's button did nothing and said
   * nothing until they had moved. One whose link dropped asks for nothing.
   */
  private asking(slot: number): Combatant | null {
    if (this.slots[slot]?.away?.why === 'afk' && this.comeBack(slot)) this.teamMoved++;
    return this.slots[slot] ?? null;
  }

  /** An away player is back: their body is theirs again, where the bot left it. */
  comeBack(slot: number, name?: string): Combatant | null {
    const c = this.slots[slot];
    if (!c?.away) return null;
    c.kind = 'human';
    c.name = name ?? c.away.name;
    delete c.away;
    c.bot = undefined;
    c.queue = [];
    c.prevButtons = 0;
    // A new connection counts its inputs from 1 again; the same one carries on: either is newer than nothing.
    c.lastSeq = 0;
    this.botThought.delete(slot);
    this.nav.places();
    this.refreshRoles();
    this.resetIdle(slot);
    this.squadsDirty = true;
    return c;
  }

  /** Queue untrusted client inputs. Out-of-order or duplicate sequence numbers are dropped. */
  queueInputs(slot: number, inputs: readonly PlayerInput[]): void {
    const c = this.slots[slot];
    if (!c || c.kind !== 'human') return;
    const last = c.queue.length ? c.queue[c.queue.length - 1]!.seq : c.lastSeq;
    let seq = last;
    for (const raw of inputs) {
      const input = sanitizeInput(raw);
      if (input.seq <= seq) continue;
      seq = input.seq;
      c.queue.push(input);
    }
    if (c.queue.length > MAX_QUEUED_INPUTS) {
      const dropped = c.queue.splice(0, c.queue.length - MAX_QUEUED_INPUTS);
      // A backlog drops old inputs, but not a class pick (or quick message) one of them carried.
      const say = dropped.reverse().find((i) => i.say)?.say;
      if (say && !c.queue[0]!.say) c.queue[0]!.say = say;
      // Nor a press of Dodge (sent once per press): the oldest input kept takes it.
      if (dropped.some((i) => i.buttons & BUTTON_DODGE)) c.queue[0]!.buttons |= BUTTON_DODGE;
      // Nor a press of quick melee (a tap: often in one input alone): the player's own screen threw that punch at once,
      // so dropped it was a blow they saw land and the match never struck (e2e arsenal on a slow runner, 2026-12-16).
      if (dropped.some((i) => i.buttons & BUTTON_MELEE)) c.queue[0]!.buttons |= BUTTON_MELEE;
      // Nor a press of Use (E: one input per press; holding sends BUTTON_USE_HOLD after it): at an ammo box, a door or
      // a seat the press did nothing, and the hold that followed had no use to hold (e2e classes on a slow page).
      if (dropped.some((i) => i.buttons & BUTTON_USE)) c.queue[0]!.buttons |= BUTTON_USE;
    }
  }

  /** Advance the simulation by one fixed tick and return the events it produced. */
  step(): GameEvent[] {
    this.tick++;
    if (this.rules.leaders && this.teams) this.updateLeaders();
    this.stepFireteams();
    if (this.phase === 'intermission') {
      // The match is over: inputs are taken and dropped (acknowledged, so clients keep nothing to replay, and none waits
      // to move anyone at the next round's start; a graceful end, owner 2026-11-29). A quick message among them still
      // goes out (the end screen offers the menu and the wheel, as text chat; the chat flow's dropped line, FLAKES.md).
      for (const c of this.actors()) {
        const say = c.npc ? undefined : c.queue.find((i) => i.say && i.say <= QUICK_MESSAGES.length)?.say;
        if (say) this.quickMessage(c, say, false);
        this.dropInputs(c);
      }
      if (this.tick >= this.phaseEndTick) this.startRound();
    } else if (this.phase === 'waiting' || this.phase === 'countdown') {
      // Loading, then the countdown: everyone stands at their spawn and can only look around.
      for (const c of this.actors()) {
        for (const input of c.queue) {
          input.forward = 0;
          input.right = 0;
          input.buttons = 0;
        }
        this.applyInputs(c);
      }
      // Bots waiting for their spawn wave take their places during the wait.
      this.spawnDue();
      // Everyone who must have loaded first: the people playing and the spectators (a match only spectators
      // watch, bots against bots, starts as soon as they have loaded); nobody there yet: the wait runs out.
      const people = [...this.combatants().filter((c) => c.kind === 'human').map((c) => c.slot), ...this.spectators.keys()];
      if (this.phase === 'waiting' && ((people.length > 0 && people.every((slot) => this.readySlots.has(slot))) || this.tick >= this.phaseEndTick)) {
        // A lean match (a solo range) plays as soon as you have loaded: nobody to count down with.
        if (this.lean) this.beginPlay();
        else this.startCountdown();
      }
      else if (this.phase === 'countdown' && this.tick >= this.phaseEndTick) this.beginPlay();
    } else {
      const prof = simProfile.on;
      // A score limit reached in this tick ends the round at its end (scoreLimitReached).
      this.stepping = true;
      this.limitReached = false;
      let t = prof ? performance.now() : 0;
      const lap = (key: string) => {
        const now = performance.now();
        simProfile.add(key, now - t);
        t = now;
      };
      // (A lean match with nobody for a brain to play skips the bots' tick: its navmesh bookkeeping included.)
      if (!this.lean || this.npcs.size || this.combatants().some((c) => c.kind === 'bot')) this.runBots();
      if (prof) lap('bots');
      // Movers first, so everyone moves against (and rides) this tick's platforms.
      this.scenario.moveMovers();
      if (prof) lap('scenario');
      const actors = this.actors();
      this.watched = this.botBudget(actors) > 1 ? actors.filter((c) => c.alive && (c.kind === 'human' || this.watchers.has(c.slot))).map((c) => c.move.pos) : null;
      for (const c of actors) this.applyInputs(c);
      if (this.reeling) this.stepReels();
      if (this.scenario.barrels.size) this.pushBarrels(actors);
      if (prof) lap('players');
      if (this.ambient.length && this.road) this.driveAmbient(this.road);
      const before = this.scenario.barrels.size && this.mounts.length ? this.mounts.map((m) => ({ ...m.pos })) : null;
      this.stepMounts();
      if (before) this.vehiclesHitBarrels(before);
      if (prof) lap('mounts');
      this.stepProjectiles();
      this.stepDrops();
      this.stepBullets();
      this.stepZones();
      this.stepBoxes();
      this.stepStatuses();
      if (this.ices.length) this.stepIce();
      if (prof) lap('projectiles');
      if (this.phase === 'playing' && this.scenario.barrels.size) this.scenario.stepBarrels(this.phys.gravity * PLAYER.gravity, this.barrelObstacles(actors));
      if (this.phase === 'playing') this.scenario.step();
      if (this.phase === 'playing') this.encounters.step();
      if (this.phase === 'playing') this.mode?.step();
      // Roulette with Lunar: the gravity storm moves the match's gravity (movement reads it every move).
      if (this.phase === 'playing' && this.roulette) this.phys.gravity = this.roulette.step();
      if (this.phase === 'playing') this.zombies?.step();
      if (this.phase === 'playing') this.classes?.step();
      this.stepOutOfBounds();
      // The team lock first: a switch still waiting at it expires before this tick's spawns could make it.
      this.updateTeamLock();
      this.spawnDue();
      for (const c of this.npcs.values()) if (!c.alive && this.tick >= c.npc!.removeAt) this.removeNpc(c.slot);
      // The whole tick has counted: a score limit reached in it ends the round now, on the scores as they stand.
      this.stepping = false;
      if (this.limitReached) {
        this.limitReached = false;
        this.endRound();
      }
      // Time is up, unless the mode plays on in overtime (CTF with the captures level).
      if (this.tick >= this.phaseEndTick && !(this.phase === 'playing' && this.mode?.overtime?.())) this.endRound();
      if (prof) lap('scenario');
    }
    this.recordHistory();
    if (this.rewinds ||= this.rewindHeld()) this.recordPast();
    const events = this.pendingEvents;
    this.pendingEvents = [];
    this.noteCombat(events);
    this.noteSteps();
    this.noteObjectives(events);
    this.awards.events(
      events,
      (slot) => {
        const c = this.actor(slot);
        return !!c && c.kind !== 'npc';
      },
      (a, b) => {
        const x = this.actor(a);
        const y = this.actor(b);
        return !!x && !!y && x !== y && this.hostile(x, y);
      },
      (w) => {
        const d = CORE_WEAPONS[w];
        return !!d && !d.projectile && d.kind !== 'melee';
      },
    );
    this.classes?.events(events);
    return events;
  }

  /** Physics barrels (sim/barrels.ts): players walking into them push them along. */
  private pushBarrels(actors: readonly Combatant[]): void {
    const barrels = this.scenario.barrels;
    for (const c of actors) {
      if (!c.alive || c.mount || !c.wish) continue;
      barrels.walkInto(c.move.pos, PLAYER.radius * c.size, bodyHeightOf(c.move, c.size), c.wish, c.kind === 'npc' ? null : c.slot);
      c.wish = undefined;
    }
  }

  /** Physics barrels: vehicles that moved this tick (from `before`, their positions before it) knock them aside. */
  private vehiclesHitBarrels(before: readonly Vec3[]): void {
    this.mounts.forEach((m, k) => {
      const was = before[k];
      if (!was || !m.alive || m.def.kind !== 'vehicle') return;
      const vel = { x: (m.pos.x - was.x) * TICK_RATE, y: (m.pos.y - was.y) * TICK_RATE, z: (m.pos.z - was.z) * TICK_RATE };
      // (A respawn or a teleport is no hit.)
      if (hypot(vel.x, vel.z) > 80) return;
      const driver = m.seats[0] ?? null;
      this.scenario.barrels.vehicleHit({ x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z }, { x: m.def.half[0], y: m.def.half[1], z: m.def.half[2] }, m.yaw, vel, driver);
    });
  }

  /** The capsules a moving barrel may meet: everyone alive on foot (their colliders, where this tick's move left them). */
  private barrelObstacles(actors: readonly Combatant[]): { pos: Vec3; collider: RAPIER.Collider }[] {
    if (!this.scenario.barrels.awakeCount) return [];
    const out: { pos: Vec3; collider: RAPIER.Collider }[] = [];
    for (const c of actors) if (c.alive && !c.mount) out.push({ pos: c.move.pos, collider: c.collider });
    return out;
  }

  /** Big matches: an empty vehicle (ambient traffic, a parked car rolling) more than twice RELAXED_RANGE from every player. */
  private farVehicle(m: MountRt): boolean {
    const near = this.watched;
    if (!near || m.route || !m.seats.every((s) => s === null)) return false;
    const r = RELAXED_RANGE * 2;
    for (const w of near) if ((w.x - m.pos.x) ** 2 + (w.z - m.pos.z) ** 2 < r * r) return false;
    return true;
  }

  /**
   * Movement detail for big matches (past BOT_FULL_RATE bots), for bots and
   * NPCs walking on the ground (no push, jump, ladder, swim, canopy or
   * jetpack). 'coarse': on terrain maps the terrain's height function stands
   * in for its collision mesh (PhysicsWorld.moveCharacter), the dearest thing
   * the character controller collides with. 'far': also more than
   * RELAXED_RANGE from every player, so it moves every other tick by two
   * ticks' worth; snapshots go out every other tick anyway, so nobody sees
   * the difference. 'full': the same move a player makes.
   */
  private relaxedMove(c: Combatant, input: PlayerInput): 'full' | 'coarse' | 'far' {
    const near = this.watched;
    if (!near || c.kind === 'human' || this.watchers.has(c.slot) || c.bot?.parkouring) return 'full';
    const m = c.move;
    if (!m.grounded || m.velY !== 0 || m.vx || m.vz || m.swim || m.climb || m.chute || m.jet || m.zip !== undefined || input.buttons & (BUTTON_JUMP | BUTTON_USE)) return 'full';
    const p = m.pos;
    // Near a portal (stepping through turns and moves you) or in a gravity zone: the exact move.
    for (const g of this.scenario.portals) if ((g.pos.x - p.x) ** 2 + (g.pos.z - p.z) ** 2 < (RELAXED_PORTAL + g.width / 2) ** 2) return 'full';
    if (this.gravityZones.length && gravityAt(this.gravityZones, p) !== 1) return 'full';
    // In or over a buried tunnel (groundBore.ts): the ground's height there is the hill's, not the tunnel's floor.
    if (this.groundBores.length && nearGroundCut(this.groundBores, p.x, p.z, RELAXED_BORE)) return 'full';
    for (const w of near) if ((w.x - p.x) ** 2 + (w.z - p.z) ** 2 < RELAXED_RANGE * RELAXED_RANGE) return 'coarse';
    return 'far';
  }

  /** Foliage one can hide in. */
  private hide(h: { x: number; z: number; r: number; y0: number; y1: number }): void {
    this.hides.add(h, h.x, h.z, h.r);
  }

  /**
   * Hidden in foliage: inside a bush (or fern, or tall crop) whose top is above
   * your eyes (crouch or lie down in the small ones), and not given away by
   * firing in the last two seconds. Bots then only spot you up close.
   */
  private concealed(c: Combatant): boolean {
    // A cloaked Shade (Classes) is as hidden as anyone in a bush.
    if (c.alive && this.classes?.cloaked(c)) return true;
    // Phantom: as hidden, until firing gives them away for a moment.
    if (this.phantomHidden(c)) return true;
    if (c.mount || !c.alive) return false;
    const p = c.move.pos;
    const by = this.hides.near(p.x, p.z);
    if (!by) return false;
    const fired = this.lastShot.get(c.slot);
    if (fired !== undefined && this.tick - fired < 2 * TICK_RATE) return false;
    const eye = p.y + eyeHeightOf(c.move);
    return by.some((h) => p.y >= h.y0 && eye <= h.y1 + 0.15 && hypot(p.x - h.x, p.z - h.z) < h.r);
  }

  private runBots(): void {
    // Ground that has gone (a crumbled bridge, an open trapdoor, a drawbridge up: Scenario.surfacesGone), a few times a
    // second: routes keep off it from now on, and bots on one over it plan again (Phase C item 2).
    if (this.tick % 6 === 0) this.nav.setGone(this.scenario.surfacesGone());
    // The tick's route searches for bots (Phase C item 4): plenty for a normal match, a ceiling for a crowd's spikes.
    this.nav.beginTick(SEARCH_BUDGET, LONG_SEARCH_BUDGET, FIT_BUDGET);
    const t0 = performance.now();
    const actors = this.actors();
    // Actors as bots see them: one view object per actor, refilled every tick (no 96 new objects a tick).
    const views = this.views;
    if (views.size > actors.length * 2 + 16) views.clear();
    for (const c of actors) {
      // Spawn protection run out: gone from the view too.
      if (c.shieldUntil && !this.shielded(c)) c.shieldUntil = 0;
      const v = views.get(c.slot);
      if (v) fillView(v, c, this.concealed(c), this.sheltered(c), this.openRide(c));
      else views.set(c.slot, toView(c, this.concealed(c), this.sheltered(c), this.openRide(c)));
    }
    // Spears and discs lying where they landed, for whoever picks them up.
    const lying: PickupView[] = [];
    for (const p of this.projectiles) {
      if (!p.stuck || !p.spec.retrievable) continue;
      const item = lyingItem(p);
      if (item) lying.push({ id: `${p.spec.disc ? 'disc' : 'spear'}_${p.id}`, item, pos: p.pos, available: true, reach: RETRIEVE_REACH });
    }
    // Weapons dropped by the fallen count as weapon pickups.
    for (const d of this.drops) lying.push({ id: `drop_${d.id}`, item: d.item, pos: d.pos, available: true });
    // Ammo boxes (sim/resupply.ts) are Ammo Box pickups to the bots (`box_<id>`; they press Use beside one): one being
    // shot (under 60 % health) is off their list, and a cooking one is a hazard to wait out.
    const boxItem = getItem(AMMO_BOX_ITEM);
    if (boxItem && !restrictedWeapons(this.rules)) {
      for (const b of this.boxes) {
        const up = !!b.body && b.uses > 0;
        lying.push({ id: `box_${b.id}`, item: boxItem, pos: b.pos, available: up && b.health >= b.max * 0.6, ...(!up && b.kind === 'placed' ? { respawnIn: Math.max(0, (b.until - this.tick) / TICK_RATE) } : {}) });
      }
    }
    const pickups: PickupView[] = [...lying, ...this.pickups.filter((p) => !p.ruledOut && (!restrictedWeapons(this.rules) || !['weapon', 'ammo', 'throwable'].includes(p.item.effect.kind))).map((p) => ({ id: p.id, item: p.item, pos: p.pos, available: p.enabled && this.tick >= p.availableAt, ...(p.enabled && this.tick < p.availableAt ? { respawnIn: (p.availableAt - this.tick) / TICK_RATE } : {}) }))];
    const npcPickups: PickupView[] = [];
    // The same for a class that carries no grenades (classCarries), made when the first of them thinks.
    let classPickups: PickupView[] | null = null;
    // Team-only doors block other teams; buttons a bot may press can open the doors in its way.
    const blockersBy = new Map<string | null, ReturnType<Scenario['blockers']>>();
    const blockersFor = (team: string | null) => blockersBy.get(team) ?? blockersBy.set(team, this.scenario.blockers(team)).get(team)!;
    const shutBy = new Map<string | null, number>();
    const shutFor = (team: string | null) => shutBy.get(team) ?? shutBy.set(team, this.scenario.openingsShut(team)).get(team)!;
    const buttonsBy = new Map<string | null, ReturnType<Scenario['doorButtons']>>();
    const doorButtonsFor = (team: string | null) => buttonsBy.get(team) ?? buttonsBy.set(team, this.scenario.doorButtons(team)).get(team)!;
    const lifts = this.scenario.liftViews();
    const portals = this.scenario.portalViews();
    const hazards = [
      ...this.scenario.hazards(),
      ...this.cookOffs.map((k) => ({ min: { x: k.at.x - COOK_OFF.radius, y: k.at.y - 1, z: k.at.z - COOK_OFF.radius }, max: { x: k.at.x + COOK_OFF.radius, y: k.at.y + 2, z: k.at.z + COOK_OFF.radius } })),
      // A physics barrel with its fuse lit: its blast's reach.
      ...(this.scenario.barrels.size ? this.scenario.barrels.litAreas(5) : []),
    ];
    // Armed Proximity Mines lying about, for the bots each goes off for (docs/BOTS.md, "Past Proximity Mines").
    const armed = this.armedMines();
    const avoid = BOT_SWITCHES.mineRound || BOT_SWITCHES.minePop;
    // Gravity Inverters lying about: each bot's own list (`mines`): its side's it always knows of, an enemy's once it has
    // seen it (BotBrain.noteMines; docs/BOTS.md, "Mines").
    const planted = this.plantedMines();
    // Physics barrels moved off their place (the navmesh has them where they were placed): stepped round like ice.
    const iceAndBarrels = this.scenario.barrels.size ? [...this.ices, ...this.scenario.barrels.obstacles()] : this.ices;
    const spawnPoints = this.spawnPoints.map((s) => s.pos);
    // Team Deathmatch bots roam toward the other side's spawns, so the teams meet in the middle.
    const teamRoam = new Map<string, Vec3[]>();
    for (const t of this.teams ?? []) {
      // (Its base: the spawns it uses now, the other team's once Bomb's or Hostage's sides have swapped.)
      const base = this.baseOf(t.id);
      // Teams without bases of their own roam the whole map.
      if (!this.spawnPoints.some((s) => s.team === base)) continue;
      const away = this.spawnPoints.filter((s) => s.team !== null && s.team !== base).map((s) => s.pos);
      if (away.length) teamRoam.set(t.id, away);
    }
    const coop = this.rules.mode === 'core.coop';
    // (Horde holds out the same way: the squad together against the waves.)
    const zombies = !!this.zombies;
    const mounts = this.mounts.length ? this.mountViews(actors) : undefined;
    // What stands still and solid that the bots' map doesn't know of: the mounts, and the ammo boxes (walked round, but
    // for the one a bot is going to: hullDetour).
    const standing = this.boxes.filter((b) => b.body);
    const hulls = standing.length ? [...(mounts ?? []), ...standing.map((b): MountView => ({ index: -100 - b.id, kind: 'sentry', pos: b.pos, yaw: b.yaw, health: 1, alive: true, enterRadius: 0, seats: [], half: AMMO_BOX_HALF }))] : mounts;
    const noises = this.noises.length ? this.noises : undefined;
    const steps = this.steps.length ? this.steps : undefined;
    // Living members of each side (a bot finds itself in its own list and skips it).
    const factionViews = new Map<string, CombatantView[]>();
    for (const o of actors) {
      if (!o.alive || o.faction === null) continue;
      let list = factionViews.get(o.faction);
      if (!list) factionViews.set(o.faction, (list = []));
      list.push(views.get(o.slot)!);
    }
    // Who each side may attack depends only on the sides (and never yourself): work it out once
    // per side a tick instead of once per bot, which is quadratic with 96 players.
    const hostileBySide = new Map<string | null, Combatant[]>();
    const hostilesOf = (c: Combatant): Combatant[] => {
      let list = hostileBySide.get(c.faction);
      if (!list) hostileBySide.set(c.faction, (list = actors.filter((o) => o.alive && (o === c || this.hostile(c, o)) && (o !== c || c.faction === null))));
      return list.includes(c) ? list.filter((o) => o !== c) : list;
    };
    // Their views, likewise once per side (when the side's list doesn't hold the bot itself).
    const hostileViewsBySide = new Map<string | null, CombatantView[]>();
    const hostileViews = (c: Combatant, hostiles: Combatant[]): CombatantView[] => {
      if (hostiles !== hostileBySide.get(c.faction)) return hostiles.map((o) => views.get(o.slot)!);
      let list = hostileViewsBySide.get(c.faction);
      if (!list) hostileViewsBySide.set(c.faction, (list = hostiles.map((o) => views.get(o.slot)!)));
      return list;
    };
    const anySentries = this.mounts.some((m) => m.def.sentry && m.alive);
    // Who has died (or gone): a bot's target missing from its `others` may only be out of its reckoning.
    const fallen = (slot: number): boolean => (slot >= SENTRY_VIEW_BASE ? !this.mounts[slot - SENTRY_VIEW_BASE]?.alive : !this.actor(slot)?.alive);
    this.directBots(actors);
    const director = this.director;
    const every = this.botBudget(actors);
    // Big matches: each side's living members on a grid over the ground, for keeping apart.
    const alliesGrids = new Map<string, ViewGrid>();
    if (every > 1) {
      let i = 0;
      for (const [side, list] of factionViews) alliesGrids.set(side, this.gridFor(i++, list));
    }
    // Think budget (big matches): at most this many full thinks a tick; the rest of those due wait a tick,
    // steering or coasting meanwhile, and go first on the next (round robin: the loop starts at a different
    // bot every tick, and a bot never waits two ticks running).
    let thinkers = 0;
    for (const c of actors) if (c.bot && c.alive) thinkers++;
    const cap = every > 1 ? Math.ceil(thinkers / every) + BOT_THINK_SLACK : Infinity;
    let thoughts = 0;
    const deferredBefore = this.botDeferred;
    // Floors that give way when stood on (crumbling floors, trapdoors): bots don't stand on them.
    const giveWay = this.scenario.giveWayFloors();
    const holes = this.scenario.holeFloors();
    const deferred = new Set<number>();
    const n = actors.length;
    const from = every > 1 && n ? (this.tick * 7) % n : 0;
    for (let k = 0; k < n; k++) {
      const c = actors[(k + from) % n]!;
      if (!c.bot) continue;
      // (A bot on a parkour link thinks every tick until it lands: its jump is timed to the tick.)
      const due = every === 1 || (this.tick + c.slot) % every === 0 || deferredBefore.has(c.slot) || c.bot.parkouring;
      // Big matches: a bot with nobody to fight thinks on its own ticks and keeps its last move in between.
      if (!due && this.coastBot(c, every)) continue;
      const hostiles = hostilesOf(c);
      // Objective modes can narrow what a bot notices (flag carriers keep running).
      const aware = this.mode && !c.npc ? this.mode.botAwareness(c) : Infinity;
      const npc = c.npc;
      const bare = this.bare(c);
      // Dormant NPCs (no enemy within earshot of the squad's area) skip thinking entirely.
      // Zombies always know where the living are, and a wave's soldiers come for them from wherever they rose.
      const shambler = npc?.role === 'zombie';
      if (npc && !shambler && !this.waveSoldier(c) && c.alive && !c.bot.lastSeen && !this.encounters.roaming(c.slot) && !hostiles.some((o) => horizontalDistance(o.move.pos, c.move.pos) < 70)) {
        c.queue.push({ seq: c.lastSeq + 1, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch, buttons: 0 });
        continue;
      }
      const others = aware < Infinity || anySentries ? [...(aware < Infinity ? hostiles.filter((o) => horizontalDistance(o.move.pos, c.move.pos) <= aware) : hostiles).map((o) => views.get(o.slot)!), ...this.hostileSentries(c)] : hostileViews(c, hostiles);
      const allies = c.faction === null ? undefined : factionViews.get(c.faction);
      const tt = simProfile.on ? performance.now() : 0;
      // Over the think budget, a bot due to think steers (or coasts) this tick and thinks first on the next.
      const over = due && every > 1 && thoughts >= cap && !deferredBefore.has(c.slot) && !c.bot.parkouring;
      const mayWait = every > 1 && (!due || over) && c.alive && !c.mount;
      // (A steering bot has no use for its goal, except a class's own input below.)
      let orderGoal = mayWait && !this.classes ? undefined : this.botGoal(c, hostiles, zombies, coop);
      const view: BotWorldView = {
        tick: this.tick,
        self: views.get(c.slot)!,
        others,
        fallen,
        physics: this.physics,
        // Shared sight lines and bounded perception only in big matches: smaller ones see exactly as before.
        sight: every > 1 ? this.sight : undefined,
        crowded: every > 1,
        // (The ones a map or the moment may not have are present all the same, undefined: a view whose fields came and
        // went with a smoke cloud or the ice was a hidden class of its own, and the brain's code deoptimized on each.)
        smoke: this.smokeClouds().length ? this.smokeClouds() : undefined,
        nav: this.nav,
        spawnPoints: orderGoal === undefined ? spawnPoints : npc && orderGoal ? [orderGoal.pos] : (c.faction && teamRoam.get(c.faction)) || spawnPoints,
        pickups: npc || bare ? npcPickups : this.withSupplyStops(classCarries(c.cls, 'frag') ? this.withoutFull(pickups, c) : (classPickups ??= pickups.filter((p) => p.item.effect.kind !== 'throwable' || p.item.effect.throwable === 'airstrike')), c),
        inventory: this.inventoryOf(c),
        // (An Inverter it couldn't set now is nothing to throw: setLimit.)
        throwables: c.throwable && !this.setLimit(c, THROWABLE_DEFS[c.throwable.kind].projectile) ? c.throwable.count : 0,
        // (null: none, and it would like some; undefined: a class that carries none, so none to restock for.)
        throwable: c.throwable?.kind ?? (classCarries(c.cls, 'frag') ? null : undefined),
        struck: c.throwable?.kind === 'rewind' ? (slot: number) => this.assistHits.last(c.slot, slot) : undefined,
        held: c.current,
        reloading: c.reloadTicks > 0,
        blockers: blockersFor(c.faction),
        ice: iceAndBarrels.length ? iceAndBarrels : undefined,
        shut: shutFor(c.faction),
        doorButtons: doorButtonsFor(c.faction),
        handDoors: this.scenario.handDoors(c.faction, views.get(c.slot)!.pos),
        lifts: lifts.length ? lifts : undefined,
        portals: portals.length ? portals : undefined,
        ziplines: this.zipRides.length ? this.zipRides.map((r) => ({ start: r.start, end: r.end, on: teamAllows(r.team, c.faction) })) : undefined,
        ladders: this.ladders.length ? this.ladders : undefined,
        // (Switched off, for measuring: every armed mine a hazard to stop at, or only the enemy's.)
        hazards: armed.length && !(BOT_SWITCHES.minePass && avoid) ? [...hazards, ...(BOT_SWITCHES.minePass ? this.minesAgainst(c, armed) : armed)] : hazards,
        prox: armed.length && BOT_SWITCHES.minePass && avoid ? this.minesAgainst(c, armed) : undefined,
        mines: planted.length ? this.minesFor(c, planted) : undefined,
        wails: this.wails.length ? this.wailsFor(c) : undefined,
        fall: this.fallView,
        pads: this.pads.length ? this.pads : undefined,
        giveWay: giveWay.length ? giveWay : undefined,
        holes: holes.length ? holes : undefined,
        orderGoal: orderGoal ?? null,
        lastLife: (this.mode?.lastLife && !npc) || undefined,
        allies,
        // Its rounds and blasts hurt teammates (canHurt): it minds them in its line of fire and blasts.
        friendlyFire: (this.rules.friendlyFire ?? 'off') !== 'off' && !c.npc ? true : undefined,
        // Focused bots (flag carriers) also ignore distant gunfire and near misses: they keep running.
        noises: aware < Infinity ? undefined : noises,
        light: this.botLight(),
        steps: aware < Infinity ? undefined : steps,
        shotAt: aware < Infinity ? null : (c.shotAt ?? null),
        // Bots that may not take a vehicle right now (carrying the bomb, leading hostages) don't see any to get in.
        mounts: aware < Infinity || bare ? undefined : mounts && !c.mount && this.mode?.blocksVehicle(c) ? mounts.filter((m) => m.kind !== 'vehicle') : mounts,
        // Every mount's hull, for walking round the ones standing still (BotBrain.pastHulls), even for a focused bot.
        hulls: c.mount ? undefined : hulls,
        deepAt: this.liquids.length ? this.deepAt : undefined,
        burnsAt: this.liquids.some((l) => LIQUID_SPECS[l.liquid].dps >= 30) ? this.burnsAt : undefined,
        seat: c.mount ? this.seatView(c) : null,
        guides: this.guides,
        squad: npc ? this.encounters.squadFor(c.slot, npc.role) : null,
        // (Always present, so every view has one shape: bot code reading it stays monomorphic.)
        alliesGrid: every > 1 && c.faction !== null ? alliesGrids.get(c.faction) : undefined,
        plan: npc || bare || !director || c.kind !== 'bot' ? undefined : director.planFor(c.slot),
      };
      // Big matches: between its full thinks a fighting bot steers: perception runs when due, its aim
      // follows the target and the trigger discipline runs, its move carries on (see BotBrain.steer).
      let input: PlayerInput | null = null;
      if (mayWait) {
        const last = this.botThought.get(c.slot);
        const s = last && this.tick - last.tick < every ? c.bot.steer(view) : null;
        if (s && last) {
          input = { seq: c.lastSeq + 1, forward: s.forward, right: s.right, yaw: s.yaw, pitch: s.pitch, buttons: (last.input.buttons & COAST_BUTTONS) | (s.fire ? BUTTON_FIRE : 0) | (s.zoom ? BUTTON_ZOOM : 0) };
          if (simProfile.on) simProfile.count('botSteer');
        } else if (over && this.coastBot(c, every, true)) {
          deferred.add(c.slot);
          if (simProfile.on) simProfile.count('botDeferred');
          continue;
        }
        if (input && over) {
          deferred.add(c.slot);
          if (simProfile.on) simProfile.count('botDeferred');
        }
      }
      if (!input) {
        if (orderGoal === undefined) {
          orderGoal = this.botGoal(c, hostiles, zombies, coop);
          view.orderGoal = orderGoal;
          view.spawnPoints = npc && orderGoal ? [orderGoal.pos] : (c.faction && teamRoam.get(c.faction)) || spawnPoints;
        }
        input = c.bot.think(view);
        // (A fallen bot's is over at once: the budget is the living ones', as it was worked out from.)
        if (c.alive) thoughts++;
        if (simProfile.on) {
          const took = performance.now() - tt;
          simProfile.add('botThink', took);
          simProfile.count('botThink');
          // The slowest single think (bench --spikes: one bot's bad moment, or many ordinary ones).
          if (took > (simProfile.ms.get('botThink slowest') ?? 0)) simProfile.ms.set('botThink slowest', took);
        }
      }
      // Melee creatures rush the target they can see instead of keeping their distance.
      if (npc && NPC_ROLE_SPECS[npc.role].melee && c.alive) {
        const target = c.bot.target === null ? null : this.actor(c.bot.target);
        chargeIntoMelee(input, c.move.pos, target?.alive ? target.move.pos : null, getWeapon(NPC_ROLE_SPECS[npc.role].weapon).range);
      }
      if (!npc) this.mode?.botInput?.(c, input);
      if (!npc) this.classes?.botInput(c, input, orderGoal ?? null);
      if (!npc && c.alive && !c.mount && this.rules.weapons === 'discs') this.dodgeDiscs(c, input);
      this.planeBot(c, input);
      // Bots fight recoil like players do, as well as their skill allows (spec §40).
      if (c.alive && (c.gun.rp > 0 || c.gun.ry !== 0)) {
        const k = c.bot.difficulty.aim.recoilComp ?? 0.5;
        input.rc = [c.gun.rp * k, c.gun.ry * k];
      }
      // Resupplying (sim/holdUse.ts): a bot waits it out, standing still with E held, unless it has to fight (firing
      // cancels the hold; it presses again when it is next beside the stock and short).
      if (c.hold?.kind === 'resupply' && !(input.buttons & (BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE))) {
        input.buttons = (input.buttons & ~(BUTTON_JUMP | BUTTON_SPRINT)) | BUTTON_USE_HOLD;
        input.forward = 0;
        input.right = 0;
      }
      c.queue.push(input);
      if (every > 1) this.botThought.set(c.slot, { input, tick: this.tick });
    }
    this.botDeferred = deferred;
    this.lastAiMs = performance.now() - t0;
  }

  /** Bots' views of the actors, by actor ID, refilled each tick (runBots). */
  private readonly views = new Map<number, CombatantView>();
  /** Each bot's last thought-out (or steered) input and its tick (only kept in big matches, see coastBot). */
  private readonly botThought = new Map<number, { input: PlayerInput; tick: number }>();
  /** Bots whose think the budget put off last tick: they think first this tick. */
  private botDeferred = new Set<number>();
  /** Grids reused tick to tick (runBots). */
  private readonly grids: ViewGrid[] = [];

  /** Squads, roles and each side's map knowledge for Player Bots (bots/director.ts); made with the first bot. */
  private director: BotDirector | null = null;
  /** The bots' common trips with their corridors (botTrips); null until asked for, and again once the navmesh changes. */
  private trips: (BotTripSpec & { trip: Trip })[] | null = null;

  /** A side's team brain (bots/teamBrain.ts: its groups, pushes and prices), for measuring and tests; null before the first bot. */
  teamBrain(side: string): TeamBrain | null {
    return this.director?.brainFor(side) ?? null;
  }

  /** A Player Bot's role this match (director.ts: squad, camper, sniper, lone wolf), for measuring; null without one. */
  botRole(slot: number): string | null {
    return this.director?.roleOf(slot) ?? null;
  }

  /**
   * The trips a team's bots make again and again (the mode's: base to flag, spawn to hill...; without a mode, each
   * team's spawn to the other's) and two or three corridors for each (nav/corridors.ts: a few ms each, kept per
   * navmesh), worked out the first time they are asked for (at setup: refreshRoles) and again once the navmesh is
   * rebuilt (Fort Wars). The team brain spreads its groups over them; the scorecard measures who walks which.
   */
  /** Measuring (bot-report, tests): every mount's id, state, crew and limited ammunition, read only. */
  mountStates(): { index: number; id: string; pos: Vec3; yaw: number; speed: number; health: number; alive: boolean; seats: readonly (number | null)[]; shells: (number | null)[] }[] {
    return this.mounts.map((m) => ({ index: m.index, id: m.def.id, pos: { ...m.pos }, yaw: m.yaw, speed: m.speed, health: Math.max(0, m.health), alive: m.alive, seats: [...m.seats], shells: m.guns.map((g) => g?.shells ?? null) }));
  }

  botTrips(): readonly (BotTripSpec & { trip: Trip })[] {
    if (this.trips) return this.trips;
    let specs: readonly BotTripSpec[] = this.mode?.botTrips?.() ?? [];
    if (!this.mode && this.teams && this.teams.length === 2) {
      const [a, b] = this.teams;
      const ha = teamHome(this.spawnPoints, a!.id);
      const hb = teamHome(this.spawnPoints, b!.id);
      if (ha && hb) specs = [{ team: a!.id, from: ha, to: hb, kind: 'attack' }, { team: b!.id, from: hb, to: ha, kind: 'attack' }];
    }
    this.nav.mainPlaces();
    return (this.trips = specs.map((s) => ({ ...s, trip: findCorridors(this.nav, s.from, s.to) })));
  }
  /** Player Bots the roles were last handed out for (-1: hand them out again). */
  private rolesFor = -1;

  /**
   * Roles for the Player Bots (director.ts assignRoles: campers, snipers and
   * lone wolves a small share each, by the match's bot style), when the roster
   * has changed. The first time a camper or sniper turns up, the map's vantage
   * spots are worked out (once per map: vantage.ts), at setup, not mid-tick.
   */
  private refreshRoles(): void {
    const bots = this.combatants().filter((c) => c.kind === 'bot' && c.bot);
    if (!bots.length || bots.length === this.rolesFor) return;
    this.rolesFor = bots.length;
    // (The main area's places: regions, lanes and vantage spots a route gets to, not roofs and pits.)
    const places = this.nav.mainPlaces();
    // (With the map's bot hints, MapMaker's: extra candidates on top of the computed spots; bots/hints.ts.)
    this.director ??= new BotDirector(this.seed, regionLayout(places, this.groundAt), places, (a, b) => this.physics.lineOfSight(a, b), mapBotHints(this.map));
    const roles = assignRoles(
      bots.map((c) => ({ slot: c.slot, profile: c.bot!.profile, side: c.faction })),
      this.rules.botStyle ?? 'mixed',
      this.seed,
    );
    // Fireteams: every bot plays in its squad (no lone campers or snipers wandering off from it).
    if (this.fireteams) for (const k of roles.keys()) roles.set(k, 'squad');
    for (const [slot, role] of roles) this.director.setRole(slot, role);
    // Jobs by weapon (bots/weaponRole.ts: recon, support, assault) wherever roles are handed out (not Fireteams: its
    // squads play as one).
    const arms = bots.length >= ROLE_MIN_BOTS && !this.fireteams;
    for (const c of bots) {
      const plan = this.director.planFor(c.slot);
      plan.arms = arms;
      plan.cls = c.cls?.id ?? null;
      // (Its side from the start, not from the director's first pass a second in: the first spots taken at spawn kept no
      // spacing from teammates', and two of a side's snipers held spots 18 m apart for half a minute.)
      if (this.teams && c.faction) plan.side ??= c.faction;
      // (Its side's pickup claims from the start too: the first rush for the items is when a side's bots herd most.)
      if (plan.side) plan.claims ??= this.director.claimsFor(plan.side);
    }
    // Bots that spawned this tick, before their roles were known: a sniper takes the weapon set's scoped gun now.
    for (const c of bots) this.rearmForRole(c);
    // The common trips' corridors, here at setup rather than in a tick (a few ms each).
    this.botTrips();
    // (Spots for recon too: a bot that picks up a sniper's rifle takes one.)
    if (!this.director.vantage && (arms || [...roles.values()].some((r) => r === 'camper' || r === 'sniper'))) {
      // (With the roofs and ledges only parkour reaches, nav/parkour.ts: snipers' spots others don't go to.)
      const ray = (o: Vec3, d: Vec3, max: number) => this.physics.raycastWorld(o, d, max);
      this.director.vantage = new VantageBoard(withHintSpots(vantageFor(places, ray, this.nav.parkourPlaces()), hintSpots(this.director.hints, ray)));
      // Snipers' spots are worth more the better they look down the ways the enemy comes (the trips' corridors).
      const lanes = this.botTrips().flatMap((t) => t.trip.corridors.map((c) => c.line));
      const sees = (a: Vec3, b: Vec3) => this.physics.lineOfSight(a, b);
      this.director.vantage.lanes(lanes, sees);
      // Where a body its size sees nothing from a spot as it was found: turned, held higher or left out (postView.ts).
      if (BOT_SWITCHES.postView) this.director.vantage.watchFrom(places, lanes, sees);
      for (const c of bots) this.director.planFor(c.slot).vantage = this.director.vantage;
    }
  }

  /**
   * The director's low-rate pass (once a second per side, sides staggered):
   * each team's region knowledge, and squads in big team matches without an
   * objective mode (objective modes send bots where the objective is).
   */
  private directBots(actors: readonly Combatant[]): void {
    const d = this.director;
    d?.vantage?.step();
    const teams = this.teams;
    if (!d || !teams) return;
    const ft = this.fireteams;
    const squads = (actors.length >= CLUSTER_MIN_PLAYERS || !!ft) && !this.mode && this.rules.mode !== 'core.coop' && this.rules.mode !== 'core.zombies' && this.rules.mode !== 'core.horde';
    const trips = this.botTrips();
    const all = trips.map((x) => x.trip);
    teams.forEach((t, i) => {
      if ((this.tick + i * 29) % TICK_RATE !== 0) return;
      // What the mode says about the side (its attackers' objective, an enemy to cut off) for the team brain.
      const brief = this.mode?.botBrief?.(t.id) ?? null;
      const everyone: Vec3[] = [];
      const members: DirectorMember[] = [];
      for (const c of actors) {
        if (c.faction !== t.id || !c.alive) continue;
        everyone.push(c.move.pos);
        if (!c.bot || c.npc || c.kind !== 'bot') continue;
        const fighting = c.bot.target !== null;
        const seen = c.bot.lastSeen;
        const ordered = !!c.order && this.tick <= c.order.until;
        // Fireteams: a member follows its squad (the team brain plans for its bot leader only); no squads by proximity.
        const team = ft?.squadOf(c.slot);
        const follower = !!team && team.leader !== c.slot;
        members.push({
          slot: c.slot,
          pos: c.move.pos,
          fighting,
          enemyAt: fighting && seen ? seen.pos : null,
          free: !team && !c.mount && !c.order && !c.botSet?.squad && c.bot.roleIn(d.planFor(c.slot)) === 'squad',
          teamLeader: this.isLeader(c),
          profile: c.bot.profile,
          // (The mode's goal only when the mode briefs the side: the team brain's groups are made of its attackers.)
          goal: brief && !ordered && !follower ? (this.mode?.botGoal(c, []) ?? null) : null,
          corridor: c.bot.corridor,
          ordered: ordered || !!c.botSet?.squad || follower,
          mounted: !!c.mount,
          seen: seen && this.tick - seen.tick < TICK_RATE * 1.5 ? seen.pos : null,
          // (Fireteams: a bot-led squad's member plays its leader's play: the same group, corridor and staging.)
          ...(follower && team && !team.human && team.leader !== null ? { unit: team.leader } : {}),
          arms: c.bot.jobIn(d.planFor(c.slot)),
        });
      }
      const base = this.baseOf(t.id);
      const towards = this.spawnPoints.filter((s) => s.team !== null && s.team !== base && !s.generated).map((s) => s.pos);
      const own = trips.filter((x) => x.team === t.id).map((x) => x.trip);
      // Fireteams: its bot-led squads as the director's (fixed) squads, leader first, the members alive.
      const fixed = ft ? ft.teamSquads(t.id).filter((q) => !q.human && q.leader !== null).map((q) => [q.leader!, ...q.members.filter((m) => m !== q.leader && this.slots[m]?.alive)]) : null;
      d.update(this.tick, t.id, everyone, members, towards.length ? towards : null, squads, (slot, at) => this.slots[slot]?.bot?.alert(at, this.tick), brief, own, all, fixed);
    });
  }

  /** The team brain's own goal for a bot (an interceptor's cut-off point), if it has one. */
  private jobGoal(c: Combatant): { pos: Vec3; radius: number } | null {
    if (c.kind !== 'bot' || !this.director) return null;
    return this.director.planFor(c.slot).job?.goal ?? null;
  }

  /** Where a bot is told to go (squad orders, teammates' orders, co-op and mode goals), or null to roam. */
  private botGoal(c: Combatant, hostiles: Combatant[], zombies: boolean, coop: boolean): { pos: Vec3; radius: number } | null {
    const g = this.botGoalOf(c, hostiles, zombies, coop);
    return this.fireteams && c.bot && c.kind === 'bot' ? this.fireteamPlayGoal(c, g) : g;
  }

  private botGoalOf(c: Combatant, hostiles: Combatant[], zombies: boolean, coop: boolean): { pos: Vec3; radius: number } | null {
    const npc = c.npc;
    if (npc) return npc.role === 'zombie' ? this.nearestGoal(c, hostiles, 1.5) : this.waveSoldier(c) ? this.waveOrder(c, hostiles) : this.encounters.goalFor(c.slot);
    // Fireteams: a squad member does what its squad was told (its leader's order, following its leader), unless it
    // carries the objective (a flag, the bomb: what keeps a carrier out of vehicles), which it takes where it goes.
    const told = this.fireteamGoal(c);
    if (told && !this.mode?.blocksVehicle(c)) return told;
    const order = this.teammateOrder(c);
    if (order) return order;
    const squad = this.squadGoal(c);
    if (squad !== undefined) return squad;
    // The team brain's job for it (an interceptor cutting off our flag's carrier), over the mode's goal.
    const job = this.jobGoal(c);
    if (job) return job;
    const goal = zombies ? this.holdOutGoal(c, hostiles) : coop ? this.coopGoal(c, hostiles) : this.classGoal(c, this.mode?.botGoal(c, hostiles) ?? null);
    // A squad's leader: its followers go where it goes.
    if (c.botSet?.squad) this.leadGoals.set(c.slot, goal);
    return goal;
  }

  /** Squads of the host's bot set: "side|label" -> the leader's slot (the first of them alive), rebuilt once a tick. */
  private squadLeads: { tick: number; lead: Map<string, number> } | null = null;
  /** Each squad leader's own goal when it last thought (null: roaming). */
  private readonly leadGoals = new Map<number, { pos: Vec3; radius: number } | null>();

  private squadKey(c: Combatant): string | null {
    const label = c.botSet?.squad;
    // Squads only make sense with a side: team modes and co-op (in a free-for-all everyone is an enemy).
    if (!label || c.kind !== 'bot' || c.away || c.faction === null) return null;
    return `${c.faction}|${label.toLowerCase()}`;
  }

  /**
   * A bot in a squad of the host's set that isn't its leader: back to the leader when it strays (more than
   * SQUAD_STRAY m), else the leader's own goal, else (the leader roaming) close by the leader. Undefined: not
   * a follower (no squad, or it leads), so its own goals apply.
   */
  private squadGoal(c: Combatant): { pos: Vec3; radius: number } | null | undefined {
    const key = this.squadKey(c);
    if (!key) return undefined;
    if (this.squadLeads?.tick !== this.tick) {
      const lead = new Map<string, number>();
      for (const x of this.combatants()) {
        const k = x.alive ? this.squadKey(x) : null;
        if (k && !lead.has(k)) lead.set(k, x.slot);
      }
      this.squadLeads = { tick: this.tick, lead };
    }
    const slot = this.squadLeads.lead.get(key);
    const leader = slot === undefined ? undefined : this.slots[slot];
    if (!leader || leader === c || !leader.alive) return undefined;
    if (horizontalDistance(c.move.pos, leader.move.pos) > SQUAD_STRAY) return { pos: leader.move.pos, radius: 5 };
    return this.leadGoals.get(leader.slot) ?? { pos: leader.move.pos, radius: 6 };
  }

  private gridFor(i: number, list: readonly CombatantView[]): ViewGrid {
    const g = this.grids[i] ?? (this.grids[i] = new ViewGrid());
    return g.reset(list);
  }

  /** The bot's weapons as it sees them: the same objects tick to tick, refreshed (no allocation per bot a tick). */
  private inventoryOf(c: Combatant): InventoryView[] {
    let list = this.botInventory.get(c.slot);
    if (!list) this.botInventory.set(c.slot, (list = []));
    let i = 0;
    for (const w of c.weapons.values()) {
      const v = list[i];
      if (v) {
        v.def = w.def;
        v.mag = w.mag;
        v.reserve = w.reserve;
        v.alt = w.alt;
        v.altReady = this.tick >= (w.altReadyAt ?? 0) && !w.overheated;
      } else list[i] = { def: w.def, mag: w.mag, reserve: w.reserve, alt: w.alt, altReady: this.tick >= (w.altReadyAt ?? 0) && !w.overheated };
      i++;
    }
    list.length = i;
    return list;
  }

  private readonly botInventory = new Map<number, InventoryView[]>();

  /**
   * Think budget: up to BOT_FULL_RATE thinking bots (Player Bots and awake
   * NPCs) all think every tick; past that, bots think in full on one tick in
   * BOT_THINK_EVERY (20 Hz), steering (fighting) or coasting (not) in between.
   */
  private botBudget(actors: readonly Combatant[]): number {
    let n = 0;
    for (const c of actors) if (c.bot && c.alive) n++;
    return n > BOT_FULL_RATE ? BOT_THINK_EVERY : 1;
  }

  /**
   * Between its thinks, a bot that is alive, on foot, not fighting and not
   * under fire repeats the move it thought out last (without one-shot buttons),
   * and a fallen one, its death taken in, waits.
   * `force` (over the think budget): a fighting bot too. Returns false when it
   * should think now.
   */
  private coastBot(c: Combatant, every: number, force = false): boolean {
    const fallen = !c.alive;
    if (c.mount || (fallen && c.bot!.state !== 'dead')) return false;
    if (!force && !fallen && (c.bot!.target !== null || (c.shotAt && this.tick - c.shotAt.tick <= every))) return false;
    const last = this.botThought.get(c.slot);
    if (!last || this.tick - last.tick >= every) return false;
    // Field by field (no rest/spread copy: two bots in three coast on any tick of a big match).
    const i = last.input;
    // (A fighting bot put off by the think budget keeps its finger on the trigger for that tick.)
    const next: PlayerInput = { seq: c.lastSeq + 1, forward: i.forward, right: i.right, yaw: i.yaw, pitch: i.pitch, buttons: i.buttons & (force ? COAST_BUTTONS | BUTTON_FIRE : COAST_BUTTONS) };
    if (i.viewTick !== undefined) next.viewTick = i.viewTick;
    if (i.rc) next.rc = i.rc;
    c.queue.push(next);
    return true;
  }

  /**
   * Sentries that would shoot this bot, close enough to matter, as targets it
   * can shoot back at (they can be destroyed). Seen as a prone figure so the
   * bot aims at the gun's body, not over it.
   */
  private hostileSentries(c: Combatant): CombatantView[] {
    const out: CombatantView[] = [];
    for (const m of this.mounts) {
      const spec = m.def.sentry;
      if (!spec || !m.alive || m.builtBy === c.slot) continue;
      if (m.faction !== null && relation(this.factions, m.faction, c.faction) !== 'enemy') continue;
      if (horizontalDistance(m.pos, c.move.pos) > spec.range + 10) continue;
      out.push({ slot: SENTRY_VIEW_BASE + m.index, pos: m.pos, yaw: m.aimYaw, pitch: 0, health: Math.max(0, m.health), armor: 0, alive: true, stance: 2, human: false, mounted: false, grounded: true, object: true, concealed: false, size: 1 });
    }
    return out;
  }

  /** Is vehicle `m` on or over water (or another liquid): afloat, its feet in it, or (a flyer) water under it? */
  private overWater(m: MountRt): boolean {
    if (m.afloat || liquidAt(this.liquids, { x: m.pos.x, y: m.pos.y + 0.2, z: m.pos.z }) || liquidAt(this.liquids, { x: m.pos.x, y: m.pos.y - 0.5, z: m.pos.z })) return true;
    if (!m.def.vehicle?.fly) return false;
    const hit = this.physics.raycastHit({ x: m.pos.x, y: m.pos.y - 0.05, z: m.pos.z }, { x: 0, y: -1, z: 0 }, 60);
    const below = hit ? m.pos.y - 0.05 - hit.dist : m.pos.y - 60;
    // The first liquid between it and the ground under it.
    for (let y = m.pos.y - 0.5; y > below; y -= 1) if (liquidAt(this.liquids, { x: m.pos.x, y, z: m.pos.z })) return true;
    return false;
  }

  /** Turrets and vehicles as bots see them (built once per tick). */
  private mountViews(actors: readonly Combatant[]): MountView[] {
    const humans = actors.filter((a) => a.kind === 'human' && a.alive);
    return this.mounts.map((m) => ({
      index: m.index,
      kind: m.def.kind,
      pos: m.pos,
      yaw: m.yaw,
      health: Math.max(0, m.health) / m.def.health,
      alive: m.alive,
      enterRadius: m.def.enterRadius,
      seats: m.def.seats.map((s, i) => ({ role: s.role, free: m.seats[i] === null, ...(m.seats[i] !== null ? { by: m.seats[i]! } : {}), ...(s.weapon ? { weapon: getWeapon(s.weapon) } : {}), ...(s.arc !== undefined ? { arc: s.arc } : {}), ...(s.facing ? { facing: s.facing } : {}), ...(s.ammo && m.guns[i]?.shells !== undefined ? { shells: m.guns[i]!.shells, maxShells: s.ammo.max, ...(s.ammo.pickups ? { refills: s.ammo.pickups } : {}) } : {}) })),
      ...(m.def.vehicle ? { maxSpeed: m.def.vehicle.maxSpeed, speed: Math.abs(m.speed) } : {}),
      ...(m.def.vehicle && m.speed < -0.5 ? { reversing: true } : {}),
      ...(m.burning ? { burning: true } : {}),
      ...(!m.alive && m.wreckUntil > this.tick ? { wreck: true } : {}),
      ...(m.floats ? { floats: true, afloat: m.afloat } : {}),
      ...(m.wedged ? { wedged: true } : {}),
      ...(m.def.vehicle && this.stopped(m) && !(m.rigid && tippedOver(m.rigid)) ? { stopped: true } : {}),
      ...(this.stopped(m) ? { offFor: m.offUntil! - this.tick + 1 } : {}),
      ...(m.route ? { carrier: true } : {}),
      ...(m.def.armour?.sealed ? { sealed: true } : {}),
      ...(m.def.armour && (m.def.armour.bullets ?? 1) < 0.5 ? { armoured: true } : {}),
      ...(m.def.bailHealth !== undefined ? { bailHealth: m.def.bailHealth } : {}),
      ...(m.def.vehicle?.pivot ? { pivots: true } : {}),
      ...(m.def.vehicle && this.liquids.length && this.overWater(m) ? { overWater: true } : {}),
      ...(m.def.vehicle && !m.def.vehicle.fly ? { routeHalfWidth: Math.min(m.def.half[0], m.def.half[2]) * (m.def.vehicle.routeFit ?? ROUTE_FIT) } : {}),
      half: m.def.half,
      body: m.body,
      humanNear: humans.some((h) => horizontalDistance(h.move.pos, m.pos) < 35),
    }));
  }

  private seatView(c: Combatant): SeatView | null {
    const m = this.mounts[c.mount!.index];
    const seat = m?.def.seats[c.mount!.seat];
    if (!m || !seat) return null;
    // The gun it fires: its seat's, or (a driver, driverFires) the empty gunner seat's, with that seat's arc.
    const gs = this.gunSeatOf(c);
    const gun = gs === null ? null : m.guns[gs];
    const aim = gs === null ? seat : m.def.seats[gs]!;
    // (A driver working the seat's gun has their own arc there: SeatDef.driverArc.)
    const arc = gs !== null && gs !== c.mount!.seat ? (aim.driverArc ?? aim.arc) : aim.arc;
    const ammo = gs === null ? undefined : m.def.seats[gs]!.ammo;
    return { mount: m.index, seat: c.mount!.seat, role: seat.role, ...(seat.role !== 'driver' && !seat.seated && !m.def.airplane ? { ducks: true } : {}), ...(gun ? { weapon: gun.def } : {}), ...(arc !== undefined ? { arc } : {}), ...(aim.facing ? { facing: aim.facing } : {}), heat: gun?.heat ?? 0, overheated: gun?.overheated ?? false, ...(gun?.shells !== undefined && ammo ? { shells: gun.shells, maxShells: ammo.max, ...(ammo.pickups ? { refills: ammo.pickups } : {}) } : {}) };
  }

  /**
   * Footsteps (bots/notice.ts STEPS; docs/BOTS.md, "Noticing"): each person and bot on foot makes a step now and then
   * by how it moves (sprinting heard furthest, walking less, crouch-walking and creeping not at all) and one on landing
   * from a jump; kept STEPS.keep ticks. Only made while a bot is in the match to hear them.
   */
  private noteSteps(): void {
    const tick = this.tick;
    const keep = this.steps;
    let n = 0;
    for (const st of keep) if (tick - st.tick < STEPS.keep) keep[n++] = st;
    keep.length = n;
    const slots = this.slots;
    let hearer = false;
    for (const c of slots) if (c && c.kind === 'bot' && c.alive) {
      hearer = true;
      break;
    }
    if (!hearer) return;
    // Each mover's last place, time in the air and next step: plain numbers by slot (no object per mover).
    const X = this.stepX;
    const Z = this.stepZ;
    const air = this.stepAir;
    const next = this.stepNext;
    for (const c of slots) {
      if (!c) continue;
      const p = c.move.pos;
      const i = c.slot;
      if (Number.isNaN(X[i]!)) {
        X[i] = p.x;
        Z[i] = p.z;
        air[i] = 0;
        next[i] = tick;
      }
      const speed = Math.hypot(p.x - X[i]!, p.z - Z[i]!) / TICK_DT;
      X[i] = p.x;
      Z[i] = p.z;
      if (!c.alive || c.mount || c.move.zip !== undefined || c.move.climb || c.move.chute) {
        air[i] = 0;
        continue;
      }
      if (!c.move.grounded) {
        air[i]!++;
        continue;
      }
      let range = 0;
      if (air[i]! >= STEPS.airTicks) range = STEPS.land;
      else if (tick >= next[i]! && speed > STEPS.walkSpeed && !stanceOf(c.move)) range = c.move.sprint ? STEPS.sprint : STEPS.walk;
      air[i] = 0;
      if (!range) continue;
      next[i] = tick + (c.move.sprint ? STEPS.sprintEvery : STEPS.walkEvery);
      keep.push({ pos: { x: p.x, y: p.y, z: p.z }, tick, by: c.slot, range });
    }
  }

  /**
   * What bots hear and feel this tick: gunfire and explosions become noises
   * (kept for a second), and shots passing close to (or hitting) someone mark
   * them as under fire, with where it came from.
   */
  private noteCombat(events: readonly GameEvent[]): void {
    this.noises = this.noises.filter((n) => this.tick - n.tick < TICK_RATE);
    if (this.wails.length) this.wails = this.wails.filter((w) => this.tick - w.tick < TICK_RATE / 2);
    let actors: Combatant[] | undefined;
    for (const ev of events) {
      if (ev.e === 'explode') this.noises.push({ pos: { x: ev.p[0], y: ev.p[1], z: ev.p[2] }, tick: this.tick, by: ev.s, range: 60 });
      if (ev.e === 'impact') {
        // A bullet that flew a while: a near miss (or a hit) still sends bots into cover.
        const shooter = this.actor(ev.s);
        const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
        const to = { x: ev.to[0], y: ev.to[1], z: ev.to[2] };
        if (shooter) for (const c of (actors ??= this.actors())) if (c.bot && c.alive && this.hostile(shooter, c) && (ev.hit === c.slot || segmentDistance(c.move.pos, from, to, CHEST) < 1.6)) c.shotAt = { tick: this.tick, from };
        continue;
      }
      if (ev.e !== 'shot' || ev.s < 0) continue;
      const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
      // A suppressed shot is heard over a shorter distance, a muzzle brake's further (content/attachments.json `heard`);
      // and by the gun's own loudness (bots/notice.ts LOUD: a machine gun's or a shotgun's further, a pistol's less far).
      const heardBy = this.actor(ev.s);
      const loud = (BOT_SWITCHES.quietGuns ? gunLoudness(CORE_WEAPONS[ev.w]) : 1) * (heardBy ? (this.modsFor(heardBy, ev.w).heard ?? 1) : 1);
      // (From a mount's seat: with what the mount stands on and its own hull, for the ear: MOUNT-EAR.)
      const on = heardBy?.mount ? this.mounts[heardBy.mount.index] : undefined;
      this.noises.push({ pos: from, tick: this.tick, by: ev.s, range: SHOT_HEARD * loud, shot: true, loud, ...(on ? { floor: on.pos.y, hull: on.body } : {}) });
      this.lastShot.set(ev.s, this.tick);
      const shooter = this.actor(ev.s);
      const end = ev.to[0];
      if (!shooter || !end) continue;
      const to = { x: end[0], y: end[1], z: end[2] };
      for (const c of (actors ??= this.actors())) {
        if (!c.bot || !c.alive || !this.hostile(shooter, c)) continue;
        if (ev.hit.includes(c.slot) || segmentDistance(c.move.pos, from, to, CHEST) < 1.6) c.shotAt = { tick: this.tick, from };
      }
    }
    // A vehicle being driven is heard (its engine), twice a second, further the faster it goes: before, bots only knew
    // of one they could see, so a buggy coming up behind them, or its driver getting out there, went unnoticed until
    // the driver fired (owner, 2026-11-15).
    for (const m of this.mounts) {
      if (!m.alive || !m.def.vehicle || m.def.airplane || Math.abs(m.speed) < ENGINE_HEARD_SPEED || (this.tick + m.index) % ENGINE_NOISE_TICKS !== 0) continue;
      const driver = m.seats[m.def.seats.findIndex((seat) => seat.role === 'driver')];
      if (driver === null || driver === undefined) continue;
      this.noises.push({ pos: { ...m.pos }, tick: this.tick, by: driver, range: Math.min(ENGINE_NOISE_RANGE, 15 + Math.abs(m.speed) * 1.5) });
    }
    if (this.noises.length > 48) this.noises.splice(0, this.noises.length - 48);
  }

  /**
   * Co-op Player Bots head for the nearest enemy they know of (the mission's
   * NPCs), or stay near a human when there is nothing to fight.
   */
  /** The nearest of `among` (a zombie's prey), as a goal. */
  private nearestGoal(c: Combatant, among: readonly Combatant[], radius: number): { pos: Vec3; radius: number } | null {
    let best: Vec3 | null = null;
    let bestD = Infinity;
    for (const h of among) {
      const d = horizontalDistance(h.move.pos, c.move.pos) + Math.abs(h.move.pos.y - c.move.pos.y) * 2;
      if (d < bestD) {
        bestD = d;
        best = h.move.pos;
      }
    }
    return best ? { pos: best, radius } : null;
  }

  /**
   * A soldier of a wave (sim/holdout.ts): nobody's squad, so the encounters have no orders for it. Without any it roamed
   * between the starts, or slept with nobody within 70 m, until it was taken for lost (HOLDOUT-LOST).
   */
  private waveSoldier(c: Combatant): boolean {
    return !!this.zombies && !!c.npc && c.npc.role !== 'zombie' && this.encounters.encounterOf(c.slot) === undefined;
  }

  /**
   * Where it goes: for the nearest of the players, whatever it hears on the way (OrderGoal.push), until it has one in its
   * sights; then it fights as its role does.
   */
  private waveOrder(c: Combatant, hostiles: Combatant[]): OrderGoal | null {
    const g = this.nearestGoal(c, hostiles, 2);
    return g && c.bot!.target === null ? { ...g, push: true } : g;
  }

  /** Zombies: Player Bots stay with the humans and let the horde come to them; alone, they go hunting. */
  private holdOutGoal(c: Combatant, hostiles: Combatant[]): { pos: Vec3; radius: number } | null {
    const human = this.nearestGoal(c, this.combatants().filter((o) => o.kind === 'human' && o.alive), 5);
    return human ?? this.nearestGoal(c, hostiles, 3);
  }

  private coopGoal(c: Combatant, hostiles: Combatant[]): { pos: Vec3; radius: number } | null {
    let best: Vec3 | null = null;
    let bestD = Infinity;
    for (const h of hostiles) {
      const d = horizontalDistance(h.move.pos, c.move.pos) + Math.abs(h.move.pos.y - c.move.pos.y) * 2;
      if (d < bestD) {
        bestD = d;
        best = h.move.pos;
      }
    }
    // Close right in: line of sight is what starts the fight, not distance.
    if (best) return { pos: best, radius: 2 };
    const human = this.combatants().find((o) => o.kind === 'human' && o.alive);
    return human ? { pos: human.move.pos, radius: 4 } : null;
  }

  /** Classes: Medics follow patients, Mechanics hold their sentry; others keep the mode's goal. */
  private classGoal(c: Combatant, goal: { pos: Vec3; radius: number } | null): { pos: Vec3; radius: number } | null {
    return this.classes ? this.classes.botGoal(c, goal) : goal;
  }

  /** Disc Arena: a bot sidesteps and hops an enemy disc about to hit it, and never walks off the edge. */
  private dodgeDiscs(c: Combatant, input: PlayerInput): void {
    const floorAt = (p: Vec3) => this.physics.raycastHit({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, 6) !== null;
    const discs = this.projectiles.filter((p) => p.spec.disc && !p.stuck).map((p) => ({ pos: p.pos, vel: p.vel, owner: this.firedBy(p) }));
    const threats = discs.filter((d) => d.owner !== c && this.hostile(d.owner, c));
    if (threats.length && dodgeDisc(input, { pos: c.move.pos, yaw: input.yaw, grounded: c.move.grounded }, threats, floorAt)) return;
    keepOnDeck(input, { ...c.move, padFlight: !!c.padFlight }, floorAt);
  }

  /** Where a teammate told this bot to be ("Follow me!" / "Hold here!"), while the order lasts. */
  /** Team leaders (rules.leaders): team ID -> leader slot. */
  private readonly leaderOf = new Map<string, number>();

  /** Whether `c` leads their team (rules.leaders). */
  isLeader(c: Combatant): boolean {
    return !!this.rules.leaders && !!c.faction && this.leaderOf.get(c.faction) === c.slot && this.slots[c.slot] === c;
  }

  /** Each team's leader slot, in team order (-1: nobody on the team). */
  leaders(): number[] {
    return (this.teams ?? []).map((t) => this.leaderOf.get(t.id) ?? -1);
  }

  /**
   * Keep a leader on every team: a person leads ahead of a bot (the first to
   * join, by slot); the leader keeps the job until they leave, or until a
   * person joins a team a bot was leading. A player who takes over the
   * leading bot (same slot) leads straight away.
   */
  private updateLeaders(): void {
    for (const t of this.teams!) {
      const cur = this.leaderOf.get(t.id);
      const c = cur === undefined ? null : this.slots[cur];
      const onTeam = c && c.faction === t.id ? c : null;
      if (onTeam?.kind === 'human') continue;
      const members = this.combatants().filter((m) => m.faction === t.id);
      const next = members.find((m) => m.kind === 'human') ?? onTeam ?? members[0];
      if (!next) {
        this.leaderOf.delete(t.id);
        continue;
      }
      if (next === onTeam) continue;
      this.leaderOf.set(t.id, next.slot);
      this.pendingEvents.push({ e: 'leader', a: 'lead', s: next.slot, team: t.id });
    }
  }

  /** A leader went down: the Leader variant pays the side that did it. */
  private leaderDown(victim: Combatant, killer: Combatant | null): void {
    const team = victim.faction!;
    const scorer = killer && killer !== victim && killer.faction && this.hostile(killer, victim) ? killer.faction : null;
    const n = this.rules.leaders === 'vip' && scorer && !this.mode ? LEADER_BOUNTY : 0;
    if (n && scorer) this.creditTeam(scorer, n);
    this.pendingEvents.push({ e: 'leader', a: 'down', s: victim.slot, team, ...(n ? { n } : {}) });
  }

  private teammateOrder(c: Combatant): OrderGoal | null {
    const o = c.order;
    if (!o || this.tick > o.until) return null;
    // (A person's order: it wins over pickups, noises and chases in the bot's choices; it still fights what it sees.)
    if (o.kind === 'hold') return { pos: o.pos, radius: 3, order: true };
    const leader = this.actor(o.leader);
    if (!leader?.alive) {
      c.order = undefined;
      return null;
    }
    return { pos: leader.move.pos, radius: 4, order: true };
  }

  // ------------------------------------------------------------------ Fireteams (sim/fireteams.ts)

  /** Fireteams: every team's fixed squads (null: the variant is off). */
  fireteams: Fireteams | null = null;
  /** The roster changed since the squads were last brought in line with it. */
  private squadsDirty = true;
  private squadsAt = -Infinity;

  /** Once a tick: the squads kept in line with the roster (when it changed, and every 2 s), and their orders a few times a second. */
  private stepFireteams(): void {
    const size = this.rules.fireteams;
    if (!size || !this.teams || !fireteamMode(this.rules.mode)) {
      if (this.fireteams) {
        // The variant went off: campers, snipers and lone wolves get their roles back.
        this.fireteams = null;
        this.rolesFor = -1;
        this.refreshRoles();
      }
      return;
    }
    if (!this.fireteams || this.fireteams.size !== size) {
      this.fireteams = new Fireteams(size);
      this.squadsDirty = true;
      // Every bot plays in its squad from here on (refreshRoles: no campers, snipers or lone wolves). The roles were
      // handed out as the bots joined, before the first tick made the squads: without handing them out again here,
      // a camper or sniper leading a squad took it to a vantage spot and sat there with it, and a lone wolf led its
      // squad away from the fight (owner, 2026-11-12: squads standing about until their leader was shot).
      this.rolesFor = -1;
      this.refreshRoles();
    }
    const ft = this.fireteams;
    if (this.squadsDirty || this.tick - this.squadsAt >= TICK_RATE * 2) {
      this.squadsDirty = false;
      this.squadsAt = this.tick;
      const roster = this.combatants().map((c) => ({ slot: c.slot, team: c.faction, human: c.kind === 'human', lead: c.bot ? leadAbility(c.bot.profile) : 0, pos: c.move.pos }));
      this.squadNotes(ft.sync(roster, this.tick));
    }
    // Objective first (Part 2): the mode gives a bot-led squad one role for all of it (CTF: attack or defend together).
    // (Follow-ups: every squad by size, people's too, so CTF's smallest of 4+ squads defends: ModeLogic.squadRole.)
    this.mode?.botUnits?.(this.squadUnit, this.squadInfo);
    if (this.phase === 'playing' && this.tick % 6 === 0) this.squadNotes(ft.step(this.tick, this.squadWorld));
    // Squad scores (Part 3): objective plays as they're counted, and King of the Hill's seconds on the hill.
    if (this.phase === 'playing' && this.tick % 6 === 0) this.tallySquads(this.tick % TICK_RATE === 0);
    // A bot leader in a fight: its members not in one are told where its enemy is (once a second, squads staggered).
    if (this.phase === 'playing') {
      for (const s of ft.squads) {
        if (s.human || s.leader === null || (this.tick + s.id * 7) % TICK_RATE !== 0) continue;
        const l = this.slots[s.leader];
        const seen = l?.alive && l.bot && l.bot.target !== null ? l.bot.lastSeen : null;
        if (!seen) continue;
        for (const m of s.members) {
          const b = this.slots[m];
          if (b && b !== l && b.alive && b.bot && b.bot.target === null && horizontalDistance(b.move.pos, l!.move.pos) < SQUAD_ALERT) b.bot.alert(seen.pos, this.tick);
        }
      }
    }
  }

  /** Fireteams: the squad a slot is in now (its id), for the squad scores. */
  private readonly squadIdOf = (slot: number): number | undefined => this.fireteams?.squadOf(slot)?.id;

  /**
   * Squad scores (sim/squadScores.ts): each player's objective plays since last counted (the scoreboard's objective
   * column, however the mode credits it) go to them and their squad; `second`: King of the Hill's second on the hill
   * for every living player of the team alone holding it.
   */
  private tallySquads(second: boolean): void {
    const ft = this.fireteams;
    if (!ft) return;
    for (const c of this.combatants()) ft.scores.objectives(c.slot, c.objective, ft.squadOf(c.slot)?.id);
    const koth = second && this.mode instanceof KothMode ? this.mode : null;
    if (!koth || !koth.holder || koth.holder === 'contested') return;
    for (const c of this.combatants()) if (c.alive && c.faction === koth.holder && onHill(koth.hill, c.move.pos)) ft.scores.hill(c.slot, ft.squadOf(c.slot)?.id);
  }

  /** Fireteams: a bot's unit for the mode's roles (its bot-led squad's id; null: in a person's squad; undefined: none). */
  private readonly squadUnit = (slot: number): number | null | undefined => {
    const s = this.fireteams?.squadOf(slot);
    return s ? (s.human ? null : s.id) : undefined;
  };

  /** Fireteams follow-ups: any slot's squad for the mode's squad roles (its id, a person leads it, they've given it an order). */
  private readonly squadInfo = (slot: number): { id: number; human: boolean; ordered: boolean } | undefined => {
    const s = this.fireteams?.squadOf(slot);
    return s ? { id: s.id, human: s.human, ordered: s.ordered } : undefined;
  };

  /**
   * Fireteams follow-ups: a person's squad plays its mode role by itself (CTF: Defend, the smallest of 4+ squads) until
   * the person gives it an order; meanwhile its bots play the role as a bot-led squad's do (ctfBotGoal's defend: round
   * our flag's base, to our dropped flag, after its carrier).
   */
  private roleDefault(s: { id: number; human: boolean; ordered: boolean }): boolean {
    return s.human && !s.ordered && this.mode?.squadRole?.(s.id) === 'defend';
  }

  /** What the squads' step reads of the match (formations: sight lines at chest height, the walkable ground). */
  private readonly squadWorld = {
    member: (slot: number) => {
      const c = this.slots[slot];
      return c ? { alive: c.alive, pos: c.move.pos, yaw: c.yaw, carrying: !!this.mode?.blocksVehicle(c) } : null;
    },
    target: (slot: number) => {
      const c = this.actor(slot);
      return c?.alive ? c.move.pos : null;
    },
    clear: (a: Vec3, b: Vec3) => {
      const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (d < 1e-3) return 0;
      const hit = this.physics.raycastWorld(a, { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d }, d);
      return hit === null ? d : hit;
    },
    ground: (p: Vec3) => this.nav.closestPoint(p, SPOT_GROUND),
  };

  /** The squads' news as events: a new leader, an order (the match's own, as a squad forms up or an order ends). */
  private squadNotes(notes: readonly SquadNote[]): void {
    for (const n of notes) {
      const sq = n.squad;
      if (n.a === 'lead') this.pendingEvents.push({ e: 'squad', a: 'lead', s: n.slot, sq: sq.id, n: sq.members.length, ...(n.human ? { h: 1 as const } : {}), ...(n.from !== null ? { from: n.from } : {}), team: sq.team });
      else if (sq.leader !== null) this.pendingEvents.push({ e: 'squad', a: 'order', s: sq.leader, sq: sq.id, k: ORDER_KINDS.indexOf(n.order.kind), ...(n.order.auto ? { auto: 1 as const } : {}), team: sq.team });
    }
  }

  /**
   * A leader's order from the wheel (or the B menu's Follow me / Hold here): checked (sim/fireteams.ts checkOrder:
   * only a person leading a squad, alive; Go there their fresh ping or the point they aim at; Attack that the enemy in
   * their sights or their fresh ping's; Defend the objective the mode's nearest), then given to the squad, and the
   * first member alive answers (the callout). A refused order tells the leader why.
   */
  private squadOrder(c: Combatant, kind: OrderKind): void {
    const ft = this.fireteams;
    if (!ft || !c.faction) return;
    const s = ft.ledBy(c.slot);
    const aim = c.alive ? this.aimAt(c) : null;
    const lp = c.lastPing;
    // (A ping's enemy counts while it is still alive and an enemy.)
    const pinged = lp?.target != null ? this.actor(lp.target) : null;
    const ping = lp ? { pos: lp.pos, target: pinged?.alive && this.hostile(c, pinged) ? pinged.slot : null, age: (this.tick - lp.tick) / TICK_RATE } : null;
    const r = checkOrder(kind, {
      leads: !!s?.human,
      alive: c.alive,
      pos: c.move.pos,
      aim: aim?.at ?? null,
      aimEnemy: aim?.target?.alive && this.hostile(c, aim.target) ? aim.target.slot : null,
      ping: ping && (lp!.target === null || ping.target !== null) ? ping : null,
      objective: kind === 'defend' ? this.squadObjective(c.faction, c.move.pos) : null,
    });
    if (!r.ok || !s) {
      this.pendingEvents.push({ e: 'squad', a: 'deny', s: c.slot, n: REFUSALS.indexOf(r.ok ? 'notLeader' : r.why), team: c.faction });
      return;
    }
    ft.order(s, kind, r.pos, r.target, this.tick);
    const k = ORDER_KINDS.indexOf(kind);
    // (Spread out / Stay tight: what the spacing is now, SQUAD_SPACINGS index.)
    const sp = kind === 'spacing' ? { n: SQUAD_SPACINGS.indexOf(s.spacing) } : {};
    this.pendingEvents.push({ e: 'squad', a: 'order', s: c.slot, sq: s.id, k, ...sp, team: s.team });
    // The first member alive answers; an attack tells everyone where the enemy is.
    const target = r.target !== null ? this.actor(r.target) : null;
    let answered = false;
    for (const m of s.members) {
      const b = this.slots[m];
      if (!b || b === c || !b.alive || b.kind !== 'bot') continue;
      if (!answered) {
        answered = true;
        this.pendingEvents.push({ e: 'squad', a: 'ack', s: b.slot, sq: s.id, k, ...sp, team: s.team });
      }
      if (target) b.bot?.alert(target.move.pos, this.tick);
    }
  }

  /**
   * The objective a squad defends: the mode's own for the side, nearest the leader (ModeLogic.defendSpot: the hill in
   * play, the sector's objectives, our flag), else the nearest end of the side's trips to hold (the sites, the
   * hostages), else any trip's end (the site to plant at); null in Team Deathmatch.
   */
  squadObjective(team: string, near: Vec3): Vec3 | null {
    const own = this.mode?.defendSpot?.(team, near);
    if (own !== undefined) return own;
    const trips = this.botTrips().filter((t) => t.team === team && t.kind !== 'carry');
    const pick = (list: typeof trips): Vec3 | null => {
      let best: Vec3 | null = null;
      for (const t of list) if (!best || horizontalDistance(t.to, near) < horizontalDistance(best, near)) best = t.to;
      return best;
    };
    return pick(trips.filter((t) => t.kind === 'defend')) ?? pick(trips);
  }

  /** Fireteams: where a squad member goes (its squad's order; its leader's way), or null (not a member: its own goals). */
  private fireteamGoal(c: Combatant): OrderGoal | null {
    const s = c.kind === 'bot' ? this.fireteams?.squadOf(c.slot) : undefined;
    if (!s || s.leader === null || s.leader === c.slot) return null;
    // (A person's squad on its mode role's default, Defend, until they give an order: its bots play the role.)
    if (this.roleDefault(s)) return null;
    const leader = this.slots[s.leader];
    const t = s.order.kind === 'attack' && s.order.target !== null ? this.actor(s.order.target) : null;
    // (Following the squad's anchor: the leader's position, moved on every few metres, so routes aren't asked afresh
    // every think.)
    return memberGoal(s, c.slot, leader?.alive ? (s.anchor ?? leader.move.pos) : null, t?.alive ? t.move.pos : null, { me: c.move.pos, tick: this.tick });
  }

  /**
   * Fireteams (Part 2): a bot-led squad playing its play (the mode's goal, the leader's team-brain job) bounds by its
   * halves while it is on the move (the leader and every other member, then the rest: `OrderGoal.half`), so one half
   * covers, firing at where the enemy went, while the other moves up. Any other bot: as it was.
   */
  private fireteamPlayGoal(c: Combatant, g: { pos: Vec3; radius: number } | null): { pos: Vec3; radius: number } | null {
    const s = this.fireteams!.squadOf(c.slot);
    if (!s || s.human || !g || this.tick >= s.movingUntil || !(g as OrderGoal).push || (g as OrderGoal).half !== undefined) return g;
    return { ...g, half: squadHalf(s, c.slot) } as OrderGoal;
  }

  /**
   * Fireteams: a squadmate respawns beside its leader when it's safe there (spawns.ts leaderSpotSafe: no enemy within
   * 20 m, no fresh deaths, out of sight of the nearest enemies; the leader on foot on the ground, not hurt lately, and
   * where the mode allows a squad spawn), else (null) at the team's spawn. Undefined: not a squadmate (the usual rule).
   */
  private fireteamSpawn(c: Combatant): { pos: Vec3; yaw: number } | null | undefined {
    const s = c.kind === 'npc' ? undefined : this.fireteams?.squadOf(c.slot);
    if (!s || s.leader === null || s.leader === c.slot) return undefined;
    const l = this.slots[s.leader];
    if (!l?.alive || l.mount || !l.move.grounded || this.tick - (l.hurtAt ?? -Infinity) < TICK_RATE * 4) return null;
    if (this.mode?.spawnBeside?.(c, l) === false) return null;
    const enemies: Vec3[] = [];
    for (const o of this.actors()) if (o.alive && this.hostile(c, o)) enemies.push(o.move.pos);
    if (!leaderSpotSafe(l.move.pos, { tick: this.tick, enemies, deaths: this.recentDeaths, sees: (a, b) => this.sees(a, b) })) return null;
    return this.besideMate(l);
  }

  /**
   * A quick message (QUICK_MESSAGES' number) or the dance emote, one a second by the match's clock. `alive`: Follow me
   * and Hold here also order your team's bots (or a Fireteams leader's squad), and the dance plays; from a player who
   * is down only the line goes out.
   */
  private quickMessage(c: Combatant, say: number, alive: boolean): void {
    if (c.npc || this.tick < (c.sayAt ?? 0)) return;
    c.sayAt = this.tick + TICK_RATE;
    // Follow / hold orders reach your team's bots even with the pop-ups turned off.
    // (Fireteams: they order the leader's own squad.)
    if (alive && (say === SAY_FOLLOW || say === SAY_HOLD)) {
      if (this.fireteams?.ledBy(c.slot)) this.squadOrder(c, say === SAY_FOLLOW ? 'follow' : 'hold');
      else this.orderBots(c, say === SAY_FOLLOW ? 'follow' : 'hold');
    }
    if (this.rules.emotes === false) return;
    if (say === EMOTE_DANCE) {
      if (alive) c.emoteUntil = this.tick + TICK_RATE * 3;
    } else if (say <= QUICK_MESSAGES.length) this.pendingEvents.push({ e: 'say', s: c.slot, m: say, ...(this.teams && c.faction ? { team: c.faction } : {}) });
  }

  /** Take a combatant's queued inputs without applying them (the match's end): acknowledged as seen. */
  private dropInputs(c: Combatant): void {
    if (!c.queue.length) return;
    c.lastSeq = c.queue[c.queue.length - 1]!.seq;
    c.queue.length = 0;
  }

  private applyInputs(c: Combatant): void {
    const n = Math.min(MAX_INPUTS_PER_TICK, c.queue.length);
    for (let i = 0; i < n; i++) {
      const input = c.queue.shift()!;
      c.lastSeq = input.seq;
      // The third-person camera's side, from every input there is (down or seated too): the page steps it from the same ones.
      c.shoulder = stepShoulder(c.shoulder, input.buttons);
      // Frozen solid (by chill, sim/frost.ts, or held in a freeze blast's ice; not in a seat): the look holds, no
      // walking, jumping, sprinting, dodging or using (shooting, throwing and striking wait on `frozen` below).
      if (c.frozenTicks > 0 && !c.mount && c.alive) {
        input.yaw = c.yaw;
        input.pitch = c.pitch;
        input.forward = input.right = 0;
        input.buttons &= ~FROZEN_HELD_BUTTONS;
      }
      // (An input made before the view took this life's facing keeps the life's own: its spawn's, or Play from here's.)
      if (input.lf === undefined || c.facedAt === undefined || input.lf >= c.facedAt) {
        c.yaw = input.yaw;
        c.pitch = input.pitch;
      }
      // The class screen (Classes): works while you're down too.
      const pick = this.classes && !c.npc ? classFromSay(input.say) : null;
      if (pick) {
        this.classes!.choose(c, pick);
        input.say = undefined;
      }
      // Roulette's death screen: a streak pick's card, or a reroll token spent (checked by the director).
      if (this.roulette?.input(c, input.say)) input.say = undefined;
      if (!c.alive) {
        c.cameraReach = undefined;
        // Down (waiting to respawn): a quick message still goes out, as a line of text chat does (the menu and the
        // quick-chat wheel are offered while you watch); no order to the bots, no dance, no ping.
        if (input.say && input.say <= QUICK_MESSAGES.length) this.quickMessage(c, input.say, false);
        continue;
      }
      // What way they want to go (physics barrels they walk into are pushed along: pushBarrels).
      if (this.scenario.barrels.size) c.wish = wishOf(input);
      // Firing, throwing or striking drops spawn protection at once.
      if (c.shieldUntil && input.buttons & (BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE)) c.shieldUntil = 0;
      // The player pulling against the recoil (the client reports how much of its mouse movement countered it).
      if (input.rc) counterRecoil(c.gun, input.rc[0], input.rc[1]);
      // Fireteams: an order from the wheel (checked here: only a squad's leader, alive, with what it needs).
      const ordered = orderFromSay(input.say);
      if (ordered) {
        if (!c.npc && this.tick >= (c.orderAt ?? 0)) {
          c.orderAt = this.tick + Math.round(TICK_RATE * 0.3);
          this.squadOrder(c, ordered);
        }
        input.say = undefined;
      }
      const pingKind = pingKindOf(input.say);
      if (pingKind !== undefined && !c.npc && this.tick >= (c.pingAt ?? 0)) {
        c.pingAt = this.tick + Math.round(TICK_RATE * 0.75);
        this.ping(c, pingKind);
      } else if (pingKind !== undefined) {
        // (A ping too soon after the last: dropped, not read as a quick message.)
      } else if (input.say) this.quickMessage(c, input.say, true);
      // Moving or shooting ends a dance.
      if (c.emoteUntil && (input.forward || input.right || input.buttons & BUTTON_FIRE)) c.emoteUntil = undefined;
      // Stuck (or just wants out): die here and respawn like any other death. Not under fire: that kill is an enemy's.
      if (input.buttons & BUTTON_RESPAWN && !c.npc && !this.respawnKeyIn(c)) {
        this.kill(c, null, 'core.respawn');
        continue;
      }

      if (input.weapon && input.weapon !== c.current && c.weapons.has(input.weapon)) this.switchTo(c, input.weapon);
      // Dual wielding: the fire-mode key puts the second gun away and brings it back (a pair has no fire modes: mode 1
      // is one gun). Then, with the pair in hand: no aiming (not its walk either), and the second trigger ends a
      // sprint as the first does. Before the move, so prediction replays it with the rest of the input.
      const mine = c.weapons.get(c.current);
      if (mine?.off && input.fireMode !== undefined) this.setPairAway(c, mine, input.fireMode === 1);
      const pair = mine?.off && (!c.mount || this.gunSeatOf(c) === null) ? pairOf(mine) : null;
      if (pair) {
        input.buttons &= ~BUTTON_ZOOM;
        if (input.buttons & BUTTON_ALT) input.buttons &= ~BUTTON_SPRINT;
      }
      // A shield raised (docs/GUNPLAY_SPEC.md, "Shields that block"): the second trigger held with a shield in hand, or
      // beside a one-handed blade with no second trigger of its own: no sprint, a little slower (the move below).
      c.shieldUp = !c.mount && (input.buttons & BUTTON_ALT) !== 0 && !!raisableShield(mine?.def, carriedDefs(c));
      if (c.shieldUp) input.buttons &= ~BUTTON_SPRINT;
      // Floating (a Gravity Inverter): no jump, no sprint (client prediction masks the same).
      if (c.float) input.buttons &= ~(BUTTON_JUMP | BUTTON_SPRINT);

      const zipBefore = c.move.zip;
      let sprintEnded = false;
      const seat = c.mount ? this.seatOf(c) : null;
      if (seat) {
        // In a turret or vehicle: no walking. Drivers steer; gunners' aim stays within the gun's arc.
        const m = this.mounts[c.mount!.index]!;
        // Standing places (a flatbed, a roof gun: not a real seat, not the wheel, where crouch is "down"): crouch
        // ducks you down where you stand (owner, 2026-11-11), a smaller target with a lower eye, as on foot.
        c.rideCrouch = seat.role !== 'driver' && !seat.seated && !m.def.airplane && !!(input.buttons & BUTTON_CROUCH);
        // The plane: jump (or E, below) jumps out.
        if (m.def.airplane && input.buttons & BUTTON_JUMP && !(input.buttons & BUTTON_USE)) {
          if (this.mayJumpOut(c, m)) {
            this.leaveMount(c, true);
            continue;
          }
        }
        if (seat.role === 'driver') {
          const up = !!(input.buttons & BUTTON_JUMP);
          const down = !!(input.buttons & BUTTON_CROUCH);
          // Look-to-steer (the Warthog way): the wheel turns toward where the driver looks, on top of A/D; backing up
          // it steers the other way round, so the nose still swings toward the look.
          const right = input.buttons & BUTTON_STEER_LOOK && m.def.vehicle && !m.def.vehicle.fly ? lookSteer(input.right, c.yaw, m.yaw, m.speed) : input.right;
          m.drive = m.def.vehicle?.fly ? { forward: input.forward, right, lift: (up ? 1 : 0) - (down ? 1 : 0) } : { forward: input.forward, right, brake: up };
          // A rigid vehicle steps once per driver input, as the driver's prediction does (driveRigid).
          if (m.rigid) (m.driveQueue ??= []).push(m.drive);
        }
        if (seat.arc !== undefined) {
          const centre = m.yaw + (seat.facing ?? 0);
          const d = Math.atan2(Math.sin(c.yaw - centre), Math.cos(c.yaw - centre));
          c.yaw = centre + Math.max(-seat.arc, Math.min(seat.arc, d));
        }
        c.pitch = Math.max(-0.5, Math.min(0.75, c.pitch));
        // A vehicle that turns its own gun (MountDef.turret) is aimed by that seat alone (the roof gun doesn't turn it),
        // or by the driver while they work that seat's gun (driverFires), turned as far as its arc lets it.
        const gunSeat = this.gunSeatOf(c);
        if (gunSeat !== null && (m.def.turret === undefined || m.def.turret.seat === gunSeat)) {
          const want = gunSeat === c.mount!.seat ? c.yaw : this.arcYaw(m, gunSeat, c.yaw, true);
          const traverse = m.def.turret?.traverse;
          if (traverse) {
            // A real turret: it turns toward the aim at its own rate, the short way round.
            const d = Math.atan2(Math.sin(want - m.aimYaw), Math.cos(want - m.aimYaw));
            const step = traverse * TICK_DT;
            m.aimYaw += Math.max(-step, Math.min(step, d));
          } else m.aimYaw = want;
          m.aimPitch = c.pitch;
        }
      } else {
        // Standing on a moving platform, or in the air inside a moving car: go where it goes.
        const ridden = zipBefore === undefined ? this.scenario.carry(c.move.pos, inTheAir(c.move)) : null;
        if (ridden) c.move = { ...c.move, pos: ridden };
        // In the way of a train: run over.
        else if (this.scenario.strike(c.move.pos, PLAYER.radius * c.size, PLAYER.height * c.size) > 0) {
          this.damage(c, 500, null, 'core.roadkill');
          if (!c.alive) continue;
        }
        const was = c.move.pos;
        const before = c.move;
        // Big matches: bots on foot move coarsely over terrain, and far from every player every other tick (relaxedMove).
        const detail = ridden ? 'full' : this.relaxedMove(c, input);
        // Held in ice: where the block holds them, still (no fall, no slide; client prediction does the same).
        if (c.ice !== undefined) c.moveSpeed = 0;
        else if (detail === 'far' && !c.moveOwed && (this.tick + c.slot) % 2 === 0) c.moveOwed = true;
        else {
          const dt = c.moveOwed ? TICK_DT * 2 : TICK_DT;
          c.moveOwed = false;
          // One movement environment object, refilled per actor (no objects made per move; one shape for stepMovement to read).
          const env = this.moveEnv;
          env.liquids = this.liquids;
          env.jet = c.jetFuel !== null && c.jetFuel >= JET.burn;
          env.ladders = this.ladders;
          env.scale = c.size;
          // Overdrive's speed, Moon Boots' gravity and jump (sim/powerups.ts; client prediction passes the same).
          // (Plain numbers, no object a move: this runs for every actor every tick, the clump's hottest loop.)
          const moon = c.power.moon > 0;
          env.jump = moon ? c.stats.jump * MOON_JUMP : c.stats.jump;
          env.stamina = c.stats.stamina;
          env.gravity = moon ? this.phys.gravity * MOON_GRAVITY : this.phys.gravity;
          env.gravityZones = this.gravityZones.length ? this.gravityZones : undefined;
          env.airJumps = c.cls ? (this.classes?.airJumps(c) ?? 0) : undefined;
          env.jetpack = c.jetFuel !== null ? true : undefined;
          env.glider = c.glider ? true : undefined;
          env.autoChute = c.kind !== 'human' ? true : undefined;
          env.ground = detail !== 'full' && this.groundAt ? this.groundAt : undefined;
          env.ziplines = this.ziplines.length ? this.ziplines : undefined;
          env.team = this.ziplines.length ? c.faction : undefined;
          // The held weapon's running speed (spec §27; client prediction passes the same).
          env.weaponMove = handlingOf(c).move * (c.shieldUp ? SHIELD_RAISE_MOVE : 1);
          // Floaters stay upright, gliders can't crouch (sim/constants.ts stanceFor; client prediction passes the same).
          env.locomotion = locomotionOf(c.look);
          env.float = c.float;
          // Bots ride a zipline to its end: a stray E (a door, a vehicle) or a stuck-hop must not drop them off it.
          if (c.bot && c.move.zip !== undefined) input.buttons &= ~(BUTTON_USE | BUTTON_JUMP);
          const sprinted = !!c.move.sprint;
          const stepped = stepMovement(this.physics, c.collider, c.move, input, (c.speedTicks > 0 ? SPEED_BOOST : 1) * (c.power.overdrive > 0 ? OVERDRIVE_SPEED : 1) * c.speedMul * statusSpeed(c), dt, this.tractionAt(c.move.pos), env);
          c.move = applyPads(this.pads, stepped);
          sprintEnded = sprinted && !stepped.sprint;
          // Into a portal: out of its partner, turned by the difference in their facings (as client prediction does).
          const through = this.scenario.portals.length && c.move.zip === undefined ? applyPortals(this.scenario.portals, before, c.move, this.scenario.portalOn, c.size, bodyHeightOf(c.move, c.size)) : null;
          if (through) {
            c.move = through.state;
            c.yaw += through.turn;
            c.bot?.turned(through.turn);
          }
          this.trackFall(c, before, c.move !== stepped);
          c.moveSpeed = hypot(c.move.pos.x - was.x, c.move.pos.z - was.z) / dt;
          if (c.jetFuel !== null) c.jetFuel = stepJetFuel(c.jetFuel, !!c.move.jet);
        }
      }
      if (c.float) {
        // The float counts on; its rise is no fall (the drop is measured from where it ends: Match.trackFall).
        c.fallPeak = undefined;
        if (++c.float.t >= c.float.total) c.float = undefined;
      }
      if (c.fireCooldown > 0) c.fireCooldown--;
      if (c.fireCooldown2 > 0) c.fireCooldown2--;
      // Rapid Fire: the cooldowns run faster (less so with Double Damage on: sim/powerups.ts rapidFireRate).
      const rapidFire = rapidSteps(c.power.rapid, rapidFireRate(c.damageTicks > 0));
      if (rapidFire) {
        c.fireCooldown = Math.max(0, c.fireCooldown - rapidFire);
        c.fireCooldown2 = Math.max(0, c.fireCooldown2 - rapidFire);
      }
      const rapidReload = rapidSteps(c.power.rapid, RAPID_RELOAD);
      if (c.throwCooldown > 0) c.throwCooldown--;
      if (c.meleeCooldown > 0) c.meleeCooldown--;
      if (c.raiseTicks > 0) c.raiseTicks--;
      // Out of a sprint: the weapon comes up before it fires (spec §27, sprint-exit time), on the raise timer, so
      // everything that waits for a raise waits for this too, and client prediction replays it (prediction.ts).
      if (sprintEnded) c.raiseTicks = Math.max(c.raiseTicks, handlingOf(c).sprintExit);
      // A combat roll holds the gun down for its time; it comes up after it as out of a sprint (sim/moves.ts rollRaise).
      if (c.move.roll && !c.mount) c.raiseTicks = Math.max(c.raiseTicks, rollRaise(c.move, handlingOf(c).sprintExit));
      if (c.speedTicks > 0) c.speedTicks--;
      if (c.damageTicks > 0) c.damageTicks--;
      if (c.power.regen > 0 && c.alive && c.health < c.maxHealth) c.health = Math.min(c.maxHealth, c.health + REGEN_PER_TICK);
      tickPowers(c.power);
      this.advanceReload(c);
      if (rapidReload && c.reloadTicks > 0) this.advanceReload(c);
      if (c.power.overdrive > 0 && c.alive && !c.mount) this.overdriveBump(c);

      // E that grabbed or let go of a zipline this tick was used up by it.
      if (input.buttons & BUTTON_USE && (c.move.zip !== undefined) !== (zipBefore !== undefined)) input.buttons &= ~BUTTON_USE;
      if (input.buttons & BUTTON_USE) {
        c.useTick = this.tick;
        // Get out, get in, or use whatever you are looking at (a press during a hold to use is part of it).
        if (c.hold) {
          // Holding already.
        } else if (c.mount) {
          const ride = this.mounts[c.mount.index];
          if (!ride?.route || this.mayJumpOut(c, ride)) this.leaveMount(c, true);
        } else if (!this.takeShield(c) && !this.resupplyAtBox(c) && !this.resupplyAtMount(c) && !this.enterMount(c)) this.scenario.use(c.slot, { x: c.move.pos.x, y: c.move.pos.y + PLAYER.eyeHeight, z: c.move.pos.z }, c.yaw, c.pitch, c.kind !== 'human' || !!c.bot);
        if (this.phase !== 'playing') break;
      }
      // A hold to use (sim/holdUse.ts): goes on, completes, or is cancelled (firing below cancels a resupply).
      if (c.hold) this.stepHoldUse(c, input);
      // A mode tool (the Fort Wars Builder) takes the trigger for itself.
      if (!c.mount && this.mode?.useInput?.(c, input)) input.buttons &= ~(BUTTON_FIRE | BUTTON_ALT | BUTTON_ZOOM | BUTTON_RELOAD);
      // Seated: the seat's gun if it has one; drivers without one can't shoot; passengers use their own.
      const seatNow = c.mount ? this.seatOf(c) : null;
      const gunSeat = this.gunSeatOf(c);
      const gun = gunSeat !== null ? this.mounts[c.mount!.index]!.guns[gunSeat]! : null;
      if (c.kind === 'human') this.fitWeapons(c);
      // Nobody shoots from the plane's benches (everyone shares the hold before the drop).
      const held = gun ?? heldWeapon(c);
      // On a zipline one hand holds the trolley: sidearms and blades only.
      const unarmed = (seatNow?.role === 'driver' && !gun) || (!!c.mount && !!this.mounts[c.mount.index]!.def.airplane) || (c.move.zip !== undefined && !gun && !oneHanded(held.def));
      const def = held.def;
      // The pair in hand (never from a seat's gun).
      const paired = gun ? null : pair;
      // The fire mode the player wants for the gun in hand (spec §36): part of the input, so prediction replays it.
      if (!gun && input.fireMode !== undefined && def.fireModes) held.mode = clampFireMode(def, input.fireMode);
      const firing = firingOf(def, gun ? 0 : held.mode);
      c.thirdPerson = c.kind === 'human' && !c.mount && (input.buttons & BUTTON_THIRD_PERSON) !== 0;
      c.cameraRoom = c.thirdPerson && (input.buttons & BUTTON_CAMERA_ROOM) !== 0;
      c.cameraReach = c.cameraRoom ? stepReach(input.lf === c.cameraLife ? c.cameraReach : undefined, thirdPersonCamera(this.worldRay, this.eyeOf(c), c.yaw, c.pitch, c.shoulder, this.worldRoom).share) : undefined;
      c.cameraLife = input.lf;
      const fireDown = (input.buttons & BUTTON_FIRE) !== 0;
      const pressed = input.buttons & ~c.prevButtons;
      c.prevButtons = input.buttons;
      if (!fireDown) c.semiLatch = false;
      if (!(input.buttons & BUTTON_ALT)) c.semiLatch2 = false;
      // Reloads give way to emergency actions (spec §16): breaking into a sprint, using something.
      if ((c.reload || c.reload2) && ((pressed & BUTTON_SPRINT && input.forward > 0) || pressed & BUTTON_USE)) this.cancelReload(c);
      if (!gun && def.deploy && input.buttons & BUTTON_RELOAD) {
        // A shield that plants (a press, not a hold): set down as cover (docs/GUNPLAY_SPEC.md, "A planted shield").
        if (pressed & BUTTON_RELOAD) this.plantShield(c, held);
      } else if (input.buttons & BUTTON_RELOAD) {
        // A pair: both guns, one after the other (advanceReload: the emptier first).
        this.startReload(c);
        if (paired) this.startReloadOff(c);
      }
      const frozen = c.frozenTicks > 0;
      const gp = this.gunplayFor(c, def);
      stepAds(c.gun, gp.accuracy, !!(input.buttons & BUTTON_ZOOM) && !gun && !paired && !(c.move.roll && !c.mount));
      // Firing interrupts a reload whenever a round is ready: a loaded shell, a tactical reload's chambered round.
      // A melee weapon loading its barrel always swings (the loads already in stay); its barrel fires once one is in.
      if (c.reload && !gun && c.fireCooldown === 0 && c.raiseTicks === 0) {
        const swing = def.kind === 'melee' && ((fireDown && !c.semiLatch) || (pressed & BUTTON_MELEE) !== 0);
        const shoot = (fireDown && !c.semiLatch && roundsReady(held) > 0) || (input.buttons & BUTTON_ALT && !fireDown && def.alt?.reload && held.alt >= def.alt.cost);
        if (swing || shoot) this.cancelReload(c, paired ? 1 : 0);
      }
      // Bottomless Mag: the gun in hand stays full, so nothing to reload (and a reload under way stops).
      const bottomless = c.power.bottomless > 0 && !gun;
      if (bottomless) {
        fillMagazine(held);
        if (c.reload || c.reload2) this.cancelReload(c);
      } else if (!gun && feedMagazine(held, this.combat) && !this.combat.reloads && (c.reload || c.reload2)) this.cancelReload(c);
      // (A mounted gun on what an EMP has stopped is dead: no shot, no spin-up, no rest of a burst.)
      const dead = !!gun && this.stopped(this.mounts[c.mount!.index]!);
      const ready = !dead && c.fireCooldown === 0 && (gun ? this.turretOnAim(c) : c.raiseTicks === 0) && c.reloadTicks === 0 && !frozen && !unarmed;
      // Spin-up and charge: the trigger has to be held this long first.
      if (def.windupTicks) {
        const able = fireDown && !dead && c.raiseTicks === 0 && c.reloadTicks === 0 && !frozen && !held.overheated && (def.magazine === 0 || roundsReady(held) > 0);
        const was = c.windup;
        c.windup = able ? Math.min(def.windupTicks, c.windup + 1) : Math.max(0, c.windup - 2);
        // A blast of force starting to wind up: its wail, which bots in front of it hear (wailsFor).
        const cone = was === 0 && c.windup > 0 && !def.alt ? getWeapon(def.id).cone : undefined;
        if (cone) this.wails.push({ by: c.slot, pos: { ...c.move.pos }, yaw: c.yaw, tick: this.tick, reach: cone.range, half: ((cone.angle / 2) * Math.PI) / 180 });
      }
      // No dropped clicks: a person's press of a semi or burst trigger while the gun cycles is kept (133 ms) and fires
      // the moment the gun is ready, held or not (gunplay.ts triggerBuffer; the prediction runs the same step).
      c.fireBuffer = triggerBuffer(c.fireBuffer, (pressed & BUTTON_FIRE) !== 0, c.kind === 'human' && !gun && !paired && firing.mode !== 'auto' && !def.windupTicks && !def.charge && c.raiseTicks === 0, c.fireCooldown > 0 || c.burstLeft > 0);
      let fired = false;
      if (def.charge && !gun) {
        // Charge on release (the Hyper Lumen): held, it charges (c.windup counts the ticks); let go, it fires, its
        // damage scaled by the charge (chargeScale). Anything that stops the gun (a reload, a swap, a freeze) drops it.
        if (fireDown && ready && !c.semiLatch && !held.overheated && (def.magazine === 0 || roundsReady(held) > 0)) c.windup = Math.min(def.charge.maxTicks, c.windup + 1);
        else if (!fireDown && c.windup > 0 && ready && (def.magazine === 0 || roundsReady(held) > 0) && spendRound(held)) {
          const t = chargedTrigger(def, firing, c.windup);
          c.windup = 0;
          c.fireCooldown = firing.interval;
          this.fire(c, t, input.viewTick ?? 0);
          fired = true;
        } else c.windup = 0;
      } else if (c.burstLeft > 0) {
        // The rest of a burst follows on its own timer.
        if (--c.burstTimer <= 0) {
          if (!frozen && !dead && c.reloadTicks === 0 && spendRound(held)) {
            this.fire(c, primaryTrigger(def, firing), input.viewTick ?? 0);
            fired = true;
            c.burstLeft--;
            c.burstTimer = c.burstEvery ?? def.burst?.intervalTicks ?? 1;
          } else c.burstLeft = 0;
        }
      } else if ((fireDown || c.fireBuffer > 0) && ready && !c.semiLatch && (!def.windupTicks || c.windup >= def.windupTicks)) {
        c.fireBuffer = 0;
        if (def.magazine > 0 && roundsReady(held) === 0) {
          if (inHand(held.def)) c.semiLatch = true;
          else this.startReload(c);
        } else if (inHand(held.def) ? held.mag > 0 : spendRound(held)) {
          c.fireCooldown = firing.interval;
          c.semiLatch = firing.mode !== 'auto';
          this.fire(c, paired ? pairTrigger(def, firing, paired, false) : primaryTrigger(def, firing), input.viewTick ?? 0);
          fired = true;
          if (firing.burst) {
            c.burstLeft = firing.burst.count - 1;
            c.burstTimer = c.burstEvery = firing.burst.intervalTicks;
          }
          if (def.windupResets) c.windup = 0;
        }
      } else if (input.buttons & BUTTON_ALT && ready && held.def.alt) {
        const alt = held.def.alt;
        if (alt.ammo === 'heat') {
          // A heat weapon's second trigger (the Freeze Ray's freeze blast): a share of the heat bar, its own cooldown.
          if (!held.overheated && this.tick >= (held.altReadyAt ?? 0)) {
            altHeat(held, alt);
            held.altReadyAt = this.tick + (alt.cooldownTicks ?? 0);
            c.fireCooldown = alt.fireIntervalTicks;
            this.fire(c, altTrigger(held.def, alt), input.viewTick ?? 0);
          }
        } else if (this.tick < (held.altReadyAt ?? 0)) {
          // Its own cooldown is still running.
        } else if (alt.ammo === 'own' ? held.alt >= alt.cost : held.mag >= alt.cost) {
          if (alt.ammo === 'own') held.alt -= alt.cost;
          else held.mag -= alt.cost;
          if (alt.cooldownTicks) held.altReadyAt = this.tick + alt.cooldownTicks;
          c.fireCooldown = alt.fireIntervalTicks;
          this.fire(c, altTrigger(held.def, alt), input.viewTick ?? 0);
        } else if (alt.ammo === 'shared' || alt.reload) this.startReload(c);
      }
      // Dual wielding: the second gun on the second trigger, by the first's rules with its own latch, cooldown,
      // magazine and reload. Both guns kick the one aim and feed the one spray (GunState), so volume costs accuracy.
      if (paired && held.off) {
        const off = held.off;
        const altDown = (input.buttons & BUTTON_ALT) !== 0;
        const rounds = off.unchambered ? 0 : off.mag;
        const up = c.fireCooldown2 === 0 && c.raiseTicks === 0 && altDown && !c.semiLatch2;
        // Firing interrupts its reload whenever a round is ready, as for the first gun.
        if (c.reload2 && up && rounds > 0) this.cancelReload(c, 2);
        // (One hand holds a zipline's trolley: the first gun only.)
        if (up && c.reloadTicks2 === 0 && !frozen && !unarmed && c.move.zip === undefined) {
          if (rounds === 0) this.startReloadOff(c);
          else {
            off.mag--;
            c.fireCooldown2 = firing.interval;
            c.semiLatch2 = firing.mode !== 'auto';
            this.fire(c, pairTrigger(def, firing, paired, true), input.viewTick ?? 0);
            fired = true;
          }
        }
      }
      // Quick melee: the held melee weapon swings; with a gun in hand, a punch or a kick (no lockout of the gun).
      if (pressed & BUTTON_MELEE && !c.mount && !frozen && !fired) {
        if (def.kind === 'melee' && !getWeapon(def.id).heal) {
          if (ready && (inHand(held.def) ? held.mag > 0 : spendRound(held))) {
            c.fireCooldown = def.fireIntervalTicks;
            this.fire(c, primaryTrigger(def), input.viewTick ?? 0);
            fired = true;
          }
        } else {
          // Melee is an emergency action: the press breaks a reload where it is (spec §16), struck or not (prediction
          // mirrors it); the ammunition keeps the stage the reload reached.
          if (c.reload || c.reload2) this.cancelReload(c);
          // (Not in Disc Arena, where nobody takes damage: discs only knock people off.)
          if (c.meleeCooldown === 0 && !def.projectile?.disc) this.strike(c, unarmedStrike(input.forward, this.tick - c.punchedAt), input.viewTick ?? 0);
        }
      }
      // Auto-reload (the player's option): an empty magazine starts reloading by itself once the gun is ready.
      if (input.buttons & BUTTON_AUTO_RELOAD && !gun && !unarmed && !frozen && !fired && autoReloadDue(def, held, c, ((input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0) || (input.buttons & BUTTON_MELEE) !== 0)) this.startReload(c);
      // (The second gun's own: an empty magazine reloads by itself while the first goes on firing.)
      if (paired && input.buttons & BUTTON_AUTO_RELOAD && !unarmed && !frozen && !fired && autoReloadDue(def, offBox(held), { reloadTicks: c.reloadTicks2, fireCooldown: c.fireCooldown2, raiseTicks: c.raiseTicks, burstLeft: 0 }, ((input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0) || (input.buttons & BUTTON_MELEE) !== 0)) this.startReloadOff(c);
      if (fired && gun) gun.firedTick = this.tick;
      if (bottomless) fillMagazine(held);
      else if (!gun) feedMagazine(held, this.combat);
      // Charges that come back by themselves (WeaponDefinition.recharge: the Repulsion Cannon), held or not.
      for (const w of c.weapons.values()) {
        const r = w.def.recharge;
        if (!r) continue;
        if (w.mag >= w.def.magazine) w.recharging = 0;
        else if ((w.recharging = (w.recharging ?? 0) + 1) >= Math.round(r.every * TICK_RATE)) {
          w.mag++;
          w.recharging = 0;
        }
      }
      // Heat weapons cool when not firing (mounted guns cool in stepMounts); bloom settles.
      for (const w of c.weapons.values()) {
        if (!w.def.heat || (fired && w === held)) continue;
        w.heat = Math.max(0, (w.heat ?? 0) - w.def.heat.coolPerTick);
        if (w.heat === 0) w.overheated = false;
      }
      if (!fired && c.bloom > 0) c.bloom = Math.max(0, c.bloom - (def.recoil?.recover ?? 0.002));
      // Aim settles back after the recoil along the weapon's curve; the spray recovers.
      if (!fired) recoilIdle(c.gun, firing.kick, gp.accuracy, sprayHold(firing));
      // Classes: G is the class's ability (sentry, overcharge, cloak) when it has one.
      if (input.buttons & BUTTON_THROW && !frozen && !gun && c.cls && this.classes?.useAbility(c, input.viewTick)) {
        // Used.
      } else if (input.buttons & BUTTON_THROW && c.throwCooldown === 0 && c.throwable && c.throwable.count > 0 && !frozen && !unarmed && !gun) {
        const def = THROWABLE_DEFS[c.throwable.kind];
        c.throwCooldown = def.throwIntervalTicks;
        const full = this.setLimit(c, def.projectile);
        if (full) {
          // No room for one more: it stays in the hand, and they're told why.
          if (c.kind === 'human') this.pendingEvents.push({ e: 'msg', text: full, secs: 3, s: c.slot });
        } else {
          if (--c.throwable.count === 0) c.throwable = null;
          this.toss(c, def.projectile, throwableWeaponId(def.kind));
          this.pendingEvents.push({ e: 'throw', s: c.slot });
        }
      }

      if (c.mount) {
        // Seated players ride along; nothing else to do this input.
      } else if (this.bare(c)) {
        // The turned pick nothing up.
      } else if (!c.npc) this.collectPickups(c);
      // NPCs never run dry: their reserve refills.
      else if (held.reserve < held.def.magazine) held.reserve = held.def.reserveMax;
      if (c.move.pos.y < this.killY) this.fallKill(c);
      if (!c.alive) break;
    }
  }

  // ---------------------------------------------------------------- weapons

  private switchTo(c: Combatant, code: number): void {
    const w = c.weapons.get(code);
    if (!w) return;
    c.current = code;
    // A pair comes up a little slower (its `raise`).
    const pair = pairOf(w);
    c.raiseTicks = pair ? akimboRaise(w.def, pair) : w.def.raiseTicks;
    // Swapping always beats a reload: whatever stage it reached stays done (spec §16, §19).
    this.cancelReload(c);
    c.windup = 0;
    c.burstLeft = 0;
    c.bloom = 0;
    // The new gun starts a fresh spray; the aim offset still settles on its own.
    c.gun.shots = 0;
    c.gun.spray = 0;
    c.gun.ads = 0;
  }

  /** Start a reload of the held weapon: a staged magazine change or round by round (gunplay.ts). */
  private startReload(c: Combatant): void {
    if (c.reloadTicks > 0) return;
    const w = heldWeapon(c);
    // Reloads off (combat rules): the magazine feeds from the reserve; nothing to reload (a melee barrel still loads).
    if (!this.combat.reloads && w.def.magazine > 0) return;
    // (One of a pair: its reload takes the pair's `reload` times as long.)
    const run = beginReload(pairOf(w) ? akimboLoader(w.def) : w.def, w);
    if (!run) return;
    c.reload = run;
    c.reloadTicks = run.total;
    c.burstLeft = 0;
  }

  /** Dual wielding: start a reload of the second gun (it waits its turn while the first gun's is under way: advanceReload). */
  private startReloadOff(c: Combatant): void {
    const w = heldWeapon(c);
    if (c.reloadTicks2 > 0 || !pairOf(w) || !this.combat.reloads) return;
    const run = beginReload(akimboLoader(w.def), offBox(w));
    if (!run) return;
    c.reload2 = run;
    c.reloadTicks2 = run.total;
  }

  /** Stop a reload where it is: the ammunition keeps the stage it reached. `which`: 1 the gun's, 2 the second gun's of a pair, 0 both. */
  private cancelReload(c: Combatant, which: 0 | 1 | 2 = 0): void {
    if (which !== 2) {
      c.reload = null;
      c.reloadTicks = 0;
    }
    if (which !== 1) {
      c.reload2 = null;
      c.reloadTicks2 = 0;
    }
  }

  /** One applied input of reloading (something else zeroing `reloadTicks` cancels it). */
  private advanceReload(c: Combatant): void {
    if (c.reload2) return this.advancePairReload(c);
    if (!c.reload || c.reloadTicks === 0) {
      c.reload = null;
      c.reloadTicks = 0;
      return;
    }
    const w = heldWeapon(c);
    const pair = pairOf(w);
    // (A pair's reload that waited for the other gun's starts from the ammunition as it is now.)
    if (pair && c.reload.t === 0) c.reload = beginReload(akimboLoader(w.def), w);
    if (c.reload) c.reload = stepReload(pair ? akimboLoader(w.def) : w.def, w, c.reload);
    c.reloadTicks = c.reload ? Math.max(1, c.reload.total - c.reload.t) : 0;
  }

  /**
   * Dual wielding, the second gun's reload in play: one hand reloads at a time, so of the two guns' reloads the one
   * under way goes on and the other waits at its start (the emptier gun first when both wait); the gun that waits or
   * isn't reloading still fires (which cancels its wait). Nothing else is kept: the two runs say it all, so the
   * snapshot's `rd` and `rd2` are enough for prediction.
   */
  private advancePairReload(c: Combatant): void {
    const w = heldWeapon(c);
    if (c.reloadTicks2 === 0 || !pairOf(w)) {
      c.reload2 = null;
      c.reloadTicks2 = 0;
      return this.advanceReload(c);
    }
    if (c.reload && c.reloadTicks === 0) c.reload = null;
    const def = akimboLoader(w.def);
    if (pairReloadTurn(c.reload, c.reload2!, w.mag, w.off!.mag) === 1) {
      if (c.reload!.t === 0) c.reload = beginReload(def, w);
      if (c.reload) c.reload = stepReload(def, w, c.reload);
      c.reloadTicks = c.reload ? Math.max(1, c.reload.total - c.reload.t) : 0;
      return;
    }
    const b = offBox(w);
    let run: ReloadRun | null = c.reload2!;
    if (run.t === 0) run = beginReload(def, b);
    if (run) run = stepReload(def, b, run);
    storeOff(w, b);
    c.reload2 = run;
    c.reloadTicks2 = run ? Math.max(1, run.total - run.t) : 0;
  }

  /** Dual wielding: put the second gun away, or bring it back (the fire-mode key; a toggle beats a reload, like a swap). */
  private setPairAway(c: Combatant, w: WeaponState, away: boolean): void {
    if (!w.off || !!w.off.away === away) return;
    if (away) w.off.away = true;
    else delete w.off.away;
    this.cancelReload(c);
    c.semiLatch2 = false;
    if (!away) this.pairOut(c, w);
  }

  /** The second gun comes out beside the one in hand: it takes the pair's raise before its first round; the first gun is never held up. No sights. */
  private pairOut(c: Combatant, w: WeaponState): void {
    const pair = akimboOf(w.def);
    if (!pair) return;
    c.fireCooldown2 = Math.max(c.fireCooldown2, akimboRaise(w.def, pair));
    c.gun.ads = 0;
  }

  /** Whether `c` may make a pair of `def`: a person, in a match with dual wielding in play and allowed by its rule, an eligible weapon. Bots never pair. */
  private canPair(c: Combatant, def: WeaponDefinition): boolean {
    return this.pairs && c.kind === 'human' && akimboAllowed(this.rules) && akimboOf(def) !== null;
  }

  /** A second gun of a weapon `c` holds one of: now a pair, its magazine holding `mag`. */
  private makePair(c: Combatant, w: WeaponState, mag: number): void {
    w.off = { mag: Math.max(0, Math.min(w.def.magazine, mag)) };
    if (c.weapons.get(c.current) === w) this.pairOut(c, w);
  }

  /** Where a shooter's rounds go: the view plus the mechanical recoil offset. */
  /**
   * Where a shot goes: the view plus the gun's recoil offset. In third person the view is first turned, from
   * the eye, onto what the crosshair is on (sim/thirdPerson.ts), worked out here from the host's own world and
   * `targets` (as the shooter saw them): the client only says the view is third person.
   */
  private aimOf(c: Combatant, targets?: ShotTargets): Vec3 {
    let yaw = c.yaw;
    let pitch = c.pitch;
    if (c.thirdPerson && !c.mount) {
      const eye = this.eyeOf(c);
      const bodies: RayQuery | undefined = targets
        ? (o, d, max) => {
            let best: number | null = null;
            for (const t of targets) {
              const h = rayTarget(o, d, t, max);
              if (h !== null && h < max && (best === null || h < best)) best = h;
            }
            return best;
          }
        : undefined;
      ({ yaw, pitch } = thirdPersonAim(this.worldRay, eye, yaw, pitch, bodies, c.shoulder, c.cameraRoom ? this.worldRoom : undefined, c.cameraReach));
    }
    return viewDirection(yaw + c.gun.ry, Math.max(-1.55, Math.min(1.55, pitch + c.gun.rp)));
  }

  /** Where the line through `c`'s crosshair starts: the eye, or on foot in third person the camera over their shoulder. */
  private sightOf(c: Combatant): Vec3 {
    const eye = this.eyeOf(c);
    return c.thirdPerson && !c.mount ? thirdPersonCamera(this.worldRay, eye, c.yaw, c.pitch, c.shoulder, c.cameraRoom ? this.worldRoom : undefined, c.cameraReach).pos : eye;
  }

  /** Level geometry along a ray (third-person aim). */
  private readonly worldRay: RayQuery = (o, d, max) => this.physics.raycastWorld(o, d, max);
  private readonly worldRoom: RoomQuery = (at, rot, half, dir, max) => this.physics.roomWorld(at, rot, half, dir, max);

  /**
   * Launch a projectile from the eye: a gun's (`o.muzzle`) along `along`, the aim its trigger was pulled with (fireNow;
   * asked for again here, it already had this round's own kick, and enemies where they are now), with its spread.
   */
  private launch(shooter: Combatant, spec: ProjectileSpec, weapon: string, along: Vec3, o: { muzzle?: boolean; spread?: number } = {}): void {
    const eye = this.eyeOf(shooter);
    const aim = this.spreadDir(along, o.spread ?? 0);
    const rare = this.weaponSet?.rare;
    const own = rare?.fuseSeconds !== undefined && weapon === throwableWeaponId(rare.kind) ? rare.fuseSeconds : null;
    this.projectiles.push({
      id: this.nextProjectileId++,
      owner: shooter.slot,
      by: shooter,
      side: shooter.faction,
      spec,
      weapon,
      pos: add(eye, scale(aim, 0.5)),
      vel: scale(aim, spec.speed),
      ticksLeft: Math.round((own ?? spec.fuseSeconds) * TICK_RATE),
      age: 0,
      ...(own !== null && spec.float ? { lastLook: true } : {}),
      ...(shooter.mount ? { fromMount: shooter.mount.index } : {}),
      ...(o.muzzle && this.gunSeatOf(shooter) === null ? { muzzle: true } : {}),
    });
  }

  /**
   * Why `c` can't set one more Gravity Inverter now (ProjectileSpec `float`: `each`, `side`, `match`), in the words they
   * read; null when they can, and for anything else. Those still in the air count, and a side's stay its own when who
   * laid them goes over or leaves.
   */
  private setLimit(c: Combatant, spec: ProjectileSpec): string | null {
    const f = spec.float;
    if (!f) return null;
    let [own, side, all] = [0, 0, 0];
    for (const p of this.projectiles) {
      if (!p.spec.float || p.popped) continue;
      all++;
      if (p.owner === c.slot && this.shooterHere(p)) own++;
      if (this.teams && c.faction !== null && p.side === c.faction) side++;
    }
    if (own >= f.each) return 'Your Gravity Inverter is still set: one at a time (shoot it to set another)';
    if (side >= f.side) return `Your team has ${side} Gravity Inverters set: no more until one goes`;
    if (all >= f.match) return `${all} Gravity Inverters are set in this match: no more until one goes`;
    return null;
  }

  /** Throw what is held in the off hand, from the eye along the view, lifted a little so it arcs. */
  private toss(c: Combatant, spec: ProjectileSpec, weapon: string): void {
    this.launch(c, spec, weapon, normalize(add(viewDirection(c.yaw, c.pitch), { x: 0, y: 0.12, z: 0 })));
  }

  private fire(shooter: Combatant, def: Trigger, viewTick: number): void {
    // A rider's rounds leave through the vehicle they sit in (a seated eye is under its roof line).
    this.physics.shotSkip = shooter.mount ? (this.mounts[shooter.mount.index]?.body ?? null) : null;
    // A driver working a gunner seat's gun (driverFires) shoots within that seat's arc, whatever way they look.
    const ride = shooter.mount ? this.mounts[shooter.mount.index] : undefined;
    const gunSeat = ride ? this.gunSeatOf(shooter) : null;
    const lookYaw = shooter.yaw;
    if (ride && gunSeat !== null && gunSeat !== shooter.mount!.seat) shooter.yaw = this.arcYaw(ride, gunSeat, lookYaw, true);
    try {
      if (!simProfile.on) return this.fireNow(shooter, def, viewTick);
      const t0 = performance.now();
      this.fireNow(shooter, def, viewTick);
      simProfile.add('fire', performance.now() - t0);
      simProfile.count('fire');
    } finally {
      this.physics.shotSkip = null;
      shooter.yaw = lookYaw;
    }
  }

  /** A person's attachments on `weapon` (sim/attachments.ts; their loadout's picks): bots carry none. */
  /** How dark spots are, for bots' noticing (bots/light.ts): built the first time a bot looks, kept for the match. */
  private lightField: LightField | null = null;

  private botLight(): LightField {
    return (this.lightField ??= new LightField(this.map, this.geometry, this.rules));
  }

  private modsFor(c: Combatant, weapon: string): AttachmentMods {
    return c.kind === 'human' && c.optics ? attachmentMods(weapon, c.optics) : NO_MODS;
  }

  /** `def`'s gunplay in `c`'s hands: with the attachments they carry on it (gunplayWith). */
  private gunplayFor(c: Combatant | null | undefined, def: WeaponDefinition): Gunplay {
    // (A bipod braces the gun crouched or prone.)
    return c ? gunplayWith(def, bracedMods(this.modsFor(c, def.id), stanceOf(c.move))) : gunplayOf(def);
  }

  /**
   * A person's guns as their attachments fit them (sim/attachments.ts fittedWeapon: an extended magazine's rounds and
   * reload), each tick before their input: a pick changed mid-match changes the gun in hand; rounds over a smaller
   * magazine are kept in the reserve.
   */
  private fitWeapons(c: Combatant): void {
    for (const w of c.weapons.values()) {
      const base = getWeapon(w.def.id);
      const want = c.optics ? fittedWeapon(base, this.modsFor(c, base.id)) : base;
      if (w.def === want) continue;
      if (w.mag > want.magazine) {
        w.reserve += w.mag - want.magazine;
        w.mag = want.magazine;
      }
      w.def = want;
    }
  }

  /**
   * A cone of force (WeaponDefinition.cone: the Repulsion Cannon): everyone in the cone in sight from the eye is thrown
   * away from the shooter and up, full at 2 m and a third at its far end, and takes the trigger's damage scaled the
   * same; a shield held toward it braces (BRACED_PUSH). Thrown grenades and armed mines in it fly too (a planted mine
   * comes loose). Sends a `wave` for the ripple the clients draw.
   */
  private coneBlast(shooter: Combatant, def: Trigger, cone: NonNullable<WeaponDefinition['cone']>, eye: Vec3, aim: Vec3): void {
    const cosHalf = Math.cos(((cone.angle / 2) * Math.PI) / 180);
    const reach = (to: Vec3): number | null => {
      const d = Math.hypot(to.x, to.y, to.z);
      if (d > cone.range || d < 0.05 || dot(to, aim) / d < cosHalf) return null;
      return d <= 2 ? 1 : 1 - (2 / 3) * Math.min(1, (d - 2) / Math.max(0.01, cone.range - 2));
    };
    const away = (to: Vec3, k: number): Vec3 => {
      // Out along the line from the shooter (sideways along the aim when right on top of them), and up.
      const h = Math.hypot(to.x, to.z) > 0.2 ? to : aim;
      const n = Math.hypot(h.x, h.z) || 1;
      return { x: (h.x / n) * cone.push * k, y: cone.lift * k, z: (h.z / n) * cone.push * k };
    };
    for (const c of this.actors()) {
      if (c === shooter || !c.alive || c.mount || this.sheltered(c)) continue;
      const at = chest(c.move.pos);
      const to = sub(at, eye);
      const k = reach(to);
      if (k === null || !this.physics.lineOfSight(eye, at)) continue;
      const braced = this.blastOnShield(c, eye);
      if (!this.spared(c, shooter)) this.throwBy(c, scale(away(to, k), braced ? BRACED_PUSH : 1));
      if (def.damage > 0) this.damage(c, def.damage * k, shooter, def.id, false, braced, eye);
    }
    for (const p of this.projectiles) {
      // Thrown things only (grenades, mines): not a gun's rounds in flight, nor what rides on a player, nor fire falling.
      if (p.muzzle || p.stuckTo !== undefined || p.walking || p.ember) continue;
      const to = sub(p.pos, eye);
      const k = reach(to);
      if (k === null || !this.physics.lineOfSight(eye, p.pos)) continue;
      const v = away(to, k);
      p.vel = { x: (p.stuck ? 0 : p.vel.x) + v.x, y: (p.stuck ? 0 : p.vel.y) + v.y, z: (p.stuck ? 0 : p.vel.z) + v.z };
      p.stuck = false;
    }
    // (The shot itself, for its sound and the gun's kick on every screen: no rounds.)
    this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to: [], hit: [], ...this.shotSeq(shooter) });
    this.pendingEvents.push({ e: 'wave', s: shooter.slot, from: tuple(eye), d: tuple(aim), r: cone.range });
  }

  private fireNow(shooter: Combatant, def: Trigger, viewTick: number): void {
    const eye = this.eyeOf(shooter);
    const aim = this.aimOf(shooter, shooter.thirdPerson ? this.targetsFor(shooter, viewTick, true) : undefined);
    const cone = def.alt ? undefined : getWeapon(def.id).cone;
    if (cone) return this.coneBlast(shooter, def, cone, eye, aim);
    const gp = this.gunplayFor(shooter, getWeapon(def.id));
    let spread: number;
    if (gp.accuracy && !def.alt) {
      // Gunplay spread (spec §14): base, movement, air and sustained fire, tightened by stance and the sights,
      // plus the pellet pattern of a shotgun.
      const ctx = { run: shooter.moveSpeed / PLAYER.runSpeed, airborne: !shooter.move.grounded, stance: STANCE_SPREAD[stanceOf(shooter.move)] };
      // (One of a pair: a wider aim cone, a wider pellet pattern.)
      spread = def.pair ? akimboCone(def.pair, spreadOf(gp.accuracy, shooter.gun, ctx), def.pellets > 1 ? def.spread : 0) : shotCone(def, gp.accuracy, shooter.gun, ctx);
      // A scoped rifle fired from the hip is a gamble: fine across a room, a guess further out (not a lottery: ADS is never mandatory).
      if (!shooter.npc) spread += noScopeSpread(getWeapon(def.id).view.zoomFov, shooter.gun.ads);
    } else {
      // Bloom from sustained fire widens the spread; each shot adds more. So does
      // shooting on the run or in the air; aiming down a scope tightens it, and a
      // scoped rifle fired from the hip is a guess.
      spread = aimSpread(shooter, def, def.spread + (def.alt ? 0 : shooter.bloom) + movementSpread(shooter, def)) * STANCE_SPREAD[stanceOf(shooter.move)];
      if (def.pair) spread *= def.pellets > 1 ? def.pair.pattern : def.pair.cone;
      if (def.recoil && !def.alt) shooter.bloom = Math.min(def.recoil.maxBloom, shooter.bloom + def.recoil.bloom);
    }
    // Mechanical recoil: this round kicks the aim for the next one (a second trigger only by its own kick).
    if (def.pair) recoilShot(shooter.gun, akimboKick(gp.kick, def.pair.kick));
    else if (!def.alt && def.kind !== 'melee') recoilShot(shooter.gun, def.modeKick !== undefined ? def.modeKick : gp.kick);
    else if (def.alt && def.kick) recoilShot(shooter.gun, def.kick);
    if (def.kind === 'projectile' && def.projectile?.disc && !def.alt) {
      this.throwDisc(shooter, def.projectile, def.id, aim);
      this.launchedShot(shooter, def, eye);
      return;
    }
    if (def.kind === 'projectile' && def.projectile) {
      for (let p = 0; p < Math.max(1, def.pellets); p++) this.launch(shooter, def.projectile, def.id, aim, { muzzle: true, spread });
      if (def.alt) this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to: [], hit: [], alt: 1 });
      else this.launchedShot(shooter, def, eye);
      return;
    }

    const grapple = getWeapon(def.id).grapple;
    if (grapple) {
      this.fireGrapple(shooter, eye, aim, def, grapple.speed);
      return;
    }
    const heal = getWeapon(def.id).heal;
    if (heal && isHoldHealTool(getWeapon(def.id))) {
      // The Medkit is held, not clicked (sim/holdUse.ts): the trigger starts a heal, holding it finishes it.
      if (!shooter.hold) {
        const target = this.medkitTarget(shooter, eye, aim, def.range);
        if (target) shooter.hold = startHold('heal', this.tick, shooter.current, { target: target.slot });
      }
      return;
    }
    if (heal) {
      this.useMedkit(shooter, eye, aim, heal, def.range);
      return;
    }
    const targets = this.targetsFor(shooter, viewTick);
    if (def.kind === 'melee') {
      const { hit, body, blocked } = this.meleeTrace(shooter, eye, def.range, targets);
      this.pendingEvents.push({ e: 'melee', s: shooter.slot, hit, ...(blocked ? { bl: 1 as const } : {}) });
      if (hit !== null) {
        const victim = this.actor(hit)!;
        this.damage(victim, def.damage, shooter, def.id, false, blocked);
        // (A swing on a shield barely rocks them; a bash's shove still shoves.)
        this.stagger(victim, shooter, this.powerOf(def.id), viewDirection(shooter.yaw, 0), blocked ? this.shieldKeep(victim) : 1);
        // Heavy melee (the battle axe) shoves the target along the swing.
        if (def.knockback && victim.alive && !this.spared(victim, shooter)) this.push(victim, viewDirection(shooter.yaw, 0), def.knockback);
      }
      else if (body !== null && !this.damageMountBody(body, this.boosted(shooter, def.damage), shooter, 'melee')) this.scenario.damageBody(body, this.boosted(shooter, def.damage), shooter.slot);
      return;
    }

    if (gp.ballistic && !def.alt && def.kind === 'hitscan') {
      this.fireBullets(shooter, def, gp, eye, aim, spread, viewTick, targets);
      return;
    }

    const soak = getWeapon(def.id).waterEnergy;
    const to: Tuple3[] = [];
    const hits: (number | null)[] = [];
    const zones: number[] = [];
    const bodies: { handle: number; dist: number; at: Vec3; dir: Vec3; wet: number }[] = [];
    // (`wet`: what water on the way left of it, 1 on dry land.)
    const struck: { slot: number; dir: Vec3; zone: HitZone; dist: number; keep: number; wet: number }[] = [];
    for (let p = 0; p < def.pellets; p++) {
      const dir = this.roundDir(shooter, def, aim, spread, p);
      const world = this.physics.raycastHit(eye, dir, def.range);
      if (def.pierce) {
        // Piercing rounds go through players (not walls): everyone along the line, nearest first.
        const wallAt = world?.dist ?? def.range;
        const along = targets
          .map((t) => {
            const d = rayTarget(eye, dir, t, wallAt);
            return { slot: t.slot, d, zone: d === null ? (0 as HitZone) : lastHit.zone };
          })
          .filter((t): t is { slot: number; d: number; zone: HitZone } => t.d !== null && t.d < wallAt)
          .sort((a, b) => a.d - b.d)
          .slice(0, def.pierce + 1);
        // Breakable glass on the way shatters; a round that went through some hits a little softer (GLASS.passDamage).
        const panes = this.scenario.glassAlong(eye, dir, wallAt);
        this.scenario.shootGlass(eye, dir, wallAt, shooter.slot);
        this.shootMines(eye, dir, wallAt);
        for (const t of along) struck.push({ slot: t.slot, dir, zone: t.zone, dist: t.d, keep: GLASS.passDamage ** panes.filter((d) => d < t.d).length, wet: 1 });
        to.push(tuple(add(eye, scale(dir, wallAt))));
        hits.push(along[0]?.slot ?? null);
        zones.push(along[0]?.zone ?? 0);
        if (world) bodies.push({ handle: world.handle, dist: wallAt, at: add(eye, scale(dir, wallAt)), dir, wet: 1 });
        continue;
      }
      let shot = resolveHitscan(eye, dir, def.range, world?.dist ?? null, targets);
      if (shot.hitSlot === null && world) {
        // Into an open vehicle's hull: its riders are exposed (openHull).
        const open = this.openHull(world.handle, eye, dir, def.range);
        if (open) {
          const inside = resolveHitscan(eye, dir, def.range, open.beyond, targets.filter((t) => open.riders.includes(t.slot)));
          if (inside.hitSlot !== null) shot = inside;
        }
      }
      // Water takes of shot as of a round (gunplay.ts waterTakes): weaker for what it went through, or spent in it.
      const water = waterTakes(this.liquids, soak, eye, dir, shot.distance);
      if (water.stop !== null) shot = { hitSlot: null, distance: water.stop, end: add(eye, scale(dir, water.stop)), zone: 0 };
      // Shots go through breakable glass, shattering it on the way (sim/glass.ts), and lose a little for each pane.
      const broke = this.scenario.shootGlass(eye, dir, hypot(shot.end.x - eye.x, shot.end.y - eye.y, shot.end.z - eye.z), shooter.slot);
      this.shootMines(eye, dir, hypot(shot.end.x - eye.x, shot.end.y - eye.y, shot.end.z - eye.z));
      to.push(tuple(shot.end));
      hits.push(shot.hitSlot);
      const zone = shot.hitSlot !== null ? shot.zone : 0;
      zones.push(zone);
      if (shot.hitSlot !== null) struck.push({ slot: shot.hitSlot, dir, zone, dist: shot.distance, keep: GLASS.passDamage ** broke * water.keep, wet: water.keep });
      else if (world && water.stop === null) bodies.push({ handle: world.handle, dist: world.dist, at: shot.end, dir, wet: water.keep });
    }
    this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to, hit: hits, ...(zones.some((z) => z) ? { z: zones } : {}), ...(def.alt ? { alt: 1 as const } : {}), ...(def.off ? { off: 1 as const } : {}), ...(def.charged !== undefined ? { c: Math.round(def.charged * 100) / 100 } : {}), ...this.shotSeq(shooter) });
    // A second trigger can bring its own falloff and head multiple (the Battle Axe's blunderbuss).
    const falloff = def.falloff ?? gp.falloff;
    for (const { slot, dir, zone, dist, keep, wet } of struck) {
      const victim = this.actor(slot)!;
      const zoneK = zone === 1 && def.alt && def.headshot !== undefined ? headMultiple(def.headshot, this.combat.headshots) : this.zoneScale(gp, zone);
      const shielded = zone === SHIELD_ZONE;
      this.damage(victim, def.damage * zoneK * falloffAt(falloff, dist) * keep, shooter, def.id, zone === 1 && headshotsCount(this.combat), shielded);
      if (def.status) this.applyStatus(victim, def.status, shooter, def.id);
      this.stagger(victim, shooter, this.powerOf(def.id), dir, (falloffAt(falloff, dist) * keep * (shielded ? this.shieldKeep(victim) : 1)) / Math.max(1, def.pellets));
      if (def.knockback && !this.spared(victim, shooter)) this.push(victim, dir, def.knockback * wet);
    }
    for (const b of bodies) {
      this.noteTargetHit(shooter, b.handle, this.boosted(shooter, def.damage * b.wet) * falloffAt(falloff, b.dist), b.at, gp);
      if (!this.damageMountBody(b.handle, this.boosted(shooter, def.damage * b.wet), shooter, 'bullet', def.id)) this.scenario.damageBody(b.handle, this.boosted(shooter, def.damage * b.wet), shooter.slot, { at: b.at, dir: b.dir });
    }
    if (def.chain && struck.length) this.chainLightning(shooter, def, struck[0]!.slot, eye);
  }

  /**
   * Disc Arena: throw a disc (or, with a power disc, a fast, triple, splitting or freezing throw). In third person along
   * `toward`, the way a round goes (aimOf): from the eye to what the crosshair is on; a triple throw fans out about it.
   */
  private throwDisc(shooter: Combatant, spec: ProjectileSpec, weapon: string, toward: Vec3): void {
    const power = shooter.discPower ?? null;
    const eye = this.eyeOf(shooter);
    const { yaw, pitch } = shooter.thirdPerson ? lookAngles(eye, add(eye, toward)) : shooter;
    discThrows(spec, power?.kind ?? null).forEach((t, i) => {
      const aim = viewDirection(yaw + t.yaw, pitch);
      this.projectiles.push({ id: this.nextProjectileId++, owner: shooter.slot, by: shooter, side: shooter.faction, spec: t.spec, weapon, pos: add(eye, scale(aim, 0.5)), vel: scale(aim, t.spec.speed), ticksLeft: Math.round(t.spec.fuseSeconds * TICK_RATE), age: 0, muzzle: true, ...(i > 0 ? { extra: true } : {}) });
    });
    if (power && --power.shots <= 0) shooter.discPower = undefined;
  }

  /** A disc struck a player: shove them along its flight (credit for a fall), maybe freeze them. */
  private discHit(victim: Combatant, p: Projectile, dir: Vec3): void {
    const disc = p.spec.disc!;
    const owner = this.shooterHere(p);
    // Just spawned: the disc glances off.
    if (this.tick - (victim.spawnedAt ?? -Infinity) < DISC_SPAWN_GUARD_SECONDS * TICK_RATE || this.spared(victim, this.firedBy(p))) return;
    if (p.spec.status) this.applyStatus(victim, p.spec.status, this.firedBy(p), p.weapon);
    const h = hypot(dir.x, dir.z) || 1;
    victim.move = { ...victim.move, vx: (victim.move.vx ?? 0) + (dir.x / h) * disc.push, vz: (victim.move.vz ?? 0) + (dir.z / h) * disc.push, velY: Math.max(victim.move.velY, disc.lift), grounded: false };
    if (this.hostileHit(victim, this.firedBy(p))) victim.enemyHitAt = this.tick;
    if (owner && owner !== victim) victim.knockedBy = { by: owner, side: p.side, tick: this.tick, weapon: p.weapon };
    victim.hurtAt = this.tick;
    this.pendingEvents.push({ e: 'knock', s: this.shotSlot(p), t: victim.slot });
  }

  /** Whether a hit is an enemy's (a player's, a bot's or an NPC's), not the victim's own, a teammate's or the surroundings'. */
  private hostileHit(victim: Combatant, by: Combatant | null): boolean {
    return !!by && by !== victim && this.hostile(by, victim);
  }

  /** Ticks until the respawn key works for them (RESPAWN_KEY_CALM_SECONDS after an enemy's last hit); 0: it does. */
  private respawnKeyIn(c: Combatant): number {
    return c.alive && c.enemyHitAt !== undefined ? Math.max(0, c.enemyHitAt + RESPAWN_KEY_CALM_SECONDS * TICK_RATE - this.tick) : 0;
  }

  /** Off the edge: a fall soon after an enemy's disc hit is their kill, otherwise your own. */
  private fallKill(c: Combatant): void {
    const k = c.knockedBy;
    // The shover's, on the side they shoved for, only while they are still here: never whoever has their slot now.
    const by = k && this.tick - k.tick <= DISC_KNOCK_CREDIT_SECONDS * TICK_RATE ? this.shooterHere(k) : null;
    c.knockedBy = undefined;
    if (by && by !== c && this.hostile(by, c)) this.kill(c, by, k!.weapon);
    else this.kill(c, null, 'core.fall');
  }

  /** Phantom (sim/powerups.ts): on, and not given away by a shot in the last moment. */
  private phantomHidden(c: Combatant): boolean {
    if (!c.alive || c.power.phantom <= 0) return false;
    const fired = this.lastShot.get(c.slot);
    return fired === undefined || this.tick - fired >= PHANTOM_REVEAL_TICKS;
  }

  /**
   * Overdrive: an enemy you run into is knocked back and up for a little damage (once a second each); a fall soon
   * after is your kill, as for a disc's knock. Nobody in Overdrive themselves, in a vehicle, or under spawn protection.
   */
  private overdriveBump(c: Combatant): void {
    const p = c.move.pos;
    const reach = PLAYER.radius * c.size;
    for (const o of this.actors()) {
      if (o === c || !o.alive || o.mount || o.power.overdrive > 0 || !this.hostile(c, o) || this.spared(o, c)) continue;
      if (this.tick - o.bumpedAt < OVERDRIVE_KNOCK_EVERY_TICKS) continue;
      const q = o.move.pos;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const touch = reach + PLAYER.radius * o.size + 0.15;
      if (dx * dx + dz * dz > touch * touch) continue;
      if (q.y > p.y + PLAYER.height * c.size || p.y > q.y + PLAYER.height * o.size) continue;
      const h = hypot(dx, dz);
      const [ux, uz] = h > 0.05 ? [dx / h, dz / h] : [Math.sin(c.yaw), Math.cos(c.yaw)];
      o.bumpedAt = this.tick;
      o.move = { ...o.move, vx: (o.move.vx ?? 0) + ux * OVERDRIVE_PUSH, vz: (o.move.vz ?? 0) + uz * OVERDRIVE_PUSH, velY: Math.max(o.move.velY, OVERDRIVE_LIFT), grounded: false };
      o.knockedBy = { by: c, side: c.faction, tick: this.tick, weapon: OVERDRIVE_WEAPON };
      o.hurtAt = o.enemyHitAt = this.tick;
      this.pendingEvents.push({ e: 'knock', s: c.slot, t: o.slot });
      if (OVERDRIVE_DAMAGE > 0) this.damage(o, OVERDRIVE_DAMAGE, c, OVERDRIVE_WEAPON);
    }
  }

  /** Lightning jumps from the first target to the nearest enemies in reach (with a clear line), weaker each jump. */
  /**
   * Lightning that leaps on from the struck player to the nearest other enemies (the weapon's `chain`). `damage`: what
   * the first hit did (the trigger's own by default; a bolt's impact for a projectile weapon, the Stormvolt). `bolt`: a
   * bolt struck, not a beam: no arc is drawn unless it leaps (the bolt itself already showed the first hit).
   */
  private chainLightning(shooter: Combatant, def: Pick<Trigger, 'chain' | 'damage' | 'id'>, first: number, from: Vec3, damage = def.damage, bolt = false): void {
    const chain = def.chain!;
    const hit = new Set([first]);
    let at = this.actor(first)!;
    const pts: Tuple3[] = [tuple(from), tuple(chest(at.move.pos))];
    for (let j = 0; j < chain.jumps; j++) {
      const here = chest(at.move.pos);
      let next: Combatant | null = null;
      let best = chain.range;
      for (const o of this.actors()) {
        if (!o.alive || hit.has(o.slot) || !this.hostile(shooter, o)) continue;
        const d = distance(here, chest(o.move.pos));
        if (d < best && this.physics.lineOfSight(here, chest(o.move.pos))) {
          best = d;
          next = o;
        }
      }
      if (!next) break;
      damage *= chain.falloff;
      hit.add(next.slot);
      pts.push(tuple(chest(next.move.pos)));
      this.damage(next, damage, shooter, def.id);
      at = next;
    }
    if (bolt && hit.size < 2) return;
    this.pendingEvents.push(bolt ? { e: 'arc', s: shooter.slot, pts, b: 1 } : { e: 'arc', s: shooter.slot, pts });
  }

  /** Put a status effect on a player (kill credit for its damage goes to `by`). */
  private applyStatus(c: Combatant, st: StatusHit, by: Combatant | null, weapon: string, shot = this.tick): void {
    if (!c.alive || (by && by !== c && !this.canHurt(by, c)) || this.spared(c, by)) return;
    const ticks = Math.round(st.seconds * TICK_RATE);
    if (st.kind === 'burn') c.burnTicks = Math.max(c.burnTicks, ticks);
    else if (st.kind === 'poison') c.poisonTicks = Math.max(c.poisonTicks, ticks);
    else if (st.kind === 'slow') c.slowTicks = Math.max(c.slowTicks, ticks);
    else if (st.kind === 'freeze') this.freezeSolid(c, ticks);
    else if (c.frozenTicks === 0) {
      // Every shard chills (the classic slow); a solid close hit of one blast freezes solid (sim/frost.ts). After a
      // chill freeze, a while immune: chill still slows, short of freezing. Nobody in a seat is frozen solid.
      const immune = freezeImmune(c.freezeImmuneUntil ?? 0, this.tick);
      let solid = false;
      if (st.solid && !c.mount) {
        const r = tallyFrostHit(c.frost, by?.slot ?? -1, shot, this.tick);
        c.frost = r.tally;
        solid = r.solid && !immune;
      }
      c.chill = Math.min(immune ? FREEZE_IMMUNE_CHILL_CAP : 1, c.chill + (st.amount ?? 0.1));
      if (solid) this.freezeChill(c, FROST_SOLID_TICKS);
      else if (c.chill >= 1) this.freezeChill(c, FROZEN_TICKS);
    }
    // Kept even once they have left or changed side (firedBy stands in): damage() credits only one still here.
    c.statusBy = by ? { by, side: by.faction } : null;
    c.statusWeapon = weapon;
  }

  /**
   * Frozen solid by chill (a full chill bar, or a Frost-Bore's solid hit) for `ticks`: no moving, turning, shooting or
   * using (Match.applyInputs), every hit still lands; then immune to another for FREEZE_IMMUNE_SECONDS (sim/frost.ts).
   */
  private freezeChill(c: Combatant, ticks: number): void {
    c.frozenTicks = ticks;
    c.chill = 0;
    c.frost = undefined;
    c.freezeImmuneUntil = immuneAfter(this.tick, ticks);
    c.reel = undefined;
  }

  /**
   * A harpoon struck `c` (ProjectileSpec.pull) and they lived: reel them toward `by` (sim/reel.ts). Not the heavy: in
   * a seat, held in ice, on a zipline, a giant; nor a teammate the harpoon can't hurt.
   */
  private startReel(c: Combatant, by: Combatant, weapon: string): void {
    if (!c.alive || !by.alive || c === by || !this.canHurt(by, c)) return;
    if (c.mount || c.ice !== undefined || c.frozenTicks > 0 || c.move.zip !== undefined || c.size >= HARPOON_HEAVY_SIZE) return;
    const dx = by.move.pos.x - c.move.pos.x;
    const dz = by.move.pos.z - c.move.pos.z;
    const left = reelLength(hypot(dx, dz));
    if (left < 0.05) return;
    const had = c.reel;
    c.reel = { by: by.slot, left, ticks: HARPOON_PULL_MAX_TICKS, last: { x: c.move.pos.x, z: c.move.pos.z }, weapon };
    this.reeling = true;
    // A fall while reeled in (off a ledge) is the harpoon's.
    c.knockedBy = { by, side: by.faction, tick: this.tick, weapon };
    const [vx, vz] = reelVelocity(dx, dz, HARPOON_PULL_SPEED, left);
    c.move = { ...c.move, vx, vz };
    if (!had || had.by !== by.slot) this.pendingEvents.push({ e: 'reel', s: by.slot, t: c.slot, on: 1 });
  }

  /**
   * Reels under way (after everyone moved): count how far each target came, and pull on for the next move, until it
   * has gone its length or its time, or the line breaks (a wall between them, either gone, seated or in ice).
   */
  private stepReels(): void {
    let any = false;
    for (const c of this.actors()) {
      const r = c.reel;
      if (!r) continue;
      const by = this.actor(r.by);
      const dx = by ? by.move.pos.x - c.move.pos.x : 0;
      const dz = by ? by.move.pos.z - c.move.pos.z : 0;
      r.left -= reelProgress(r.last, c.move.pos, dx, dz);
      r.last = { x: c.move.pos.x, z: c.move.pos.z };
      r.ticks--;
      const broken = !by || !by.alive || !c.alive || !!c.mount || c.ice !== undefined || c.frozenTicks > 0 || c.move.zip !== undefined || !this.physics.lineOfSight(chest(c.move.pos), chest(by.move.pos));
      const done = r.left <= 0.02 || r.ticks <= 0 || reelLength(hypot(dx, dz)) <= 0;
      if (broken || done) {
        c.reel = undefined;
        // Reeled its length: it stops there (the push's carry would take them on past it). A broken line lets go.
        if (done && !broken) c.move = { ...c.move, vx: 0, vz: 0 };
        this.pendingEvents.push({ e: 'reel', s: r.by, t: c.slot, on: 0, ...(broken ? { x: 1 as const } : {}) });
        continue;
      }
      any = true;
      const [vx, vz] = reelVelocity(dx, dz, HARPOON_PULL_SPEED, Math.min(r.left, reelLength(hypot(dx, dz))));
      c.move = { ...c.move, vx, vz };
    }
    this.reeling = any;
  }

  /**
   * A freeze blast struck `c`: held in a block of ice where they stand for `ticks` (a fresh blast on one already held
   * only keeps them in longer). Out of a vehicle seat nobody is frozen (the seat holds them already).
   */
  private freezeSolid(c: Combatant, ticks: number): void {
    if (c.mount) return;
    c.frozenTicks = Math.max(c.frozenTicks, ticks);
    c.chill = 0;
    const held = c.ice !== undefined ? this.ices.find((b) => b.id === c.ice) : undefined;
    if (held) {
      held.until = Math.max(held.until, this.tick + ticks);
      return;
    }
    // On the floor under them (a blast in mid-jump drops them onto it, up to 3 m down), the block round them.
    const feet = c.move.pos;
    const down = c.move.grounded ? null : this.physics.moveRay({ x: feet.x, y: feet.y + 0.1, z: feet.z }, { x: 0, y: -1, z: 0 }, 3.1);
    const pos = { x: feet.x, y: down === null ? feet.y : feet.y + 0.1 - down, z: feet.z };
    c.move = { ...c.move, pos: { ...pos }, velY: 0, vx: 0, vz: 0, grounded: true };
    const k = Math.max(0.5, c.size);
    const half = { x: ICE_HALF.x * k, y: ICE_HALF.y * k, z: ICE_HALF.z * k };
    const body = this.physics.createBox({ x: pos.x, y: pos.y + half.y, z: pos.z }, half, 0, undefined, true);
    this.physics.commit();
    const b: IceBlock = { id: this.nextIceId++, slot: c.slot, pos, half, until: this.tick + ticks, body };
    this.ices.push(b);
    c.ice = b.id;
    this.pendingEvents.push({ e: 'ice', s: c.slot, p: tuple(pos), on: 1 });
  }

  /** A block of ice goes: melted (time up), or shattered (its prisoner died or left). */
  private removeIce(b: IceBlock, shatter: boolean): void {
    this.ices = this.ices.filter((x) => x !== b);
    this.physics.removeCollider(b.body);
    this.physics.commit();
    const c = this.actor(b.slot);
    if (c && c.ice === b.id) {
      c.ice = undefined;
      c.frozenTicks = 0;
    }
    this.pendingEvents.push({ e: 'ice', s: b.slot, p: tuple(b.pos), on: 0, ...(shatter ? { x: 1 as const } : {}) });
  }

  /** Blocks of ice melt when their time is up and shatter when the one inside dies (or leaves the match). */
  private stepIce(): void {
    for (const b of [...this.ices]) {
      const c = this.actor(b.slot);
      if (!c || !c.alive || c.ice !== b.id) this.removeIce(b, true);
      else if (this.tick >= b.until) this.removeIce(b, false);
    }
  }

  /** The blocks of ice standing (bots step round them): their ground point and half size. */
  iceBlocks(): readonly { slot: number; pos: Vec3; half: Vec3 }[] {
    return this.ices;
  }

  /**
   * Stopping power (sim/impact.ts): a hit by `weapon` with `share` of a full shot's damage shoves a
   * living body a little along `dir` and slows it briefly, within the stagger caps and immunity.
   * Stays on the ground (no lift), so the ground's grip takes the shove back off quickly; someone in the air takes
   * IMPACT.airShove times as much, and keeps it until they land.
   */
  private stagger(victim: Combatant, by: Combatant | null, power: number, dir: Vec3, share: number): void {
    if (this.spared(victim, by) || !victim.alive || victim.mount || victim.invulnerable || victim.power.overdrive > 0) return;
    const shove = hitImpact(victim.impact, power, share) * (victim.move.grounded ? 1 : IMPACT.airShove);
    if (shove <= 0) return;
    const h = hypot(dir.x, dir.z);
    if (h < 0.05) return;
    victim.move = { ...victim.move, vx: (victim.move.vx ?? 0) + (dir.x / h) * shove, vz: (victim.move.vz ?? 0) + (dir.z / h) * shove };
  }

  /** Stopping power by weapon id (cached). */
  private readonly stopping = new Map<string, number>();
  private powerOf(weapon: string): number {
    let power = this.stopping.get(weapon);
    if (power === undefined) {
      power = stoppingPower(getWeapon(weapon));
      this.stopping.set(weapon, power);
    }
    return power;
  }

  /** Three short rays in a narrow fan (forgiving melee without a full sweep): who it hits, or the body it strikes. A swing at a window smashes it. */
  private meleeTrace(shooter: Combatant, eye: Vec3, range: number, shapes: ReturnType<Match['targetsFor']>): { hit: number | null; body: number | null; blocked: boolean } {
    let body: number | null = null;
    // Melee reaches the body's whole capsule (PLAYER.radius at its size), not the measured shapes: a swing is a
    // sweep, forgiving by design (responsiveness over realism, GUNPLAY_DIRECTION.md).
    const targets = shapes.map((t) => ({ slot: t.slot, feet: t.feet, height: t.height, radius: t.radius }));
    for (const yawOffset of [0, -0.3, 0.3]) {
      const dir = viewDirection(shooter.yaw + yawOffset, shooter.pitch);
      const world = this.physics.raycastHit(eye, dir, range);
      const shot = resolveHitscan(eye, dir, range, world?.dist ?? null, targets);
      if (yawOffset === 0) this.scenario.shootGlass(eye, dir, shot.distance, shooter.slot);
      this.shootMines(eye, dir, shot.distance);
      if (shot.hitSlot !== null) {
        // The swing that connected meets their shield's face (its shape, a little fattened as the swing is): blocked.
        const t = shapes.find((b) => b.slot === shot.hitSlot);
        const blocked = !!t?.shield && rayShield(eye, dir, t, range + MELEE_SHIELD_REACH, MELEE_SHIELD_PAD) !== null;
        return { hit: shot.hitSlot, body: null, blocked };
      }
      if (world && body === null) body = world.handle;
    }
    return { hit: null, body, blocked: false };
  }

  /**
   * Unarmed quick melee (UNARMED): a punch or a kick at whoever is in reach. Small damage, a stagger
   * (stopping power) and, for a kick, a shove. Breaks into a reload like any emergency action.
   */
  private strike(c: Combatant, kind: 'punch' | 'kick', viewTick: number): void {
    const s = UNARMED[kind];
    c.meleeCooldown = s.cooldownTicks;
    if (kind === 'punch') c.punchedAt = this.tick;
    else c.punchedAt = -1000;
    if (c.reload || c.reload2) this.cancelReload(c);
    const eye = this.eyeOf(c);
    const { hit, body, blocked } = this.meleeTrace(c, eye, s.range * c.size, this.targetsFor(c, viewTick));
    this.pendingEvents.push({ e: 'melee', s: c.slot, hit, u: kind === 'punch' ? 1 : 2, ...(blocked ? { bl: 1 as const } : {}) });
    if (hit !== null) {
      const victim = this.actor(hit)!;
      const dir = viewDirection(c.yaw, 0);
      this.damage(victim, s.damage, c, s.id, false, blocked);
      this.stagger(victim, c, s.stopping, dir, blocked ? this.shieldKeep(victim) : 1);
      if (s.shove && victim.alive && !victim.mount && !this.spared(victim, c)) this.push(victim, dir, s.shove);
    } else if (body !== null && !this.damageMountBody(body, this.boosted(c, s.damage), c, 'melee')) this.scenario.damageBody(body, this.boosted(c, s.damage), c.slot);
  }

  /** Shove a player along `dir` (horizontal push plus a little lift). */
  private push(c: Combatant, dir: Vec3, speed: number): void {
    const h = hypot(dir.x, dir.z) || 1;
    c.move = { ...c.move, vx: (c.move.vx ?? 0) + (dir.x / h) * speed, vz: (c.move.vz ?? 0) + (dir.z / h) * speed, velY: Math.max(c.move.velY, speed * 0.45 + dir.y * speed * 0.5), grounded: false };
  }

  /** A blast throw (blastThrow): adds its sideways speed to the push and lifts at least as hard as it says. */
  private throwBy(c: Combatant, v: Vec3): void {
    if (!v.x && !v.y && !v.z) return;
    c.move = { ...c.move, vx: (c.move.vx ?? 0) + v.x, vz: (c.move.vz ?? 0) + v.z, velY: Math.max(c.move.velY, v.y), grounded: false };
  }

  /** Ground grip at a point: oil makes it slick. */
  private tractionAt(pos: Vec3): number {
    for (const z of this.zones) if (z.kind === 'oil' && inZone(z, pos)) return OIL_TRACTION;
    return 1;
  }

  /**
   * A round's direction within its cone: a person's rolled from the input that fired it (shotRoll: their own
   * prediction rolls the same, so the round they see land is where it went); a bot's or an NPC's from the match's stream.
   */
  private roundDir(c: Combatant, def: Trigger, aim: Vec3, spread: number, pellet: number): Vec3 {
    if (c.kind !== 'human') return this.spreadDir(aim, spread);
    return shotSpreadDir(aim, spread, shotRoll(c.lastSeq, pellet, def.alt ? SHOT_TRIGGER.alt : def.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary));
  }

  /** A person's shot event names the input that fired it (`q`): their page pairs it with the round it drew. */
  private shotSeq(c: Combatant): { q?: number } {
    return c.kind === 'human' ? { q: c.lastSeq } : {};
  }

  /**
   * The match's word on one discharge of a gun that launches (fireNow's two ways out, once however many it launches; never
   * from `launch`, which thrown things use too): a shot with no rounds of its own, as the Repulsion Cannon's, so others see
   * and hear the gun fire, bots hear it and it gives a hidden shooter away. What it launched is told by its own events.
   */
  private launchedShot(shooter: Combatant, def: Trigger, eye: Vec3): void {
    this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to: [], hit: [], ...(def.off ? { off: 1 as const } : {}), ...this.shotSeq(shooter) });
  }

  /** Uniform random direction within a cone around `dir`. */
  private spreadDir(dir: Vec3, spread: number): Vec3 {
    if (spread <= 0) return dir;
    const a = this.rng();
    return shotSpreadDir(dir, spread, [a, this.rng()]);
  }


  /**
   * Hit targets as the shooter saw them. Humans see remote players about one
   * round trip plus the interpolation delay in the past, so their shots are
   * resolved against recorded positions at the tick they were viewing
   * (bounded by MAX_REWIND_TICKS). Bots see the present.
   */
  private targetsFor(shooter: Combatant, viewTick: number, aimOnly = false): ShotBody[] {
    let past: Map<number, PastBody> | undefined;
    if (shooter.kind === 'human' && viewTick > 0) {
      const t = Math.max(this.tick - MAX_REWIND_TICKS, Math.min(this.tick, viewTick));
      const e = this.history[t % HISTORY_TICKS];
      past = e?.tick === t ? e.at : undefined;
    }
    // Allies are not targets: shots pass through them, unless the match has friendly fire on (canHurt). Third-person
    // aim (`aimOnly`) settles on enemies only, as ever.
    return this.actors()
      .filter((o) => o.alive && !this.sheltered(o) && (aimOnly ? this.hostile(shooter, o) : this.canHurt(shooter, o)))
      .map((o) => {
        const then = past?.get(o.slot);
        // The rewound body is the whole body as it was: where it stood, which way it faced, its stance and shapes.
        return then ? { slot: o.slot, feet: then, height: then.h, radius: PLAYER.radius * o.size, box: then.box, yaw: then.yaw, stance: then.stance, scale: then.scale, lean: then.lean, shield: then.shield, who: o } : this.shotBody(o);
      });
  }

  /** A combatant's body where it is now, for shots: its measured shapes, facing, stance and scale. */
  private shotBody(o: Combatant): ShotBody {
    const box = hitboxOf(o);
    const stance = stanceOf(o.move);
    return { slot: o.slot, feet: o.move.pos, height: bodyHeightOf(o.move, o.size), radius: PLAYER.radius * o.size, box, yaw: o.yaw, stance, scale: o.hitScale * o.size, lean: this.leanOf(o), shield: this.shieldOf(o, box, stance), who: o };
  }

  /**
   * A combatant's shield as a hit shape (docs/GUNPLAY_SPEC.md, "Shields that block"): the shield on the off arm (in
   * hand, or beside a one-handed blade), carried at the side or raised, in this stance; null without one or seated.
   */
  private shieldOf(c: Combatant, box: LookHitbox, stance: Stance): ShieldShape | null {
    const cur = c.weapons.get(c.current)?.def;
    if (!c.alive || c.mount || !cur || (!cur.offhand && !cur.withShield)) return null;
    const def = offhandShield(cur, carriedDefs(c));
    return def ? shieldShape(def, c.shieldUp, shapesFor(box, stance)) : null;
  }

  /** What of a hit on `victim`'s shield face gets through (1 - its block share; 1 without a shield). */
  private shieldKeep(victim: Combatant): number {
    const g = shieldGuard(victim.weapons.get(victim.current)?.def, carriedDefs(victim));
    return g ? 1 - g.block : 1;
  }

  /**
   * Whether a blast at `at` is in front of `c`'s worn shield's face (docs/GUNPLAY_SPEC.md, "Shields wear down and
   * break"): seen across the ground from the shield's middle, within its arc of straight out from its face. A blast at
   * their feet (under half a metre across the ground from the shield) gets round it.
   */
  private blastOnShield(c: Combatant, at: Vec3): boolean {
    const box = hitboxOf(c);
    const stance = stanceOf(c.move);
    const sh = this.shieldOf(c, box, stance);
    if (!sh) return false;
    const k = c.hitScale * c.size;
    const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
    // The shield's middle and the way its face looks, in the world (the body frame: +x right, +z forward).
    const mx = c.move.pos.x + (sh.x * cos + sh.z * sin) * k;
    const mz = c.move.pos.z + (-sh.x * sin + sh.z * cos) * k;
    const nlx = -Math.sin(sh.turn), nlz = Math.cos(sh.turn);
    const nx = nlx * cos + nlz * sin, nz = -nlx * sin + nlz * cos;
    const dx = at.x - mx, dz = at.z - mz;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) return false;
    return (dx * nx + dz * nz) / d >= sh.face;
  }

  /**
   * The worn shield (in hand, or on the arm beside a blade) takes `amount` it stopped (docs/GUNPLAY_SPEC.md, "Shields
   * wear down and break"): `blast` (where the blast was) counts `guard.blast` times over. Past half it cracks, past a
   * fifth it splinters, at none it breaks: it is gone from their hands and their best other weapon comes up (a knife if
   * it was all they had). A shield without `guard.health` never wears.
   */
  private wearShield(c: Combatant, amount: number, blast?: Vec3): void {
    const def = offhandShield(c.weapons.get(c.current)?.def, carriedDefs(c));
    const g = def?.guard;
    if (!def || !g?.health || !(amount > 0)) return;
    const code = weaponCode(def);
    const w = c.weapons.get(code);
    if (!w) return;
    const before = w.wear ?? 1;
    const after = before - (amount * (blast ? (g.blast ?? SHIELD_BLAST_WEAR) : 1)) / g.health;
    const mid = this.shieldMiddle(c);
    const stage = (v: number) => (v <= 0 ? 3 : v < SHIELD_SPLINTERED ? 2 : v < SHIELD_CRACKED ? 1 : 0);
    const was = stage(before), now = stage(after);
    if (now < 3) {
      w.wear = after;
      if (now > was) this.pendingEvents.push({ e: 'shield', s: c.slot, w: code, k: now as 1 | 2, p: mid });
      return;
    }
    // Broken: debris flies on along the blow (from the blast, else from the front), and it's gone.
    let d: Tuple3 | undefined;
    if (blast) {
      const v = sub({ x: mid[0], y: mid[1], z: mid[2] }, blast);
      const n = hypot(v.x, v.y, v.z) || 1;
      d = [round2(v.x / n), round2(v.y / n), round2(v.z / n)];
    }
    this.pendingEvents.push({ e: 'shield', s: c.slot, w: code, k: 3, p: mid, ...(d ? { d } : {}) });
    c.weapons.delete(code);
    c.shieldUp = false;
    if (c.weapons.has(c.current)) return;
    // It was in hand: the best other weapon comes up (the highest slot: a gun before a blade).
    let next: WeaponState | null = null;
    for (const o of c.weapons.values()) if (!next || o.def.slot > next.def.slot) next = o;
    if (!next) {
      const knife = getWeapon(SHIELD_FALLBACK);
      next = { def: knife, mag: knife.magazine, reserve: knife.reserveMax, alt: 0 };
      c.weapons.set(weaponCode(knife), next);
    }
    this.switchTo(c, weaponCode(next.def));
  }

  /** Where a combatant's worn shield is (its middle, roughly: out on the left arm at chest height), for its events. */
  private shieldMiddle(c: Combatant): Tuple3 {
    const k = c.size;
    const left = c.yaw - Math.PI / 2;
    return [round2(c.move.pos.x + Math.sin(left) * 0.3 * k + Math.sin(c.yaw) * 0.4 * k), round2(c.move.pos.y + 1.15 * k), round2(c.move.pos.z + Math.cos(left) * 0.3 * k + Math.cos(c.yaw) * 0.4 * k)];
  }

  /** How far a combatant leans (peek; sim/moves.ts), in steps: on foot and alive only (a seat takes the lean away). */
  private leanOf(c: Combatant): number {
    return c.alive && !c.mount ? (c.move.lean ?? 0) : 0;
  }

  /** A combatant's eye: where rounds, throws and sight lines start (a lean moves it out to the side). */
  private eyeOf(c: Combatant): Vec3 {
    return eyePoint(c.move.pos, c.yaw, stanceOf(c.move), this.leanOf(c), eyeScaleOf(c.size, !!c.mount));
  }

  /** Everybody alive: this tick's end into their last 3 s (sim/rewind.ts). */
  private recordPast(): void {
    for (const c of this.actors()) if (c.alive) (c.past ??= new Past()).write(c.move, c.health, !!c.mount);
  }

  /**
   * Whether `c` can go back to `p`, a place in their last 3 s: nobody else's body there (`staying`: of the others who go
   * back in this tick, those who can't; `given`: where the rest go), room for theirs in the pose they had, ground still
   * under it (or water still deep enough to swim in), and in play as the out-of-play watch sees it. Not asked: a way out
   * on foot (foam all round can be shot away) and what burns there.
   */
  private freeAt(c: Combatant, p: PastPlace, leaving: ReadonlySet<Combatant>, staying: ReadonlySet<Combatant>, given: ReadonlyMap<Combatant, PastPlace>): boolean {
    const height = STANCES[p.stance].height * c.size;
    const radius = PLAYER.radius * c.size;
    const meets = (q: Vec3, h: number, r: number) => horizontalDistance(p, q) < radius + r && p.y < q.y + h && q.y < p.y + height;
    for (const o of this.actors()) {
      if (o === c || !o.alive || (leaving.has(o) && !staying.has(o))) continue;
      if (meets(o.move.pos, bodyHeightOf(o.move, o.size), PLAYER.radius * o.size)) return false;
    }
    for (const [o, q] of given) if (o !== c && meets(q, STANCES[q.stance].height * o.size, PLAYER.radius * o.size)) return false;
    if (!this.physics.headroom(p, height, radius)) return false;
    // (The ground: the same body a little lower meets something. A ray under its middle finds none for one on a ledge's rim.)
    if (p.swim ? !liquidAt(this.liquids, { x: p.x, y: p.y + SWIM_DEPTH, z: p.z }) : this.physics.headroom({ x: p.x, y: p.y - REWIND_GROUND, z: p.z }, height, radius)) return false;
    // (Not worked out yet, null, counts as in play, as it does there. The watch leaves NPCs alone.)
    return c.kind === 'npc' || this.standsInPlay(p, leastGap(c), c.kind === 'human') !== false || this.inOpenWater(p);
  }

  /**
   * Send people back to where they were 3 s ago, with the health of then (the Rewind Mine; owner, 2026-12-22 and
   * 2026-12-25): that place if it is free, else the oldest free one since. All of a tick's people at once, so slot order
   * decides nothing. Whole or not at all: `to` null, and nothing of theirs has changed. Ammunition, armour, burning, what
   * they hold and what sticks to them stay as they are. `on`: each with the mine they stepped on.
   */
  rewind(on: ReadonlyMap<Combatant, Vec3>): { c: Combatant; from: Vec3; to: Vec3 | null }[] {
    const leaving = new Set<Combatant>();
    for (const c of on.keys()) if (c.alive && !c.mount) leaving.add(c);
    const places = settle([...leaving], (c, p, staying, given) => this.freeAt(c, p, leaving, staying, given));
    const out: { c: Combatant; from: Vec3; to: Vec3 | null }[] = [];
    for (const [c, p] of places) {
      const from = { ...c.move.pos };
      out.push({ c, from, to: p && { x: p.x, y: p.y, z: p.z } });
      if (!p) continue;
      // (The mode first, while they still stand on the mine: a short-carried flag stays there.)
      if (this.phase === 'playing') this.mode?.rewound?.(c, on.get(c)!);
      const was = c.move;
      // Back in the pose of then (low places: down until there is room to rise, stepMovement), still, as tired as now.
      // On the ground it is set as grounded: getting up in the air lowers the feet.
      c.move = { pos: { x: p.x, y: p.y, z: p.z }, velY: 0, grounded: !p.swim };
      if (p.swim) c.move.swim = true;
      if (p.stance) c.move.stance = p.stance;
      for (const k of REWIND_KEEPS) if (was[k] !== undefined) (c.move as unknown as Record<string, unknown>)[k] = was[k];
      c.health = Math.max(1, Math.min(c.maxHealth, c.past!.oldestHealth()));
      // What belonged to the place left behind: its fall, its lift, its line, its warning. (The glider is a thing carried.)
      c.moveOwed = false;
      c.fallPeak = undefined;
      c.padFlight = false;
      c.float = c.lifted = c.liftFrom = undefined;
      c.outsideTicks = 0;
      if (c.reel) {
        this.pendingEvents.push({ e: 'reel', s: c.reel.by, t: c.slot, on: 0, x: 1 });
        c.reel = undefined;
      }
      c.bot?.moved();
    }
    return out;
  }

  private recordHistory(): void {
    const i = this.tick % HISTORY_TICKS;
    const e = this.history[i] ?? (this.history[i] = { tick: -1, at: new Map(), pool: new Map() });
    e.tick = this.tick;
    e.at.clear();
    for (const c of this.actors()) {
      if (!c.alive) continue;
      let o = e.pool.get(c.slot);
      if (!o) e.pool.set(c.slot, (o = { x: 0, y: 0, z: 0, h: 0, yaw: 0, stance: 0, scale: 1, box: c.hitbox, lean: 0, shield: null }));
      o.x = c.move.pos.x;
      o.y = c.move.pos.y;
      o.z = c.move.pos.z;
      o.h = bodyHeightOf(c.move, c.size);
      o.yaw = c.yaw;
      o.stance = stanceOf(c.move);
      o.box = hitboxOf(c);
      o.scale = c.hitScale * c.size;
      // The lean as it was: a round aimed at a head round a corner meets it where the shooter saw it.
      o.lean = this.leanOf(c);
      // The shield as it was (at the side or raised).
      o.shield = this.shieldOf(c, o.box, o.stance);
      e.at.set(c.slot, o);
    }
  }

  /** The level's shape the last time stuck things were looked at (PhysicsWorld.structureVersion). */
  private stuckVersion = -1;

  /** What a bolt, dart or spear was stuck in is gone: broken, blown up, taken down, a door that opened. Asked only when something went. */
  private loosened(p: Projectile): boolean {
    if (!p.in || this.physics.stands(p.in.handle)) return false;
    // (The same surface under another collider: it still holds.)
    const on = this.physics.raycastHit(p.pos, p.in.dir, 0.2);
    if (on) p.in.handle = on.handle;
    return !on;
  }

  /** A stuck thing onto the ground beneath it, held by what it lies on. (With none there it stays.) */
  private dropStuck(p: Projectile): void {
    p.in = undefined;
    const dir = { x: 0, y: -1, z: 0 };
    const down = this.physics.raycastHit(p.pos, dir, 60);
    if (!down) return;
    p.pos = { x: p.pos.x, y: p.pos.y - down.dist + 0.1, z: p.pos.z };
    p.in = { handle: down.handle, dir };
  }

  /**
   * Rewind Mines stepped on in this tick: each used up, and everybody on them sent back at once, only after every other
   * thing in flight has had its turn (stepProjectiles). So a grenade stuck to somebody goes off where they stood whichever
   * was thrown first, and whoever it killed isn't brought back. Somebody on two of them goes back once, by the first.
   */
  private sendBack(mines: readonly { p: Projectile; on: Combatant[] }[]): void {
    const by = new Map<Combatant, Vec3>();
    for (const { p, on } of mines) for (const c of on) if (!by.has(c)) by.set(c, p.pos);
    const went = new Map(this.rewind(by).map((r) => [r.c, r]));
    for (const { p, on } of mines) {
      const mine = on.flatMap((c) => (by.get(c) === p.pos && went.get(c)) || []);
      const none = mine.filter((r) => !r.to).map((r) => r.c.slot);
      this.pendingEvents.push({ e: 'rewind', s: this.shotSlot(p), p: tuple(p.pos), t: mine.flatMap((r) => (r.to ? [[r.c.slot, tuple(r.from), tuple(r.to)] as [number, Tuple3, Tuple3]] : [])), ...(none.length ? { none } : {}) });
    }
  }

  /** Somebody holds a Rewind Mine that nothing on the map gives (a class, a loadout, a restored match): the memory starts now. */
  private rewindHeld(): boolean {
    for (const c of this.actors()) if (c.throwable !== null && THROWABLE_DEFS[c.throwable.kind].projectile.rewind) return true;
    return false;
  }

  /** One more Rewind Mine down than its layer may have: their oldest is taken up, quietly. By the person, not the slot. */
  private takeUpOldest(p: Projectile): void {
    const own = this.projectiles.filter((q) => q.stuck && q.spec.rewind && q.by === p.by);
    if (own.length > p.spec.rewind!.each) this.projectiles.splice(this.projectiles.indexOf(own[0]!), 1);
  }

  private stepProjectiles(): void {
    const keep: Projectile[] = [];
    const tripped: { p: Projectile; on: Combatant[] }[] = [];
    const laid: Projectile[] = [];
    const went = this.physics.structureVersion !== this.stuckVersion;
    if (went) {
      this.stuckVersion = this.physics.structureVersion;
      if (this.projectiles.some((p) => p.in)) this.physics.commit();
    }
    for (const p of this.projectiles) {
      if (p.ember) {
        if (this.emberFalls(p)) keep.push(p);
        continue;
      }
      const spec = p.spec;
      p.age++;
      if (went && this.loosened(p)) this.dropStuck(p);
      // Whose rules it goes by (`by`: who it strikes, trips on, hurts and how), and its shooter while still here
      // (`owner`: credit, ammo back, steering). Not whoever has their slot now (audit A3 / BT04-P).
      const by = this.firedBy(p);
      const owner = this.here(by) ? by : null;
      if (p.stuckTo !== undefined) {
        // Riding on a player until the fuse runs out (it stays where they fell if they die, or where they were if they left).
        const host = p.stuckTo;
        if (host.alive && this.here(host)) p.pos = add(host.move.pos, p.stuckOffset!);
        if (--p.ticksLeft <= 0) this.explode(p, p.pos);
        else keep.push(p);
        continue;
      }
      if (p.stuck && spec.retrievable) {
        if (this.retrieve(p)) continue;
        // Lying unclaimed too long: back to whoever threw it.
        if (--p.ticksLeft <= 0) {
          const w = owner?.weapons.get(weaponCode(getWeapon(p.weapon)));
          if (w) w.mag = Math.min(w.def.magazine, w.mag + 1);
          continue;
        }
        keep.push(p);
        continue;
      }
      if (p.stuck && p.popped) {
        // Shot (popMine): a mine goes off, a Gravity Inverter or a Rewind Mine breaks.
        if (spec.float) this.pendingEvents.push({ e: 'float', s: owner ? p.owner : -1, p: tuple(p.pos), t: [], n: 0, h: 0, pop: 1 });
        else if (spec.rewind) this.pendingEvents.push({ e: 'rewind', s: this.shotSlot(p), p: tuple(p.pos), t: [], pop: 1 });
        else this.explode(p, p.pos);
        continue;
      }
      if (p.stuck) {
        // Switched off by an EMP: nothing sets it off, and its time stands still, until it is armed again.
        if (this.tick < (p.offUntil ?? 0)) {
          keep.push(p);
          continue;
        }
        // An armed mine waits for an enemy (or its fuse).
        const armed = this.tick >= (p.armAt ?? 0);
        if (spec.float) {
          // A Gravity Inverter: an enemy it can lift stepping on it once armed. (Its side walks over it.)
          if (armed && this.actors().some((c) => standsOn(p, c.move.pos) && this.hostile(by, c) && this.liftable(c))) {
            this.lift(p, by);
            continue;
          }
          if (--p.ticksLeft > 0) keep.push(p);
          // Its time up, in a set that has it look once more (Chaos): an enemy anywhere it would lift sets it off; else it just goes.
          else if (p.lastLook && armed && this.actors().some((c) => this.inLift(p, c) && this.hostile(by, c))) this.lift(p, by);
          continue;
        }
        if (spec.rewind) {
          // A Rewind Mine: the same, and not on a zipline (their line would be left behind them).
          const on = armed ? this.actors().filter((c) => c.alive && !c.mount && c.ice === undefined && c.move.zip === undefined && standsOn(p, c.move.pos)) : [];
          if (on.length) tripped.push({ p, on });
          else if (--p.ticksLeft > 0) keep.push(p);
          continue;
        }
        // (Its side's: the one who laid it, gone or on another team since, is no exception: BT04-P.)
        const near = armed && this.actors().some((c) => c.alive && c !== by && this.hostile(by, c) && standsOn(p, c.move.pos));
        if (near || --p.ticksLeft <= 0) {
          this.explode(p, p.pos);
          continue;
        }
        keep.push(p);
        continue;
      }
      if (p.walking) {
        if (this.walk(p, by)) keep.push(p);
        continue;
      }
      if (spec.homing) this.steer(p, by, spec.homing, !!spec.heal);
      if (spec.guided && owner?.alive) this.guide(p, owner, spec.guided.turnRate);
      if (spec.drag) p.vel = scale(p.vel, Math.max(0, 1 - spec.drag * TICK_DT));
      p.vel = { x: p.vel.x, y: p.vel.y - spec.gravity * TICK_DT, z: p.vel.z };
      const delta = scale(p.vel, TICK_DT);
      const len = hypot(delta.x, delta.y, delta.z);
      const dir = scale(delta, 1 / (len || 1));
      this.physics.shotSkip = p.fromMount !== undefined ? (this.mounts[p.fromMount]?.body ?? null) : null;
      const wall = this.physics.raycastNormal(p.pos, dir, len);
      this.physics.shotSkip = null;
      // Through a portal (before whatever wall it is set in): out of its partner, turned with it.
      const gate = this.scenario.portals.length ? portalSegment(this.scenario.portals, p.pos, add(p.pos, delta), this.scenario.portalOn) : null;
      if (gate && (!wall || wall.dist >= gate.t * len - 0.15)) {
        const at = add(p.pos, scale(delta, gate.t));
        const out = portalCarry(gate.a, gate.b, at, p.vel);
        p.pos = out.pos;
        p.vel = out.vel;
        keep.push(p);
        continue;
      }
      // Grenades and rockets fly through breakable glass, shattering it (sim/glass.ts).
      if (len > 0) this.scenario.shootGlass(p.pos, dir, wall?.dist ?? len, owner ? p.owner : null);
      // (and pop the shootable mines it flies into: Match.shootMines)
      if (len > 0) this.shootMines(p.pos, dir, wall?.dist ?? len);
      let hitDist = wall?.dist ?? null;
      let victim: Combatant | null = null;
      // The thrown or launched thing struck a shield's face (a spear, a rocket's own impact: blasts get round it).
      let onShield = false;
      for (const c of this.actors()) {
        // Your own discs never hit you.
        if (!c.alive || (c === by && (p.age < OWNER_GRACE_TICKS || spec.disc))) continue;
        // A healing slime touches only teammates (not its owner); everything else harms only those it can hurt.
        if (spec.heal) {
          if (c === by || this.hostile(by, c)) continue;
        } else if (c !== by && !this.canHurt(by, c)) continue;
        const d = rayTarget(p.pos, dir, this.shotBody(c), len, PROJECTILE_THICKNESS);
        if (d !== null && d <= len && (hitDist === null || d < hitDist)) {
          hitDist = d;
          victim = c;
          onShield = lastHit.zone === SHIELD_ZONE;
        }
      }
      if (hitDist !== null) {
        const at = add(p.pos, scale(dir, Math.max(0, hitDist - 0.05)));
        // (Before the damage: whether it met armour, for the shooter's marker.)
        const struck = victim && victim !== by && spec.impactDamage ? { shield: onShield, armor: this.armouredFor(victim, by) } : undefined;
        if (victim && spec.retrievable) {
          // A spear: through them, then it drops at their feet for someone to pick up.
          this.landEvent(p, at, victim, false, struck);
          if (spec.impactDamage) this.damage(victim, spec.impactDamage, by, p.weapon, false, onShield);
          const down = this.physics.raycastHit({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 4);
          p.pos = { x: at.x, y: down ? at.y + 0.2 - down.dist + 0.1 : victim.move.pos.y + 0.1, z: at.z };
          p.vel = { x: 0, y: 0, z: 0 };
          p.stuck = true;
          keep.push(p);
          continue;
        }
        if (victim && spec.sticky === 'any') {
          // Sticks to the player it hits and rides along until it goes off.
          if (spec.impactDamage) this.damage(victim, spec.impactDamage, by, p.weapon, false, onShield);
          if (spec.status) this.applyStatus(victim, spec.status, by, p.weapon);
          p.stuckTo = victim;
          // On the body itself, not out on the hit shapes' margin (HITBOX_MARGIN): at most a quarter metre from its middle.
          const ox = at.x - victim.move.pos.x;
          const oz = at.z - victim.move.pos.z;
          const in_ = Math.min(1, (0.25 * victim.size) / Math.max(1e-6, Math.hypot(ox, oz)));
          p.stuckOffset = { x: ox * in_, y: Math.min(PLAYER.height, Math.max(0.3, at.y - victim.move.pos.y)), z: oz * in_ };
          keep.push(p);
          continue;
        }
        if (!victim && wall && spec.walker && wall.normal.y > 0.6) {
          // Landed: off it goes, the way it was thrown.
          const h = hypot(p.vel.x, p.vel.z);
          p.heading = h > 0.1 ? { x: p.vel.x / h, y: 0, z: p.vel.z / h } : { x: Math.sin(by.yaw), y: 0, z: Math.cos(by.yaw) };
          p.pos = add(at, scale(wall.normal, 0.05));
          p.vel = { x: 0, y: 0, z: 0 };
          p.walking = true;
          p.hopIn = 0;
          keep.push(p);
          continue;
        }
        let broke = false;
        // What sticks or bounces and has no blast of its own (bolts, nails, flak, a thrown spear) hurts what it strikes as a
        // bullet does (fireBullets): armour, materials and all. Once, at its first strike.
        if (!victim && wall && spec.impactDamage && !spec.splashRadius && (spec.sticky || spec.bounce !== undefined) && !p.bounces) {
          const on = add(p.pos, scale(dir, wall.dist));
          const raw = this.boosted(by, spec.impactDamage);
          const share = MATERIAL_BALLISTICS[this.materialAt(wall.handle, on)].destruction;
          if (!this.damageMountBody(wall.handle, raw, owner, 'bullet', p.weapon) && share > 0) this.scenario.damageBody(wall.handle, raw * share, owner ? p.owner : null, { at: on, dir });
          if (spec.sticky) {
            this.physics.commit();
            broke = !this.physics.raycastHit(p.pos, dir, wall.dist + 0.1);
          }
        }
        if (!victim && wall && spec.sticky) {
          this.landEvent(p, at, null);
          p.pos = add(at, scale(wall.normal, 0.06));
          // (Its own strike broke the thing it would stick in: onto the ground beneath.)
          if (broke) this.dropStuck(p);
          else if (!spec.splashRadius && !spec.mine) p.in = { handle: wall.handle, dir: scale(wall.normal, -1) };
          p.stuck = true;
          keep.push(p);
          continue;
        }
        if (!victim && wall && spec.mine) {
          // Mines stick to whatever they land on and arm shortly after.
          p.pos = add(at, scale(wall.normal, 0.06));
          p.stuck = true;
          p.armAt = this.tick + Math.round(spec.mine.armSeconds * TICK_RATE);
          keep.push(p);
          if (spec.rewind) laid.push(p);
          continue;
        }
        if (!victim && wall && spec.bounce !== undefined) {
          // Reflect off the surface, losing speed; keep the fuse running.
          const n = wall.normal;
          const vn = p.vel.x * n.x + p.vel.y * n.y + p.vel.z * n.z;
          this.landEvent(p, at, null, true);
          // A grenade (anything bouncing but a disc, which rings on its own) knocking on the surface: heard by everyone
          // (sound pass 2), only for a real knock, not a roll.
          if (!spec.disc && -vn >= BOUNCE_SOUND_SPEED) this.pendingEvents.push({ e: 'bounce', s: owner ? p.owner : -1, w: p.weapon, p: tuple(at), n: Math.round(-vn * 10) / 10 });
          p.vel = scale({ x: p.vel.x - 2 * vn * n.x, y: p.vel.y - 2 * vn * n.y, z: p.vel.z - 2 * vn * n.z }, spec.bounce);
          p.pos = add(at, scale(n, 0.05));
          p.bounces = (p.bounces ?? 0) + 1;
          if (spec.disc?.split && p.bounces === 1) {
            // A splitting disc: two more fly off either side of the bounce.
            const plain = { ...spec, disc: { push: spec.disc.push, lift: spec.disc.lift } };
            for (const v of splitVelocities(p.vel)) this.projectiles.push({ id: this.nextProjectileId++, owner: p.owner, by: p.by, side: p.side, spec: plain, weapon: p.weapon, pos: { ...p.pos }, vel: v, ticksLeft: p.ticksLeft, age: p.age, bounces: 1, extra: true });
          }
          if (--p.ticksLeft <= 0 || (spec.maxBounces !== undefined && p.bounces > spec.maxBounces)) this.explode(p, p.pos);
          else keep.push(p);
          continue;
        }
        if (victim && spec.heal) {
          const n = Math.min(spec.heal, victim.maxHealth - victim.health);
          victim.health += n;
          if (owner) this.pendingEvents.push({ e: 'heal', s: owner.slot, t: victim.slot, n });
          this.landEvent(p, at, victim);
          this.explode(p, at);
          continue;
        }
        if (victim && spec.disc) {
          this.landEvent(p, at, victim);
          this.discHit(victim, p, dir);
          this.explode(p, at);
          continue;
        }
        if (victim && spec.impactDamage) this.damage(victim, spec.impactDamage, by, p.weapon, false, onShield);
        // A lightning bolt (the Stormvolt): it leaps on from the player it struck (not from a shield).
        // (Thrown things fly under their throwable's id, not a weapon's: only a weapon's bolt can chain.)
        const bolt = victim && owner && !onShield && spec.impactDamage ? CORE_WEAPONS[p.weapon] : undefined;
        if (bolt?.chain && victim && owner) this.chainLightning(owner, bolt, victim.slot, at, spec.impactDamage, true);
        // (The shot: the tick it left the gun, the same for every shard of one blast.)
        if (victim && spec.status) this.applyStatus(victim, spec.status, by, p.weapon, this.tick - p.age);
        if (victim && spec.pull && owner && !onShield) this.startReel(victim, owner, p.weapon);
        if (!victim && wall && spec.impactDamage && !this.damageMountBody(wall.handle, spec.impactDamage, owner ?? null, 'blast', p.weapon)) this.scenario.damageBody(wall.handle, spec.impactDamage, owner ? p.owner : null);
        this.landEvent(p, at, victim, false, struck);
        this.explode(p, at);
        continue;
      }
      p.pos = add(p.pos, delta);
      if (--p.ticksLeft <= 0 || p.pos.y < this.killY) {
        this.explode(p, p.pos);
        continue;
      }
      keep.push(p);
    }
    this.projectiles = keep;
    for (const p of laid) this.takeUpOldest(p);
    if (tripped.length) this.sendBack(tripped);
    // (After the whole list, so nothing hangs on which of a burst and a mine comes first in it.)
    for (const b of this.pulses.splice(0)) this.pulse(b.p, b.at);
    if (keep.length > RESOURCE_BUDGETS.activeProjectiles) this.capProjectiles();
  }

  /** Over the projectile budget: the oldest bots' and NPCs' projectiles go first, then the oldest of all (no blast). */
  private capProjectiles(): void {
    let excess = this.projectiles.length - RESOURCE_BUDGETS.activeProjectiles;
    this.budgetWarning('projectiles', `over ${RESOURCE_BUDGETS.activeProjectiles} projectiles in flight: the oldest are removed`);
    const human = (p: Projectile) => p.by.kind === 'human';
    const drop = new Set<Projectile>();
    for (const pass of [false, true]) {
      for (const p of this.projectiles) {
        if (excess <= 0) break;
        if (drop.has(p) || (!pass && human(p))) continue;
        drop.add(p);
        excess--;
      }
    }
    this.projectiles = this.projectiles.filter((p) => !drop.has(p));
  }

  /** Runtime budget warnings (map/budgets.ts), logged once per kind and match. */
  private readonly budgetWarned = new Set<string>();
  budgetWarning(kind: string, text: string): void {
    if (this.budgetWarned.has(kind)) return;
    this.budgetWarned.add(kind);
    console.warn(`[map budget] ${this.map.metadata.name}: ${text}`);
  }

  // ---------------------------------------------------------------- bullets (GUNPLAY_SPEC §3-6, §8, §38)

  /**
   * Fire conventional bullets (weapons with a ballistic spec).
   *
   * Lag compensation is designed together with travel (spec §38). The first
   * NEAR_INSTANT_M metres are a ray resolved in this tick against the world
   * as the shooter saw it (their view tick), so close range is instant and
   * fair. The bullet then "catches up" the ticks the input spent on its way
   * to the server, one tick of flight per recorded tick, against those
   * rewound positions; after that it flies against the live world. A shooter
   * therefore leads only for the bullet's travel time, never for latency, and
   * nobody is ever rewound further than MAX_REWIND_TICKS. Bots and NPCs have
   * no latency: their bullets fly against the live world from the start.
   */
  private fireBullets(shooter: Combatant, def: Trigger, gp: Gunplay, eye: Vec3, aim: Vec3, spread: number, viewTick: number, viewTargets: ShotTargets): void {
    const bal = gp.ballistic!;
    const phys = bulletPhysics(bal, this.rules);
    const lag = shooter.kind === 'human' && viewTick > 0 ? Math.max(0, Math.min(MAX_REWIND_TICKS, this.tick - viewTick)) : 0;
    // Targets as the shooter saw them k ticks after their view tick (k = lag is now), built once per shot.
    const byTick: ShotTargets[] = [viewTargets];
    const seen = (k: number): ShotTargets => (byTick[k] ??= lag > 0 ? this.targetsFor(shooter, this.tick - lag + k) : viewTargets);
    const to: Tuple3[] = [];
    const hits: (number | null)[] = [];
    const zones: number[] = [];
    const flying: number[] = [];
    const marks: Tuple3[] = [];
    const ends: BulletEnd[] = [];
    let armored = false;
    for (let p = 0; p < Math.max(1, def.pellets); p++) {
      const dir = this.roundDir(shooter, def, aim, spread, p);
      const b: Bullet = { owner: shooter.slot, by: shooter, side: shooter.faction, trig: def, origin: eye, pos: { ...eye }, vel: scale(dir, phys.speed), gravity: phys.gravity, drag: phys.drag, travelled: 0, age: 0, energy: bal.energy, scale: 1, ref: phys.speed, seg: phys.speed, pens: 0, rics: 0, marks: [], born: this.tick, ...(shooter.kind === 'human' ? { q: shooter.lastSeq } : {}) };
      // Near range: one straight ray, no time taken.
      const near = add(eye, scale(dir, Math.min(NEAR_INSTANT_M, def.range)));
      b.pos = near;
      let end = this.bulletSegment(b, eye, near, seen(0));
      // Then this tick's flight, or (for a human) the ticks the shot spent reaching the server,
      // each against the world as the shooter saw it then.
      for (let k = 1; !end && k <= Math.max(1, lag); k++) end = this.flyTick(b, seen(k));
      marks.push(...b.marks);
      b.marks = [];
      if (end) {
        to.push(tuple(end.at));
        hits.push(end.victim?.slot ?? null);
        zones.push(end.zone);
        if (end.victim && this.armouredFor(end.victim, shooter)) armored = true;
        ends.push(end);
      } else {
        // Still flying: clients draw it on from here; its landing comes as an `impact` event.
        to.push(tuple(b.pos));
        hits.push(null);
        zones.push(0);
        flying.push(p);
        this.bullets.push(b);
      }
    }
    this.pendingEvents.push({
      e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to, hit: hits,
      ...(zones.some((z) => z) ? { z: zones } : {}),
      v: Math.round(phys.speed), g: r3(phys.gravity),
      ...(flying.length ? { fl: flying } : {}),
      ...(armored ? { ar: 1 as const } : {}),
      ...(marks.length ? { pn: marks } : {}),
      ...(def.off ? { off: 1 as const } : {}),
      ...this.shotSeq(shooter),
    });
    for (const end of ends) this.bulletHit(shooter, def, end);
  }

  /** Bullets in flight: one tick each (sub-stepped), against the live world. */
  private stepBullets(): void {
    if (!this.bullets.length) return;
    const keep: Bullet[] = [];
    // Who each bullet can hit, built once per side for the pass (nobody moves during it): in a
    // big fight hundreds of rounds are in the air from dozens of shooters on two sides. A side shares one list only
    // while its rounds pass its own (friendly fire off: the same enemies for all of them). With friendly fire on, or
    // no teams, who a round can hit depends on who fired it (everyone but its own shooter, and never an NPC's
    // teammate), so each shooter has their own: a teammate's round in the air first must not lend its list, which
    // leaves that teammate out, to a round fired through them (audit A3 / BT04: shot order chose who was hit).
    const perShooter = (this.rules.friendlyFire ?? 'off') !== 'off';
    const targets = new Map<Combatant | string, ShotTargets>();
    for (const b of this.bullets) {
      if (b.born === this.tick) {
        keep.push(b);
        continue;
      }
      const by = this.firedBy(b);
      const key = perShooter || by.faction === null ? by : by.faction;
      let list = targets.get(key);
      if (!list) targets.set(key, (list = this.targetsFor(by, 0)));
      const end = this.flyTick(b, list);
      if (!end) {
        keep.push(b);
        continue;
      }
      // A round whose shooter has left (or changed team) lands for nobody (audit A3 / BT04): no kill, streak, hit or
      // marker for whoever has their slot now, so the event names no shooter (-1, as a trap's shot does) and no input
      // of theirs. What it does to whom it strikes is still by its shooter's rules (firedBy).
      const owner = this.here(by) ? by : null;
      this.pendingEvents.push({
        e: 'impact', s: owner ? b.owner : -1, w: b.trig.id, from: tuple(b.origin), to: tuple(end.at), hit: end.victim?.slot ?? null,
        ...(end.zone ? { z: end.zone } : {}),
        ...(end.victim && this.armouredFor(end.victim, by) ? { ar: 1 as const } : {}),
        ...(b.marks.length ? { pn: b.marks } : {}),
        ...(end.gone ? { gone: 1 as const } : {}),
        ...(owner && b.q !== undefined ? { q: b.q } : {}),
      });
      this.bulletHit(by, b.trig, end);
    }
    this.bullets = keep;
  }

  /** One tick of flight (BULLET_SUBSTEPS segments). Returns where it ended, or null while it flies on. */
  private flyTick(b: Bullet, targets: ShotTargets): BulletEnd | null {
    const dt = TICK_DT / BULLET_SUBSTEPS;
    for (let i = 0; i < BULLET_SUBSTEPS; i++) {
      b.seg = hypot(b.vel.x, b.vel.y, b.vel.z);
      const seg = flyBullet(b, b.gravity, b.drag, dt);
      b.age += dt;
      const end = this.bulletSegment(b, seg.from, seg.to, targets);
      if (end) return end;
      if (b.travelled >= b.trig.range || b.age >= BULLET_LIFETIME || b.pos.y < this.killY) return { at: { ...b.pos }, victim: null, zone: 0, damage: 0, dir: normalize(b.vel), gone: true };
    }
    return null;
  }

  /**
   * Test the straight piece of flight a → c against players and the world.
   * Returns the bullet's end when it stops (a body, or a surface it can't get
   * through). Otherwise the bullet is moved on: to c, or out of the far side
   * of a surface it went through (energy-based penetration, spec §8), or off a
   * surface it glanced off (rare, bounded ricochets).
   */
  private bulletSegment(b: Bullet, a: Vec3, c: Vec3, targets: ShotTargets): BulletEnd | null {
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const dz = c.z - a.z;
    const len = hypot(dx, dy, dz);
    if (len < 1e-6) return null;
    const u = { x: dx / len, y: dy / len, z: dz / len };
    const wall = this.physics.raycastNormal(a, u, len);
    let best = wall?.dist ?? Infinity;
    let victim: ShotTargets[number] | null = null;
    let zone: HitZone = 0;
    // Only bodies near the segment are worth the capsule test.
    const mx = (a.x + c.x) / 2;
    const mz = (a.z + c.z) / 2;
    const reach = len / 2 + 2;
    for (const t of targets) {
      if (Math.abs(t.feet.x - mx) > reach || Math.abs(t.feet.z - mz) > reach || (t.who && !t.who.alive)) continue;
      const d = rayTarget(a, u, t, Math.min(len, best));
      if (d !== null && d <= len && d < best) {
        best = d;
        victim = t;
        zone = lastHit.zone;
      }
    }
    if (!victim && wall && wall.dist < len) {
      // Into an open vehicle's hull: its riders are exposed (openHull); the round goes on to one inside it.
      const open = this.openHull(wall.handle, a, u, len);
      if (open) {
        let inBest = Math.min(len, open.beyond);
        for (const t of targets) {
          if (!open.riders.includes(t.slot) || (t.who && !t.who.alive)) continue;
          const d = rayTarget(a, u, t, inBest);
          if (d !== null && d < inBest) {
            inBest = best = d;
            victim = t;
            zone = lastHit.zone;
          }
        }
      }
    }
    // Water soaks up energy on the way to whatever is hit (spec §8): a pistol round dies in a metre of it,
    // a rifle round comes out the far side slower and weaker.
    const wet = this.liquids.length ? waterSpan(this.liquids, a, u, Math.min(len, best)) : null;
    if (wet) {
      const left = penetrate(b.energy, 'water', wet.length);
      if (left === null) {
        const stop = wet.enter + Math.max(0, b.energy - PENETRATION_MIN_ENERGY) / MATERIAL_BALLISTICS.water.resist;
        return { at: add(a, scale(u, stop)), victim: null, zone: 0, damage: 0, dir: u };
      }
      const kept = left / b.energy;
      b.energy = left;
      this.slowBullet(b, Math.sqrt(kept));
      b.scale *= kept;
    }
    // Breakable glass before whatever stops it shatters, and the round goes on a little weaker (GLASS.passDamage).
    const panes = this.scenario.shootGlass(a, u, Math.min(best, len), this.here(b.by) ? b.owner : null);
    this.shootMines(a, u, Math.min(best, len));
    if (panes) {
      b.scale *= GLASS.passDamage ** panes;
      b.energy = Math.max(PENETRATION_MIN_ENERGY, b.energy - penetrationLoss('glass', GLASS.thickness) * panes);
    }
    if (victim) {
      const at = add(a, scale(u, best));
      const gp = this.gunplayFor(b.by, getWeapon(b.trig.id));
      const damage = b.trig.damage * this.zoneScale(gp, zone) * this.bulletFalloff(b, gp, best, len) * b.scale;
      return { at, victim: this.actor(victim.slot) ?? null, zone, damage, dir: u };
    }
    if (wall) {
      const at = add(a, scale(u, wall.dist));
      const mat = this.materialAt(wall.handle, at);
      const spec = MATERIAL_BALLISTICS[mat];
      // The round hurts what it strikes: vehicles, turrets and sandbags as any shot does; doors, crates and
      // glass by their material (glass shatters, concrete barely chips).
      const owner = this.here(b.by) ? b.by : null;
      const raw = this.boosted(b.by, b.trig.damage * b.scale);
      const wgp = this.gunplayFor(b.by, getWeapon(b.trig.id));
      this.noteTargetHit(owner, wall.handle, raw * this.bulletFalloff(b, wgp, wall.dist, len), at, wgp);
      if (!this.damageMountBody(wall.handle, raw, owner, 'bullet', b.trig.id) && spec.destruction > 0) this.scenario.damageBody(wall.handle, raw * spec.destruction, owner ? b.owner : null, { at, dir: u });
      // Ricochet: only grazing hits on hard surfaces, at most once, and the round comes off weakened.
      const n = wall.normal;
      const grazing = Math.asin(Math.min(1, Math.abs(u.x * n.x + u.y * n.y + u.z * n.z)));
      if (b.rics < MAX_RICOCHETS && spec.ricochet > 0 && grazing < RICOCHET_MAX_ANGLE && ricochets(mat, grazing, this.rng())) {
        const vn = b.vel.x * n.x + b.vel.y * n.y + b.vel.z * n.z;
        b.vel = { x: b.vel.x - 2 * vn * n.x, y: b.vel.y - 2 * vn * n.y, z: b.vel.z - 2 * vn * n.z };
        this.slowBullet(b, 0.6);
        b.pos = add(at, scale(n, 0.02));
        b.scale *= 0.5;
        b.energy *= 0.4;
        b.rics++;
        b.travelled += wall.dist;
        b.marks.push(tuple(at));
        return null;
      }
      // Penetration: energy against what is in the way, how thick it is.
      if (b.pens < MAX_PENETRATIONS && this.rules.ballistics !== 'arcade' && this.combat.wallPenetration) {
        const exit = this.exitPoint(at, u);
        if (exit) {
          const thick = distance(at, exit);
          // (A skin takes as much out of a round as the wall it stands for: WorldBox.thick.)
          const left = penetrate(b.energy, mat, Math.max(thick, this.physics.boxAt(wall.handle)?.thick ?? 0));
          if (left !== null) {
            const kept = left / b.energy;
            b.energy = left;
            this.slowBullet(b, Math.sqrt(kept));
            b.scale *= kept;
            b.pens++;
            b.travelled += wall.dist + thick;
            b.pos = add(exit, scale(u, 0.01));
            b.marks.push(tuple(at));
            return null;
          }
        }
      }
      return { at, victim: null, zone: 0, damage: 0, dir: u };
    }
    b.travelled += len;
    return null;
  }

  /** A bullet slowed by what it passed (penetration, water, a ricochet): its damage takes that share through `scale`, so the speed reference goes down with it. */
  private slowBullet(b: Bullet, k: number): void {
    b.vel = scale(b.vel, k);
    b.ref *= k;
    b.seg *= k;
  }

  /**
   * Damage multiple of a bullet striking `at` metres along the segment it is flying (`len` long): by its speed at the
   * strike over its muzzle speed under Standard and Advanced ballistics, by distance flown under Arcade (impactFalloff).
   */
  private bulletFalloff(b: Bullet, gp: Gunplay, at: number, len: number): number {
    const end = hypot(b.vel.x, b.vel.y, b.vel.z);
    const speed = b.seg + (end - b.seg) * Math.min(1, Math.max(0, at / Math.max(len, 1e-6)));
    return impactFalloff(gp, this.rules, b.travelled + at, b.ref > 0 ? speed / b.ref : 1);
  }

  /** Where a ray entering a surface at `at` comes out (null: thicker than a metre or so, or solid all the way). */
  private exitPoint(at: Vec3, u: Vec3): Vec3 | null {
    const probe = 1.2;
    const start = add(at, scale(u, probe));
    // (From inside a prop's box the round counts as still in it: a prop too thick to probe through stays solid.)
    const back = this.physics.raycastHitFromInside(start, scale(u, -1), probe - 0.005);
    if (!back || back.dist <= 0.001) return null;
    return add(start, scale(u, -back.dist));
  }

  /** What a collider is made of, ballistically (gunplay.ts); `at`, where it was struck, picks the terrain's ground. */
  private materialAt(handle: number, at?: Vec3): BallisticMaterial {
    const mount = this.mountBodies.get(handle);
    if (mount) {
      const surface = mount.def.armour?.surface;
      return surface ? (SURFACE_TYPES[surface as keyof typeof SURFACE_TYPES]?.ballistic ?? 'metal') : 'metal';
    }
    const cv = this.covers.find((c) => c.bodies.some((b) => b.handle === handle));
    // (A planted shield is armour plate and glass: nothing goes through it.)
    // (Foam stops rounds as sandbags do.)
    if (cv) return cv.owner !== undefined ? 'armor' : 'soil';
    const i = this.scenario.bodies.entityAt(handle);
    if (i !== undefined) {
      // Bulletproof glass (shots only ever strike that kind: breakable panes are shot through).
      if (glassAt(this.map, i)) return 'armor';
      const e = this.map.entities[i];
      return e ? entityMaterial(e) : 'concrete';
    }
    // Environment shapes (trunks, limbs, boulders, cliffs) are made of their species' surface.
    const env = this.physics.shapeAt(handle);
    if (env) return SURFACE_TYPES[env.surface].ballistic;
    const box = this.physics.boxAt(handle);
    if (!box) {
      // The terrain: the ground under the hit, as the client draws it (fxMap terrainSurfaceAt), by its ballistic class.
      const terrain = this.map.terrain;
      if (terrain && at && this.physics.isTerrain(handle)) return surfaceMaterial(groundAt(terrain, at.x, at.z) ?? groundBase(terrain));
      return 'concrete';
    }
    if (box.kind === 'prop') {
      // A prop's box, or a facade piece's collision (map/geometry.ts packFacadeBoxes: its own material).
      const e = this.entityById(box.sourceId);
      return e ? entityMaterial(e) : box.surface ? surfaceMaterial(box.surface.material) : 'wood';
    }
    // Free blocks and Style Pack pieces carry their own material; tile structure is structural.
    return box.surface ? surfaceMaterial(box.surface.material) : 'concrete';
  }

  private entityIds?: Map<string, MapDocument['entities'][number]>;
  private entityById(id: string): MapDocument['entities'][number] | undefined {
    this.entityIds ??= new Map(this.map.entities.map((e) => [e.id, e]));
    return this.entityIds.get(id);
  }

  /** A bullet struck someone: damage, status and push. */
  private bulletHit(shooter: Combatant | null, def: Trigger, end: BulletEnd): void {
    const victim = end.victim;
    if (!victim) return;
    const shielded = end.zone === SHIELD_ZONE;
    this.damage(victim, end.damage, shooter, def.id, end.zone === 1 && headshotsCount(this.combat), shielded);
    if (def.status) this.applyStatus(victim, def.status, shooter, def.id);
    this.stagger(victim, shooter, this.powerOf(def.id), end.dir, (end.damage * (shielded ? this.shieldKeep(victim) : 1)) / Math.max(1, def.damage * Math.max(1, def.pellets)));
    if (def.knockback && !this.spared(victim, shooter)) this.push(victim, end.dir, def.knockback * (end.damage / Math.max(1, def.damage)));
  }

  /** A lying spear or disc goes to the first living player close by who has a throw of it to spare. */
  private retrieve(p: Projectile): boolean {
    const code = weaponCode(getWeapon(p.weapon));
    const disc = !!p.spec.disc;
    // A disc that just knocked someone over drops at their feet: not theirs at once.
    if (this.tick < (p.armAt ?? 0)) return false;
    for (const c of this.actors()) {
      if (!c.alive || distance(c.move.pos, p.pos) > RETRIEVE_REACH) continue;
      const w = c.weapons.get(code);
      if (!w || w.mag >= w.def.magazine) continue;
      w.mag++;
      if (c.current !== code) this.switchTo(c, code);
      this.pendingEvents.push({ e: 'pickup', s: c.slot, id: `${disc ? 'disc' : 'spear'}_${p.id}`, item: lyingItem(p)?.id ?? 'core.weapon_spear' });
      return true;
    }
    return false;
  }

  /**
   * A projectile with no blast of its own landed at `at` (on `victim`, or a surface): the clients draw its impact
   * (protocol `land`). Blasts, fields, cover and boxes are drawn as what they become instead.
   */
  private landEvent(p: Projectile, at: Vec3, victim: Combatant | null, bounce = false, struck?: { shield: boolean; armor: boolean }): void {
    const spec = p.spec;
    if (spec.splashRadius > 0 || spec.zone || spec.cover || spec.ammoBox || spec.cluster || spec.airstrike || spec.ignites) return;
    this.pendingEvents.push({ e: 'land', s: this.shotSlot(p), w: p.weapon, v: PROJECTILE_VISUALS.indexOf(spec.visual), from: tuple(p.pos), to: tuple(at), hit: victim?.slot ?? null, ...(bounce ? { b: 1 as const } : {}), ...(struck ? { z: struck.shield ? SHIELD_ZONE : (0 as const), ...(struck.armor && !struck.shield ? { ar: 1 as const } : {}), n: this.tick - p.age } : {}) });
  }

  /** Whether projectile `p`'s splash at `at` goes out as an `explode` event: blasts always, a stream's small splashes thinned. */
  private splashSent(p: Projectile, at: Vec3): boolean {
    if (this.opts.splashNet === false || !smallSplash(p.weapon, p.spec.splashRadius, weaponById)) return true;
    return this.splashThin.take(p.owner, p.weapon, at, (this.tick * 1000) / TICK_RATE);
  }

  /**
   * Whether a Gravity Inverter can lift `c`: on foot (no vehicle, ice or zipline), not under spawn protection, and not in
   * the air from another or only just down from one.
   */
  private liftable(c: Combatant): boolean {
    return c.alive && !c.mount && c.ice === undefined && c.move.zip === undefined && this.tick >= (c.liftFrom ?? 0) && !this.shielded(c);
  }

  /** Whether the Gravity Inverter `p` going off now would lift `c`: in its square, on its level or the one above or below. */
  private inLift(p: Projectile, c: Combatant): boolean {
    const half = p.spec.float!.across / 2;
    const at = c.move.pos;
    return Math.abs(at.x - p.pos.x) <= half && Math.abs(at.z - p.pos.z) <= half && Math.abs(at.y - p.pos.y) < LIFT_LEVELS && this.liftable(c);
  }

  /**
   * A Gravity Inverter of `by`'s goes off (stepProjectiles): everybody in the square of `float.across` m round it, square to
   * the map, on its level, the one above and the one below (LIFT_LEVELS), whoever laid it and their side too; walls and
   * floors don't shield them (owner, 2026-12-27). Each floats up for `float.seconds` to about `float.height`
   * (MoveEnv `float`; jump and sprint masked in applyInputs), then drops.
   */
  private lift(p: Projectile, by: Combatant): void {
    const f = p.spec.float!;
    const total = Math.round(f.seconds * TICK_RATE);
    const on = this.actors().filter((c) => this.inLift(p, c));
    for (const c of on) {
      c.float = { t: 0, total, height: f.height };
      c.lifted = { by, side: p.side, until: this.tick + total + LIFT_LOST };
      c.liftFrom = c.lifted.until;
      // Off the ground now: no step-down snapping them back onto it.
      c.move = { ...c.move, grounded: false };
    }
    this.pendingEvents.push({ e: 'float', s: this.shotSlot(p), p: tuple(p.pos), t: on.map((c) => c.slot), n: total, h: f.height });
  }

  /**
   * A planted shootable mine hit by a round or a thrown thing (spec `shootable`): a mine that goes off goes off (its
   * blast credited to whoever laid it), a Gravity Inverter just breaks: on the next step of the projectiles.
   */
  /** Planted mines once armed, as hazard boxes for the bots (runBots): the reach that sets each off. */
  /** How a fall ends on this map, for the bots (BotWorldView.fall). */
  private get fallView(): { killY: number; gravity: number; damage: boolean } {
    return (this.fallViewCache ??= { killY: this.killY, gravity: this.phys.gravity, damage: this.phys.fallDamage });
  }
  private fallViewCache: { killY: number; gravity: number; damage: boolean } | undefined;

  /** The wails (blasts of force winding up) bot `c` hears: an enemy's, within 15 m. */
  private wailsFor(c: Combatant): WailView[] | undefined {
    let out: WailView[] | undefined;
    for (const w of this.wails) {
      const by = this.actor(w.by);
      if (!by || by === c || !this.hostile(by, c) || horizontalDistance(w.pos, c.move.pos) > 15) continue;
      (out ??= []).push(w);
    }
    return out;
  }

  /** Armed mines that hurt (the Proximity Mine; none that lifts or sends back), with the reach that sets them off as a box (Gravity Inverters: minesFor). */
  private armedMines(): ArmedMine[] {
    const out: ArmedMine[] = [];
    for (const p of this.projectiles) {
      const r = p.spec.mine?.triggerRadius;
      if (!p.stuck || r === undefined || p.popped || underfoot(p.spec) || this.tick < (p.armAt ?? 0)) continue;
      out.push({ id: p.id, pos: p.pos, reach: r, blast: p.spec.splashRadius, by: this.firedBy(p), min: { x: p.pos.x - r, y: p.pos.y - 1, z: p.pos.z - r }, max: { x: p.pos.x + r, y: p.pos.y + 2, z: p.pos.z + r } });
    }
    return out;
  }

  /** Those of `armed` that go off for `c`: not its own, nor its side's (a mine stays with the side it was laid for). */
  private minesAgainst(c: Combatant, armed: ArmedMine[]): ArmedMine[] {
    return armed.filter((m) => m.by !== c && this.hostile(m.by, c));
  }

  /**
   * Which places are on an armed mine for `c` (SpawnChoice.mined), by the rule that sets it off (stepProjectiles): a
   * Rewind Mine for anyone, a Gravity Inverter or a Proximity Mine for whoever its side fights. Undefined with none about.
   */
  private minedFor(c: Combatant): ((feet: Vec3) => boolean) | undefined {
    const live = this.projectiles.filter((p) => p.stuck && !p.popped && p.stuckTo === undefined && p.spec.mine && this.tick >= (p.armAt ?? 0) && (p.spec.rewind || (this.firedBy(p) !== c && this.hostile(this.firedBy(p), c))));
    return live.length ? (feet) => live.some((p) => standsOn(p, feet)) : undefined;
  }

  /** Gravity Inverters and Rewind Mines planted and not yet gone off or popped (armed or still arming), for the bots' views (minesFor). */
  private plantedMines(): Projectile[] {
    const out: Projectile[] = [];
    for (const p of this.projectiles) if (p.stuck && !p.popped && p.stuckTo === undefined && p.spec.mine && underfoot(p.spec)) out.push(p);
    return out;
  }

  /**
   * Bot `c`'s view of the planted mines: where, how near sets each off, whether it's armed, and whether it is its own
   * side's (its own, or a teammate's: not someone it fights). The brain steps round its side's armed ones and an
   * enemy's once it has seen it; an enemy's that can be shot it may pop (BotBrain.mineAhead).
   */
  private minesFor(c: Combatant, planted: readonly Projectile[]): MineView[] {
    return planted.map((p) => {
      // The side it was laid for, whoever has its layer's slot now (BT04-P).
      const by = this.firedBy(p);
      const ours = by === c || !this.hostile(by, c);
      return {
        id: p.id,
        pos: p.pos,
        // (Its own side's Inverter never goes off for it: no reach at all, not even its own body's width, so it walks over.)
        reach: ours && p.spec.float ? -PLAYER.radius : p.spec.mine!.triggerRadius,
        armed: this.tick >= (p.armAt ?? 0),
        ours,
        shootable: !!p.spec.shootable,
        lifts: !!p.spec.float,
        ...(p.spec.rewind ? { rewinds: true, own: by === c } : {}),
      };
    });
  }

  /**
   * A round or a thrown thing along `dir` from `origin`, `dist` m: the planted shootable mines it passes within
   * MINE_HIT_RADIUS of pop (popMine). Rounds go on (a mine is small: it doesn't stop them).
   */
  private shootMines(origin: Vec3, dir: Vec3, dist: number): void {
    if (!(dist > 0)) return;
    for (const p of this.projectiles) {
      if (!p.stuck || p.popped || !p.spec.shootable) continue;
      const ox = p.pos.x - origin.x;
      const oy = p.pos.y + MINE_HIT_LIFT - origin.y;
      const oz = p.pos.z - origin.z;
      const t = ox * dir.x + oy * dir.y + oz * dir.z;
      if (t < 0 || t > dist + MINE_HIT_RADIUS) continue;
      const dx = ox - dir.x * t;
      const dy = oy - dir.y * t;
      const dz = oz - dir.z * t;
      if (dx * dx + dy * dy + dz * dz <= MINE_HIT_RADIUS * MINE_HIT_RADIUS) this.popMine(p);
    }
  }

  /**
   * Fire from a loose burst too high for its patch to settle (spawnZone's reach) falls: a flame drops straight down from there,
   * seen on its way (it flies as a flare looks), and lays the patch, its full time still to burn, on the first floor it comes to,
   * however deep. What was stuck to a wall, a ceiling or a player keeps its patch where it is (owner, 2026-12-29;
   * docs/perf/2026-12-28-fire-in-air). On its way it touches nothing and nobody. It counts among the zones' limit.
   */
  private fireFalls(p: Projectile, at: Vec3): boolean {
    const { zone, gravity } = p.spec;
    if (zone?.kind !== 'fire' || p.stuck || p.stuckTo || this.floorUnder(at)) return false;
    const falling = this.projectiles.filter((q) => q.ember && q.ticksLeft > 0);
    if (falling.length + this.zones.length >= MAX_ZONES) {
      if (this.zones.length) this.zones.shift();
      // (Gone at its next step: the list may be being walked now.)
      else falling[0]!.ticksLeft = 0;
    }
    const spec: ProjectileSpec = { speed: 0, gravity, fuseSeconds: EMBER_SECONDS, splashRadius: 0, splashDamage: 0, splashEdgeDamage: 0, selfDamageScale: 0, visual: 'flare', zone };
    this.projectiles.push({ id: this.nextProjectileId++, owner: p.owner, by: p.by, side: p.side, spec, weapon: p.weapon, pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: Math.round(EMBER_SECONDS * TICK_RATE), age: OWNER_GRACE_TICKS, ember: true });
    return true;
  }

  /** A falling flame's tick (fireFalls): on to the floor below, where it lays its patch; false once it is gone (out, over a void). */
  private emberFalls(p: Projectile): boolean {
    if (p.ticksLeft-- <= 0 || p.pos.y < this.killY) return false;
    const vy = p.vel.y - p.spec.gravity * TICK_DT;
    const drop = -vy * TICK_DT;
    // (From a little above, as a patch looks for its floor: a lift coming up past it catches it.)
    const floor = this.physics.raycastHit({ x: p.pos.x, y: p.pos.y + 0.3, z: p.pos.z }, { x: 0, y: -1, z: 0 }, drop + 0.3);
    if (floor) {
      this.spawnZone(p.spec.zone!, { x: p.pos.x, y: p.pos.y + 0.3 - floor.dist, z: p.pos.z }, p, p.weapon);
      return false;
    }
    p.vel = { x: 0, y: vy, z: 0 };
    p.pos = { x: p.pos.x, y: p.pos.y - drop, z: p.pos.z };
    return true;
  }

  /** The floor a patch laid at `at` settles on: how far under it, or null when none is within reach. */
  private floorUnder(at: Vec3): { dist: number } | null {
    return this.physics.raycastHit({ x: at.x, y: at.y + 0.3, z: at.z }, { x: 0, y: -1, z: 0 }, 8);
  }

  private popMine(p: Projectile): void {
    // (Marked, and acted on in stepProjectiles: this may run while that walks the list.)
    p.popped = true;
  }

  private explode(p: Projectile, at: Vec3): void {
    const spec = p.spec;
    const by = this.firedBy(p);
    const owner = this.here(by) ? by : null;
    if (spec.disc) {
      // Its flight is over: the disc drops to the ground there for anyone to pick up, like ammo (extras just
      // vanish). Over the void it goes back to its thrower, and so does one left lying (stepProjectiles).
      if (p.extra) return;
      const down = this.physics.raycastHit({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, DISC_DROP_REACH);
      if (!down) {
        const w = owner?.weapons.get(weaponCode(getWeapon(p.weapon)));
        if (w) w.mag = Math.min(w.def.magazine, w.mag + 1);
        return;
      }
      this.projectiles.push({ ...p, id: this.nextProjectileId++, muzzle: false, spec: { ...spec, retrievable: true }, pos: { x: at.x, y: at.y + 0.2 - down.dist + 0.1, z: at.z }, vel: { x: 0, y: 0, z: 0 }, stuck: true, ticksLeft: Math.round(DISC_LIE_SECONDS * TICK_RATE), armAt: this.tick + Math.round(DISC_PICKUP_DELAY * TICK_RATE) });
      return;
    }
    // A stream's small splash close behind the last one sent for its shooter isn't sent (the clients would draw none for
    // it: sim/smallSplash.ts); the bots still hear the stream by the ones sent. Its damage, status, zone and fire are as
    // ever, below.
    if (spec.splashRadius > 0 && this.splashSent(p, at)) this.pendingEvents.push({ e: 'explode', s: owner ? p.owner : -1, p: tuple(at), r: spec.splashRadius, w: p.weapon });
    if (spec.splashRadius > 0) this.splash(at, spec.splashRadius, spec.splashDamage, spec.splashEdgeDamage, by, p.weapon, spec.selfDamageScale, blastKnockback(spec), spec.status);
    // Flames, flares and real explosions set oil alight.
    if (spec.ignites || spec.splashDamage >= 30) this.ignite(at, Math.max(1, spec.splashRadius));
    if (spec.zone && !this.fireFalls(p, at)) this.spawnZone(spec.zone, at, p, p.weapon);
    if (spec.cluster) {
      // Bomblets thrown out and up all round.
      for (let i = 0; i < spec.cluster.count; i++) {
        const a = ((i + this.rng() * 0.6) / spec.cluster.count) * Math.PI * 2;
        const up = 0.55 + this.rng() * 0.35;
        const out = Math.sqrt(1 - up * up);
        this.spawnProjectile(p, spec.cluster.spec, p.weapon, { x: at.x, y: at.y + 0.2, z: at.z }, scale({ x: Math.cos(a) * out, y: up, z: Math.sin(a) * out }, spec.cluster.speed));
      }
    }
    if (spec.airstrike) {
      // Bombs in a line along the thrower's facing, falling from high above the marker.
      const yaw = by.yaw;
      const f = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
      const n = spec.airstrike.count;
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * spec.airstrike.spacing;
        this.spawnProjectile(p, spec.airstrike.bomb, p.weapon, { x: at.x + f.x * off, y: at.y + spec.airstrike.height + i * 1.5, z: at.z + f.z * off }, { x: 0, y: -8, z: 0 });
      }
      this.pendingEvents.push({ e: 'msg', text: 'Airstrike inbound!', secs: 3 });
    }
    if (spec.emp) this.pulses.push({ p, at });
    if (spec.cover) this.deployCover(p, at, spec.cover);
    if (spec.ammoBox) this.deployBox(p, at);
  }

  /** EMP bursts of this tick's projectiles, done once all of them have moved (stepProjectiles). */
  private readonly pulses: { p: Projectile; at: Vec3 }[] = [];

  /**
   * An EMP bursts at `at` (sim/emp.ts). In its reach and in its sight, on whichever side: vehicles and turrets stop,
   * planted mines switch off and then arm again for their full time. Bodies take its damage by the usual rules, and an
   * enemy loses their display, somebody shut in a sealed vehicle with it too (nothing else reaches them). It is no
   * blast: `splash` isn't used, so vehicles, cover, breakables and barrels are unhurt. Each time is set anew, never added to.
   */
  private pulse(p: Projectile, at: Vec3): void {
    const e = p.spec.emp!;
    const by = this.firedBy(p);
    const ticks = (seconds: number) => Math.round(seconds * TICK_RATE);
    const caught = new Set<MountRt>();
    for (const m of this.mounts) {
      // (The transport plane carries everybody's start: not touched.)
      if (!m.alive || m.route || !this.empReaches(m, at, e.radius)) continue;
      caught.add(m);
      m.offUntil = this.tick + ticks(m.def.kind === 'vehicle' ? e.vehicle : e.turret);
      // An arc turret's wind-up or lock is lost.
      if (m.arc) {
        m.arc.target = null;
        m.arc.charge = m.arc.lockTicks = 0;
      }
    }
    const mines: number[] = [];
    for (const o of this.projectiles) {
      if (!o.stuck || o.popped || o.stuckTo !== undefined || !o.spec.mine || distance(at, o.pos) > e.radius) continue;
      // (Seen at the mine, or just over it: a bump in the ground hides nothing.)
      if (!this.physics.lineOfSight(at, o.pos) && !this.physics.lineOfSight(at, { x: o.pos.x, y: o.pos.y + 0.3, z: o.pos.z })) continue;
      o.offUntil = o.armAt = this.tick + ticks(e.mine) + ticks(o.spec.mine.armSeconds);
      mines.push(o.id);
    }
    const hit: Combatant[] = [];
    for (const c of this.actors()) {
      if (!c.alive) continue;
      const m = c.mount ? this.mounts[c.mount.index] : undefined;
      // Shut in, they are caught with their vehicle; else where they are, their own vehicle hiding nobody.
      if (this.sheltered(c) ? caught.has(m!) : distance(at, chest(c.move.pos)) <= e.radius && this.physics.lineOfSight(at, chest(c.move.pos), m?.body)) hit.push(c);
    }
    this.pendingEvents.push({ e: 'emp', s: this.shotSlot(p), p: tuple(at), r: e.radius, m: [...caught].map((m) => m.index), n: mines });
    for (const c of hit) {
      // (Spawn protection keeps the display as it keeps their health; asked first, as the damage may end more than that.)
      const jams = this.hostile(by, c) && !this.shielded(c);
      this.damage(c, c === by ? e.damage * p.spec.selfDamageScale : e.damage, by, p.weapon, false, this.blastOnShield(c, at), at);
      if (jams && c.alive) c.emp = this.tick + ticks(e.display);
    }
  }

  /** Whether an EMP at `at` reaches a mount (as near as a blast counts it: splash) and sees it: its middle or its nearest side, itself in nobody's way. */
  private empReaches(m: MountRt, at: Vec3, radius: number): boolean {
    const mid = { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z };
    if (distance(at, mid) - Math.min(m.def.half[0], m.def.half[2]) > radius) return false;
    return this.physics.lineOfSight(at, mid, m.body) || this.physics.lineOfSight(at, nearestOnHull(at, mid, m.yaw, m.def.half), m.body);
  }

  /** Whether an EMP keeps this mount off in this tick. */
  private stopped(m: MountRt): boolean {
    return m.offUntil !== undefined && this.tick <= m.offUntil;
  }

  /** What EMPs had off runs again, mines armed, and every display is whole: a round is over, or a new one begins. */
  private powerBack(): void {
    for (const m of this.mounts) m.offUntil = undefined;
    for (const p of this.projectiles) {
      if (this.tick < (p.offUntil ?? 0)) p.armAt = this.tick;
      p.offUntil = undefined;
    }
    for (const c of this.actors()) c.emp = undefined;
  }

  /**
   * A sandbag wall, or a weapon's own cover (the Barrier Foam Cannon's), on the ground where it landed, square to the
   * thrower; nothing when someone stands in the way: the bag, or the charge, comes back.
   */
  private deployCover(p: Projectile, at: Vec3, cover: NonNullable<ProjectileSpec['cover']>): void {
    const owner = this.shooterHere(p);
    const gun = cover.each ? weaponCode(getWeapon(p.weapon)) : 0;
    const yaw = owner?.yaw ?? Math.atan2(p.vel.x, p.vel.z);
    // Back off a wall it struck so the bags sit in front of it.
    const back = { x: -Math.sin(yaw) * 0.35, z: -Math.cos(yaw) * 0.35 };
    const from = { x: at.x + back.x, y: at.y + 0.4, z: at.z + back.z };
    const down = this.physics.raycastHit(from, { x: 0, y: -1, z: 0 }, 6);
    // (Sandbags thrown over an edge are gone; a gun's charge comes back.)
    if (!down || (gun && !this.standsStill(down.handle))) return gun ? this.coverBack(owner, gun) : undefined;
    const pos = { x: from.x, y: from.y - down.dist, z: from.z };
    const half = { x: cover.half[0], y: cover.half[1], z: cover.half[2] };
    const reach = hypot(half.x, half.z) + PLAYER.radius;
    const over = (q: Vec3) => hypot(q.x - pos.x, q.z - pos.z) < reach && q.y < pos.y + half.y * 2 && q.y + PLAYER.height > pos.y;
    if (this.actors().some((c) => c.alive && over(c.move.pos))) return this.coverBack(owner, gun);
    // Never on a start point: whoever starts there would stand in it.
    if (gun && this.spawnPoints.some((sp) => over(sp.pos))) return this.coverBack(owner, gun);
    const body = this.physics.createBox({ x: pos.x, y: pos.y + half.y, z: pos.z }, half, yaw);
    this.physics.commit();
    this.covers.push({ id: this.nextCoverId++, kind: gun, ...(gun ? { by: p.by } : {}), pos, yaw, half, health: cover.health, max: cover.health, bodies: [body] });
    // One more than a player may have standing: their own oldest goes, before the limit everybody shares.
    if (cover.each) {
      const own = this.covers.filter((c) => c.by === p.by && c.kind === gun);
      if (own.length > cover.each) this.removeCover(own[0]!);
    }
    if (this.covers.length > MAX_COVERS) this.removeCover(this.covers[0]!);
  }

  /** Ground a gun's cover may set on: not a vehicle or a gun, what a mover carries, other cover or an ammo box. */
  private standsStill(handle: number): boolean {
    if (this.mountBodies.has(handle) || this.covers.some((c) => c.bodies.some((b) => b.handle === handle)) || this.boxes.some((b) => b.body?.handle === handle)) return false;
    const i = this.scenario.bodies.entityAt(handle);
    return i === undefined || !this.scenario.movers.defs.some((m) => m.blocks.some((b) => b.i === i));
  }

  /** Cover that couldn't set: the bag, or the charge of the gun `gun` (held or not), back to whoever threw or shot it. */
  private coverBack(owner: Combatant | null, gun: number): void {
    if (!owner?.alive) return;
    if (gun) {
      const w = owner.weapons.get(gun);
      if (w) w.mag = Math.min(w.def.magazine, w.mag + 1);
    } else if (classCarries(owner.cls, 'sandbag') && (!owner.throwable || owner.throwable.kind === 'sandbag')) owner.throwable = { kind: 'sandbag', count: Math.min(THROWABLE_DEFS.sandbag.max, (owner.throwable?.count ?? 0) + 1) };
  }

  /**
   * Plant the shield in hand as cover (docs/GUNPLAY_SPEC.md, "A planted shield"): Reload with a `deploy` weapon in hand
   * sets it down on the ground in front, square to your facing, and it leaves your hands (the next weapon comes up). Not
   * in the air, seated, on a zipline, while it comes up, with nothing else to hold, or where it won't stand (a wall in
   * the way, no ground near your feet, someone standing there). True: planted.
   */
  private plantShield(c: Combatant, held: WeaponState): boolean {
    const deploy = held.def.deploy;
    if (!deploy || !c.alive || c.mount || c.move.zip !== undefined || !c.move.grounded || c.raiseTicks > 0 || c.weapons.size < 2) return false;
    const yaw = c.yaw;
    const f = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const ext = deployExtent(deploy.boxes);
    const half = { x: ext.halfX, y: ext.height / 2, z: ext.halfZ };
    const feet = c.move.pos;
    // In front, clear of the body; drawn in nearer when a wall is close (across its whole width, low and at the wings'
    // height), never into the body.
    const near = PLAYER.radius + half.z + 0.08;
    let reach = PLANT_REACH;
    for (const side of [-1, -0.5, 0, 0.5, 1]) {
      for (const up of [0.5, Math.min(ext.lowest, 1) * 0.9]) {
        const o = { x: feet.x + f.z * side * half.x, y: feet.y + up, z: feet.z - f.x * side * half.x };
        const hit = this.physics.raycastHit(o, f, reach + half.z + 0.05);
        if (hit) reach = Math.min(reach, hit.dist - half.z - 0.05);
      }
    }
    if (reach < near) return false;
    const at = { x: feet.x + f.x * reach, y: feet.y + 0.4, z: feet.z + f.z * reach };
    const down = this.physics.raycastHit(at, { x: 0, y: -1, z: 0 }, 1.2);
    if (!down) return false;
    const pos = { x: at.x, y: at.y - down.dist, z: at.z };
    if (Math.abs(pos.y - feet.y) > 0.45) return false;
    const parts = deployBoxes(deploy.boxes, pos, yaw);
    // Ground under every part (not over a ledge's edge).
    for (const p of parts) {
      const g = this.physics.raycastHit({ x: p.centre.x, y: pos.y + 0.4, z: p.centre.z }, { x: 0, y: -1, z: 0 }, 1.2);
      if (!g || Math.abs(pos.y + 0.4 - g.dist - pos.y) > 0.45) return false;
    }
    // Nobody standing where any part would be.
    const sn = Math.sin(yaw), cs = Math.cos(yaw);
    for (const o of this.actors()) {
      if (o === c || !o.alive || o.move.pos.y >= pos.y + ext.height || o.move.pos.y + PLAYER.height <= pos.y) continue;
      const dx = o.move.pos.x - pos.x, dz = o.move.pos.z - pos.z;
      const across = dx * cs - dz * sn, ahead = dx * sn + dz * cs;
      if (deploy.boxes.some((b) => Math.abs(across - b.at[0]) < b.half[0] + PLAYER.radius && Math.abs(ahead - b.at[1]) < b.half[2] + PLAYER.radius && o.move.pos.y < pos.y + b.half[1] * 2)) return false;
    }
    const code = weaponCode(held.def);
    // One each: an earlier one of yours (from a life before) goes.
    for (const old of this.covers.filter((cv) => cv.owner === c.slot && cv.kind === code)) this.removeCover(old);
    const bodies = parts.map((p) => this.physics.createBox(p.centre, p.half, yaw));
    this.physics.commit();
    const health = deploy.health * clamp(held.wear ?? 1, 0.05, 1);
    const id = this.nextCoverId++;
    this.covers.push({ id, kind: code, owner: c.slot, pos, yaw, half, health, max: deploy.health, bodies });
    if (this.covers.length > MAX_COVERS) this.removeCover(this.covers[0]!);
    c.weapons.delete(code);
    // The best other weapon comes up (the highest slot: a gun before a blade).
    let next: WeaponState | null = null;
    for (const w of c.weapons.values()) if (!next || w.def.slot > next.def.slot) next = w;
    if (next) this.switchTo(c, weaponCode(next.def));
    this.pendingEvents.push({ e: 'plant', s: c.slot, c: id, on: 1 });
    return true;
  }

  /** Use beside your own planted shield: it comes back to your hands with the health it kept. True: taken. */
  private takeShield(c: Combatant): boolean {
    if (!c.alive || c.mount) return false;
    const p = c.move.pos;
    const cv = this.covers.find((v) => v.owner === c.slot && hypot(v.pos.x - p.x, v.pos.z - p.z) < TAKE_REACH && Math.abs(v.pos.y - p.y) < 1.2);
    const def = cv && weaponByCode(cv.kind);
    if (!cv || !def || c.weapons.has(cv.kind)) return false;
    c.weapons.set(cv.kind, { def, mag: 0, reserve: 0, alt: 0, ...(cv.health < cv.max ? { wear: cv.health / cv.max } : {}) });
    this.pendingEvents.push({ e: 'plant', s: c.slot, c: cv.id, on: 0 });
    this.removeCover(cv);
    this.switchTo(c, cv.kind);
    return true;
  }

  private removeCover(cv: Cover): void {
    this.covers = this.covers.filter((c) => c !== cv);
    for (const b of cv.bodies) this.physics.removeCollider(b);
    this.physics.commit();
  }

  private damageCover(cv: Cover, amount: number): void {
    cv.health -= amount;
    if (cv.health > 0) return;
    this.removeCover(cv);
  }

  /**
   * Hook the surface you're aiming at and get yanked toward it: the launch is
   * aimed a little above the hook (gravity pulls the arc down) and capped so
   * a long throw doesn't fling you through the far wall.
   */
  private fireGrapple(shooter: Combatant, eye: Vec3, aim: Vec3, def: { id: string; range: number }, speed: number): void {
    const dist = this.physics.raycastWorld(eye, aim, def.range);
    if (dist === null || dist < 1.5) {
      this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to: [tuple(add(eye, scale(aim, dist ?? def.range)))], hit: [null] });
      return;
    }
    const hook = add(eye, scale(aim, dist));
    const feet = shooter.move.pos;
    const to = { x: hook.x - feet.x, y: hook.y - feet.y - 0.6, z: hook.z - feet.z };
    const flat = hypot(to.x, to.z);
    const t = Math.max(0.25, hypot(flat, to.y) / speed);
    const h = flat || 1;
    const along = Math.min(speed, flat / t);
    shooter.move = {
      ...shooter.move,
      vx: (to.x / h) * along,
      vz: (to.z / h) * along,
      velY: Math.min(speed * 1.1, Math.max(4, to.y / t + PLAYER.gravity * t * 0.5)),
      grounded: false,
    };
    this.pendingEvents.push({ e: 'shot', s: shooter.slot, w: def.id, from: tuple(eye), to: [tuple(hook)], hit: [null] });
  }

  /** Heal the hurt teammate you're aiming at within reach, or else yourself. */
  private useMedkit(shooter: Combatant, eye: Vec3, aim: Vec3, amount: number, range: number): void {
    const target = this.medkitTarget(shooter, eye, aim, range);
    if (!target) return;
    const n = Math.min(amount, target.maxHealth - target.health);
    target.health += n;
    this.pendingEvents.push({ e: 'heal', s: shooter.slot, t: target.slot, n });
  }

  /** Whom a heal tool works on: the hurt teammate you're aiming at within reach, or else yourself when hurt; null: nobody. */
  private medkitTarget(shooter: Combatant, eye: Vec3, aim: Vec3, range: number): Combatant | null {
    let best: Combatant | null = null;
    let bestD = range;
    for (const c of this.actors()) {
      if (c === shooter || !c.alive || this.hostile(shooter, c) || c.health >= c.maxHealth) continue;
      const d = rayCapsule(eye, aim, c.move.pos, PLAYER.radius * c.size + 0.3, bodyHeightOf(c.move, c.size));
      if (d !== null && d <= bestD) {
        best = c;
        bestD = d;
      }
    }
    return best ?? (shooter.health < shooter.maxHealth ? shooter : null);
  }

  // ---------------------------------------------------------------- hold to use (sim/holdUse.ts)

  /** One tick of `c`'s hold: in reach and held it goes on; done, it gives; otherwise it stops and says why. */
  private stepHoldUse(c: Combatant, input: PlayerInput): void {
    const h = c.hold!;
    const heal = h.kind === 'heal';
    const held = (input.buttons & (heal ? BUTTON_FIRE : BUTTON_USE_HOLD)) !== 0;
    const fired = (input.buttons & (BUTTON_FIRE | BUTTON_ALT | BUTTON_THROW | BUTTON_MELEE)) !== 0;
    const result = stepHold(h, this.tick, { held, inReach: !c.mount && c.alive && this.holdInReach(c, h), fired, weapon: c.current, hurtAt: c.hurtAt });
    if (result === null) return;
    c.hold = undefined;
    if (result !== 'done') {
      // Out of stock or the target gone reads as "nothing left there", not as having moved.
      const why: HoldCancel = result === 'moved' && !c.mount && c.alive && !this.holdSourceStands(h) ? 'gone' : result;
      this.pendingEvents.push({ e: 'hold', s: c.slot, k: HOLD_KINDS.indexOf(h.kind), x: why });
      return;
    }
    if (heal) {
      const t = this.slots[h.target!] ?? this.npcs.get(h.target!);
      const amount = (getWeapon(weaponByCode(h.weapon)?.id ?? '').heal ?? 0) * HOLD_HEAL_SCALE;
      if (!t || !t.alive || amount <= 0) return;
      const n = Math.min(amount, t.maxHealth - t.health);
      t.health += n;
      this.pendingEvents.push({ e: 'heal', s: c.slot, t: t.slot, n });
      return;
    }
    if (h.box !== undefined) {
      const b = this.boxes.find((x) => x.id === h.box);
      if (b) this.giveFromBox(c, b);
    } else if (h.mount !== undefined) {
      const m = this.mounts.find((x) => x.index === h.mount);
      if (m) this.giveFromMount(c, m);
    }
  }

  /** Whatever a hold works on still stands (the box, the vehicle with stock, the target alive and hurt). */
  private holdSourceStands(h: HoldUse): boolean {
    if (h.kind === 'heal') {
      const t = this.slots[h.target!] ?? this.npcs.get(h.target!);
      return !!t && t.alive && t.health < t.maxHealth;
    }
    if (h.box !== undefined) return this.boxes.some((b) => b.id === h.box && b.body && b.uses > 0);
    const m = h.mount !== undefined ? this.mounts.find((x) => x.index === h.mount) : undefined;
    return !!m && m.alive && m.supply > 0;
  }

  /** Still in reach of what the hold works on (and it still stands). */
  private holdInReach(c: Combatant, h: HoldUse): boolean {
    if (!this.holdSourceStands(h)) return false;
    if (h.kind === 'heal') {
      const t = (this.slots[h.target!] ?? this.npcs.get(h.target!))!;
      if (t === c) return true;
      const range = (weaponByCode(h.weapon)?.range ?? 3) + HOLD_HEAL_SLACK;
      return hypot(t.move.pos.x - c.move.pos.x, t.move.pos.z - c.move.pos.z) <= range && Math.abs(t.move.pos.y - c.move.pos.y) <= range;
    }
    if (h.box !== undefined) {
      const b = this.boxes.find((x) => x.id === h.box)!;
      return Math.abs(c.move.pos.y - b.pos.y) <= 1.6 && horizontalDistance(c.move.pos, b.pos) <= AMMO_BOX_REACH;
    }
    const m = this.mounts.find((x) => x.index === h.mount)!;
    return resupplyReach(m.def.resupply!, m.pos, m.yaw, c.move.pos) !== null;
  }

  /**
   * What projectile `from` spawns (bomblets, an airstrike's bombs): its shooter's, on its side. (A slot: one made now
   * by whoever is in it, on their side: tests and the e2e flows' harness.)
   */
  private spawnProjectile(from: Projectile | number, spec: ProjectileSpec, weapon: string, pos: Vec3, vel: Vec3): void {
    const made = typeof from === 'number' ? this.actor(from) : undefined;
    const src = made ? { owner: made.slot, by: made, side: made.faction } : typeof from === 'number' ? null : from;
    if (!src) return;
    this.projectiles.push({ id: this.nextProjectileId++, owner: src.owner, by: src.by, side: src.side, spec, weapon, pos, vel, ticksLeft: Math.round(spec.fuseSeconds * TICK_RATE), age: OWNER_GRACE_TICKS });
  }

  /**
   * Laser-guided rockets turn toward whatever their shooter's crosshair is on. From the eye, where they left it, the world
   * behind an enemy is enough: the way there goes through them. From a third-person camera it would pass beside them, so
   * there the enemy counts too.
   */
  private guide(p: Projectile, owner: Combatant, turnRate: number): void {
    const eye = this.eyeOf(owner);
    const look = viewDirection(owner.yaw, owner.pitch);
    let from = this.sightOf(owner);
    let far = this.physics.raycastWorld(from, look, 300) ?? 300;
    if (owner.thirdPerson && !owner.mount) {
      for (const t of this.targetsFor(owner, 0, true)) far = Math.min(far, rayTarget(from, look, t, far) ?? far);
      // Beside or behind you, where only the camera sees it (a post you pass): along your own view, as a round goes (thirdPersonAim).
      if (dot(sub(from, eye), look) + far < 0.5) {
        from = eye;
        far = this.physics.raycastWorld(eye, look, 300) ?? 300;
      }
    }
    const target = add(from, scale(look, far));
    const to = sub(target, p.pos);
    const d = hypot(to.x, to.y, to.z);
    if (d < 0.5) return;
    const speed = hypot(p.vel.x, p.vel.y, p.vel.z) || 1;
    const k = Math.min(1, turnRate * TICK_DT);
    p.vel = scale(normalize(add(scale(p.vel, (1 - k) / speed), scale(to, k / d))), speed);
  }

  /**
   * A walker's step on the ground: forward at its pace, falling when the ground
   * drops away, hopping at low obstacles and turning at walls. Bursts on an enemy
   * (or when the fuse runs out). Returns whether it is still going.
   */
  private walk(p: Projectile, owner: Combatant | null): boolean {
    const spec = p.spec;
    const speed = spec.walker!.speed;
    if (--p.ticksLeft <= 0 || p.pos.y < this.killY) {
      this.explode(p, p.pos);
      return false;
    }
    for (const c of this.actors()) {
      if (!c.alive || (owner && c === owner) || (owner && !this.hostile(owner, c))) continue;
      if (horizontalDistance(c.move.pos, p.pos) < 0.9 && Math.abs(c.move.pos.y + 0.6 - p.pos.y) < 1.4) {
        this.explode(p, p.pos);
        return false;
      }
    }
    let h = p.heading!;
    if (p.hopIn) p.hopIn--;
    const ahead = this.physics.raycastWorld({ x: p.pos.x, y: p.pos.y + 0.3, z: p.pos.z }, h, 0.5);
    if (ahead !== null) {
      // Something in the way: hop it if it's low, otherwise turn.
      const high = this.physics.raycastWorld({ x: p.pos.x, y: p.pos.y + 1.3, z: p.pos.z }, h, 0.6);
      if (high === null && !p.hopIn && p.vel.y === 0) {
        p.vel = { x: 0, y: 6, z: 0 };
        p.hopIn = 30;
      } else if (p.vel.y === 0) {
        h = p.heading = { x: h.z, y: 0, z: -h.x };
      }
    }
    let vy = p.vel.y - spec.gravity * TICK_DT;
    const next = { x: p.pos.x + h.x * speed * TICK_DT, y: p.pos.y + vy * TICK_DT, z: p.pos.z + h.z * speed * TICK_DT };
    if (this.physics.raycastWorld({ x: next.x, y: next.y + 0.3, z: next.z }, h, 0.2) !== null) {
      next.x = p.pos.x;
      next.z = p.pos.z;
    }
    const ground = vy <= 0 ? this.physics.raycastWorld({ x: next.x, y: p.pos.y + 0.3, z: next.z }, { x: 0, y: -1, z: 0 }, 0.3 + Math.max(0.05, -vy * TICK_DT)) : null;
    if (ground !== null) {
      next.y = p.pos.y + 0.3 - ground;
      vy = 0;
    }
    p.vel = { x: 0, y: vy, z: 0 };
    p.pos = next;
    return true;
  }

  /** Swarm missiles turn toward the nearest enemy ahead of them that they can see. */
  /** Turn a homing shot toward the nearest enemy ahead (a healing one: the nearest hurt teammate). */
  private steer(p: Projectile, owner: Combatant, homing: NonNullable<ProjectileSpec['homing']>, friendly = false): void {
    const speed = hypot(p.vel.x, p.vel.y, p.vel.z) || 1;
    const fwd = scale(p.vel, 1 / speed);
    let best: Vec3 | null = null;
    let bestD = homing.range;
    for (const c of this.actors()) {
      if (!c.alive || c === owner || this.hostile(owner, c) !== !friendly || (friendly && c.health >= c.maxHealth)) continue;
      const to = sub(chest(c.move.pos), p.pos);
      const d = hypot(to.x, to.y, to.z);
      if (d > bestD || dot(to, fwd) < d * 0.3) continue;
      if (!this.sees(p.pos, chest(c.move.pos))) continue;
      best = scale(to, 1 / d);
      bestD = d;
    }
    if (!best) return;
    const k = Math.min(1, homing.turnRate * TICK_DT);
    p.vel = scale(normalize(add(scale(fwd, 1 - k), scale(best, k))), speed);
  }

  // ---------------------------------------------------------------- turrets, sentries and vehicles

  private addMount(index: number, def: MountDef, pos: Vec3, yaw: number, faction: string | null, respawnSeconds: number | null, floats = false): void {
    const half = { x: def.half[0], y: def.half[1], z: def.half[2] };
    const body = this.physics.createBox({ x: pos.x, y: pos.y + half.y, z: pos.z }, half, yaw);
    const probe = def.vehicle ? this.physics.createVehicleProbe(Math.min(half.x, half.z) * 0.95) : null;
    const lowProbe = def.vehicle && !def.vehicle.fly ? this.physics.createLowVehicleProbe(Math.min(half.x, half.z) * 0.95, half.y * 2) : null;
    const m: MountRt = {
      index,
      def,
      home: { pos: { ...pos }, yaw },
      pos: { ...pos },
      yaw,
      velY: 0,
      speed: 0,
      push: { x: 0, z: 0 },
      aimYaw: yaw,
      aimPitch: 0,
      health: def.health,
      alive: true,
      respawnAt: 0,
      respawnTicks: Math.round((respawnSeconds ?? def.respawnSeconds) * TICK_RATE),
      supply: def.resupply?.uses ?? 0,
      seats: def.seats.map(() => null),
      guns: def.seats.map((seat) => (seat.weapon ? { def: getWeapon(seat.weapon), mag: 0, reserve: 0, alt: 0, heat: 0, ...(seat.ammo ? { shells: seat.ammo.start ?? seat.ammo.max, shellTicks: 0 } : {}) } : null)),
      ammoGuns: def.seats.some((seat) => !!seat.weapon && !!seat.ammo),
      body,
      probe,
      lowProbe,
      low: false,
      faction,
      drive: { forward: 0, right: 0 },
      slide: 0,
      airborne: false,
      floats,
      afloat: false,
      cooldown: 0,
      lastHitBy: null,
      runOver: new Map(),
      burning: false,
      wreckUntil: 0,
      vel: { x: 0, z: 0 },
      rammed: new Map(),
      stall: 0,
      climbAssist: 0,
      assistFrom: null,
    };
    const setup = suspensionOf(def);
    if (setup) {
      m.suspSetup = setup;
      m.susp = newSuspension(setup);
    }
    // Rigid driving where the vehicle has it on (or the match asks for it: MatchOptions.drive); not afloat.
    const rigid = rigidOf(def);
    const drive = this.opts.drive;
    if (rigid && !floats && (drive === 'rigid' || drive === 'own' || (drive !== 'classic' && def.vehicle?.rigid?.on))) {
      m.rigidSetup = rigid;
      m.rigid = newRigid(rigid, pos, yaw);
      m.rigidSeen = { pos: m.pos, yaw, speed: 0 };
      // Driving physics 4: the hull a Rapier body (owner, 2026-11-16: 1a, straight to the default); `?drive=own` keeps
      // driving physics 3's own hull contacts and sweep, to compare.
      if (drive === 'own') m.chassisProbe = this.physics.createChassisProbe(rigid.probeR, rigid.probeHalf);
      else m.chassisBody = this.physics.createChassisBody(rigid.hullPoints, rigid.hullBorder, rigid.com, [1 / rigid.invI[0], 1 / rigid.invI[1], 1 / rigid.invI[2]], rigid.hullFriction);
    }
    this.mounts.push(m);
    this.mountBodies.set(body.handle, m);
  }

  private seatOf(c: Combatant): SeatDef | null {
    if (!c.mount) return null;
    return this.mounts[c.mount.index]?.def.seats[c.mount.seat] ?? null;
  }

  /**
   * A shot that struck `handle`: when it is an open vehicle's hull (not sealed: MountArmour) with riders, how far the
   * shot could go on through it, and who rides in it. Riders of an open vehicle are exposed: its collision box (the
   * Troop Buggy's is 1.6 m tall over an open tube frame) stands in for the whole body, and a seated rider's chest is
   * inside it, so without this every round aimed at a driver's middle stopped in the box (owner, 2026-11-16: "bots not
   * being able to shoot me ... only me, the driver"). The vehicle is not hurt by a round that hits a rider.
   */
  private openHull(handle: number, from: Vec3, dir: Vec3, maxDist: number): { beyond: number; riders: (number | null)[] } | null {
    const m = this.mountBodies.get(handle);
    if (!m || !m.alive || m.def.kind !== 'vehicle' || sealedMount(m.def) || !m.seats.some((s) => s !== null)) return null;
    const next = this.physics.raycastHitPast(from, dir, maxDist, m.body);
    return { beyond: next?.dist ?? maxDist, riders: m.seats };
  }

  /**
   * The hull of the open vehicle `c` rides in: to bots' eyes it hides nobody aboard and nothing from them, as it stops no
   * round at them (openHull). The box over a Gunship's or an Armored Rover's crew is taller than their eyes: its gunners
   * saw nobody, and no bot saw them. (The jumpers' plane has nobody to look at inside it.)
   */
  private openRide(c: Combatant): MountRt['body'] | undefined {
    const m = c.mount ? this.mounts[c.mount.index] : undefined;
    return m && m.alive && m.def.kind === 'vehicle' && !m.def.airplane && !sealedMount(m.def) ? m.body : undefined;
  }

  /** Aboard a sealed vehicle that still stands (MountArmour.sealed, the Tank): out of reach of everything outside. */
  private sheltered(c: Combatant): boolean {
    if (!c.mount) return false;
    const m = this.mounts[c.mount.index];
    return !!m && m.alive && sealedMount(m.def);
  }

  /** The seat whose gun this rider fires (their own, or the driver's on an empty driverFires seat: mounts.ts firingSeat), or null. */
  private gunSeatOf(c: Combatant): number | null {
    if (!c.mount) return null;
    const m = this.mounts[c.mount.index];
    return m ? firingSeat(m.def, c.mount.seat, (i) => m.seats[i] !== null) : null;
  }

  /**
   * `yaw` kept within seat `seat`'s arc on mount `m` (all round: unchanged). `driver`: for a driver working the
   * seat's gun (driverFires), whose arc may be narrower (SeatDef.driverArc).
   */
  private arcYaw(m: MountRt, seat: number, yaw: number, driver = false): number {
    const s = m.def.seats[seat];
    const arc = driver ? (s?.driverArc ?? s?.arc) : s?.arc;
    if (!s || arc === undefined) return yaw;
    const centre = m.yaw + (s.facing ?? 0);
    const d = Math.atan2(Math.sin(yaw - centre), Math.cos(yaw - centre));
    return centre + Math.max(-arc, Math.min(arc, d));
  }

  /**
   * A turret with a traverse rate (MountDef.turret.traverse): is its barrel on the aim of `c`, who works its gun?
   * True for every other gun. The gun holds its shot until it is (the trigger held, it fires as the barrel arrives),
   * so a round always goes where its gunner is looking.
   */
  private turretOnAim(c: Combatant): boolean {
    const m = c.mount ? this.mounts[c.mount.index] : undefined;
    const t = m?.def.turret;
    if (!m || !t?.traverse) return true;
    const gunSeat = this.gunSeatOf(c);
    if (gunSeat !== t.seat) return true;
    const want = gunSeat === c.mount!.seat ? c.yaw : this.arcYaw(m, gunSeat, c.yaw, true);
    return Math.abs(Math.atan2(Math.sin(want - m.aimYaw), Math.cos(want - m.aimYaw))) <= TURRET_ON_AIM;
  }

  /** Where a seat's occupant stands right now. */
  private seatFeet(m: MountRt, seat: number): Vec3 {
    const o = m.def.seats[seat]!.offset;
    // A rigid vehicle leans, pitches and rolls over: its seats go with it.
    if (m.rigid && m.alive) {
      const d = rotateQ(m.rigid.q, { x: o[0], y: o[1], z: o[2] });
      return { x: m.pos.x + d.x, y: m.pos.y + d.y, z: m.pos.z + d.z };
    }
    // On springs: where the body is, as it is drawn (sim/suspension.ts).
    if (m.susp && m.alive) return mountToWorld({ x: m.pos.x, y: m.pos.y + m.susp.h, z: m.pos.z }, m.yaw, leaned(m.susp, o));
    return mountToWorld(m.pos, m.yaw, o);
  }

  /**
   * A rider's movement state in a seat: on the seat point; sitting (a real seat) takes the crouching eye and height,
   * and so does a rider in a standing place who ducks (`crouch`: Combatant.rideCrouch).
   */
  private seatMove(m: MountRt, seat: number, crouch = false): MoveState {
    const pos = this.seatFeet(m, seat);
    return m.def.seats[seat]!.seated || crouch ? { pos, velY: 0, grounded: true, stance: 1 } : { pos, velY: 0, grounded: true };
  }

  /** Climb into the nearest turret or vehicle in reach with a free seat (driver first, then gunner, then passengers). */
  // ---------------------------------------------------------------- ammo boxes (sim/resupply.ts)

  /** A box standing at `pos` (its ground point), full. Placed ones keep their pickup's id and respawn time. */
  private addBox(kind: AmmoBox['kind'], pos: Vec3, yaw: number, owner: number | null, pickupId?: string, respawnTicks = 0): AmmoBox {
    const spec = kind === 'placed' ? PLACED_BOX : DEPLOYED_BOX;
    const b: AmmoBox = { id: this.nextBoxId++, kind, ...(pickupId ? { pickupId } : {}), pos, yaw, health: spec.health, max: spec.health, uses: spec.uses, maxUses: spec.uses, body: null, owner, until: kind === 'deployed' ? this.tick + Math.round(DEPLOYED_BOX.lifeSeconds * TICK_RATE) : 0, respawnTicks, lastHitBy: null };
    this.standBox(b);
    this.boxes.push(b);
    return b;
  }

  private standBox(b: AmmoBox): void {
    const [hx, hy, hz] = AMMO_BOX_HALF;
    b.body = this.physics.createBox({ x: b.pos.x, y: b.pos.y + hy, z: b.pos.z }, { x: hx, y: hy, z: hz }, b.yaw);
    this.physics.commit();
  }

  /** Emptied, destroyed or expired: its collider goes; a placed one comes back full later, a deployed one is gone. */
  private removeBox(b: AmmoBox): void {
    if (b.body) {
      this.physics.removeCollider(b.body);
      this.physics.commit();
      b.body = null;
    }
    if (b.kind === 'placed') b.until = this.tick + b.respawnTicks;
    else this.boxes = this.boxes.filter((x) => x !== b);
  }

  private damageBox(b: AmmoBox, amount: number, attacker: Combatant | null): void {
    if (!b.body || amount <= 0) return;
    if (attacker) b.lastHitBy = attacker.slot;
    b.health -= amount;
    if (b.health > 0) return;
    // Destroyed: it cooks off, more of it the more it held.
    const share = b.uses / b.maxUses;
    const base = { x: b.pos.x, y: b.pos.y, z: b.pos.z };
    for (const k of cookOff(share, b.id * 7919 + this.seed, TICK_RATE)) this.cookOffs.push({ tick: this.tick + k.tick, at: { x: base.x + k.dx, y: base.y + k.dy, z: base.z + k.dz }, owner: b.lastHitBy });
    this.pendingEvents.push({ e: 'boxcook', p: tuple({ x: base.x, y: base.y + AMMO_BOX_HALF[1], z: base.z }), n: Math.round(share * 10) / 10 });
    b.uses = 0;
    this.removeBox(b);
  }

  /** Deployed boxes expire, placed ones come back, and cook-offs go off. */
  private stepBoxes(): void {
    for (const b of [...this.boxes]) {
      if (b.kind === 'deployed' && b.body && this.tick >= b.until) this.removeBox(b);
      else if (b.kind === 'placed' && !b.body && this.tick >= b.until) {
        b.health = b.max;
        b.uses = b.maxUses;
        b.lastHitBy = null;
        this.standBox(b);
      }
    }
    if (!this.cookOffs.length) return;
    const due = this.cookOffs.filter((k) => k.tick <= this.tick);
    if (!due.length) return;
    this.cookOffs = this.cookOffs.filter((k) => k.tick > this.tick);
    for (const k of due) {
      const owner = k.owner === null ? null : (this.actor(k.owner) ?? null);
      this.pendingEvents.push({ e: 'explode', s: k.owner ?? -1, p: tuple(k.at), r: COOK_OFF.radius, w: COOK_OFF.weapon });
      this.splash(k.at, COOK_OFF.radius, COOK_OFF.damage, COOK_OFF.edge, owner, COOK_OFF.weapon, 1, 2);
    }
  }

  /** An Ammo Box Kit lands: a box on the ground there, square to the thrower; their older one goes. */
  private deployBox(p: Projectile, at: Vec3): void {
    const owner = this.shooterHere(p);
    const yaw = owner?.yaw ?? Math.atan2(p.vel.x, p.vel.z);
    const back = { x: -Math.sin(yaw) * 0.4, z: -Math.cos(yaw) * 0.4 };
    const from = { x: at.x + back.x, y: at.y + 0.4, z: at.z + back.z };
    const down = this.physics.raycastHit(from, { x: 0, y: -1, z: 0 }, 6);
    if (!down) return;
    const pos = { x: from.x, y: from.y - down.dist, z: from.z };
    const reach = Math.hypot(AMMO_BOX_HALF[0], AMMO_BOX_HALF[2]) + PLAYER.radius;
    if (this.actors().some((c) => c.alive && hypot(c.move.pos.x - pos.x, c.move.pos.z - pos.z) < reach && c.move.pos.y < pos.y + AMMO_BOX_HALF[1] * 2 && c.move.pos.y + PLAYER.height > pos.y)) {
      // Someone stands there: the kit goes back to its thrower rather than being wasted.
      if (owner?.alive && !owner.throwable && classCarries(owner.cls, 'ammo_box')) owner.throwable = { kind: 'ammo_box', count: 1 };
      return;
    }
    // (A kit thrown by one who has left since: a box of nobody's; it takes none of the newcomer's in their slot.)
    if (owner) for (const old of this.boxes.filter((b) => b.kind === 'deployed' && b.owner === p.owner)) this.removeBox(old);
    this.addBox('deployed', pos, yaw, owner ? p.owner : null);
  }

  /**
   * On foot beside a standing ammo box: Use resupplies you there (sim/resupply.ts). True when Use was taken by it:
   * resupplied, or nothing given (full, or waiting; the event says which).
   */
  private resupplyAtBox(c: Combatant): boolean {
    let best: AmmoBox | null = null;
    let bestD = Infinity;
    for (const b of this.boxes) {
      if (!b.body || b.uses <= 0 || Math.abs(c.move.pos.y - b.pos.y) > 1.6) continue;
      const d = horizontalDistance(c.move.pos, b.pos);
      if (d <= AMMO_BOX_REACH && d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (!best) return false;
    // Something to give and no wait: hold Use (sim/holdUse.ts); otherwise say why not at once.
    if (this.tick >= (c.resupplyAt ?? 0) && this.resupplyWanted(c)) c.hold = startHold('resupply', this.tick, c.current, { box: best.id });
    else this.pendingEvents.push({ e: 'resupply', s: c.slot, m: -1, b: best.id, left: best.uses, ok: false });
    return true;
  }

  /** The throwable a resupply hands out when none is carried (this life's kind of the weapon set's), or null. */
  private resupplySpawnThrowable(c: Combatant): ThrowableKind | null {
    if (!classCarries(c.cls, 'frag')) return null;
    return this.weaponSet && !restrictedWeapons(this.rules) ? (setLoadout(this.weaponSet, this.rules, { seed: this.seed, slot: c.slot, life: c.spawns ?? 0, sniper: false }).throwable?.kind ?? null) : null;
  }

  /** A resupply would give `c` something now (worked out on copies: nothing is changed). */
  private resupplyWanted(c: Combatant): boolean {
    const guns = [...c.weapons.values()].map((w) => ({ def: w.def, reserve: w.reserve, alt: w.alt }));
    return resupplyLoadout(guns, c.throwable ? { ...c.throwable } : null, this.resupplySpawnThrowable(c)).given;
  }

  /** A finished hold at an ammo box: the stock, a use spent, the wait begun. */
  private giveFromBox(c: Combatant, best: AmmoBox): void {
    let given = false;
    if (best.body && best.uses > 0 && this.tick >= (c.resupplyAt ?? 0)) {
      const r = resupplyLoadout(c.weapons.values(), c.throwable, this.resupplySpawnThrowable(c));
      if (r.given) {
        given = true;
        c.throwable = r.throwable;
        best.uses--;
        c.resupplyAt = this.tick + Math.round(AMMO_BOX_WAIT * TICK_RATE);
      }
    }
    this.pendingEvents.push({ e: 'resupply', s: c.slot, m: -1, b: best.id, left: best.uses, ok: given });
    if (best.uses <= 0) this.removeBox(best);
  }

  /** Standing boxes for the snapshot (`ab`): [id, x, y, z, yaw, health %, uses left, 1 when deployed]. */
  boxSnapshots(): number[][] {
    return this.boxes.filter((b) => b.body).map((b) => [b.id, r3(b.pos.x), r3(b.pos.y), r3(b.pos.z), r3(b.yaw), Math.ceil((Math.max(0, b.health) / b.max) * 100), b.uses, b.kind === 'deployed' ? 1 : 0]);
  }

  /** Standing boxes with stock, for the bots (and the tank refill): where, how many uses, and how hurt. */
  ammoBoxes(): { id: number; pos: Vec3; uses: number; health: number; placed: boolean }[] {
    return this.boxes.filter((b) => b.body && b.uses > 0).map((b) => ({ id: b.id, pos: b.pos, uses: b.uses, health: b.health / b.max, placed: b.kind === 'placed' }));
  }

  /** `pickups` without more of the one-at-a-time throwable `c` carries (the Gravity Inverter): the match gives them none (apply). */
  private withoutFull(pickups: PickupView[], c: Combatant): PickupView[] {
    const t = c.throwable;
    if (!t || THROWABLE_DEFS[t.kind].max > 1 || !THROWABLE_DEFS[t.kind].projectile.float) return pickups;
    return pickups.filter((p) => p.item.effect.kind !== 'throwable' || p.item.effect.throwable !== t.kind);
  }

  /**
   * The bots' pickups plus the Supply Buggies (MountDef.resupply) a bot may resupply at: its own team's or nobody's,
   * standing, with stock, within BOT_RESUPPLY_REACH. Each is an Ammo Box pickup at the tailgate (`supply_<entity
   * index>`) to the bot's pickup choice (BotBrain.bestPickup: worth it when short of ammo), and beside it the bot
   * presses Use (BotBrain.act).
   */
  private withSupplyStops(pickups: PickupView[], c: Combatant): PickupView[] {
    if (c.mount || restrictedWeapons(this.rules)) return pickups;
    const item = getItem('core.ammo');
    if (!item) return pickups;
    let out: PickupView[] | null = null;
    for (const m of this.mounts) {
      const spec = m.def.resupply;
      if (!spec || !m.alive || m.supply <= 0 || (m.faction !== null && m.faction !== c.faction)) continue;
      const at = resupplyPoint(spec, m.pos, m.yaw);
      if (horizontalDistance(at, c.move.pos) > BOT_RESUPPLY_REACH) continue;
      (out ??= [...pickups]).push({ id: `supply_${m.index}`, item, pos: at, available: true });
    }
    return out ?? pickups;
  }

  /**
   * On foot at a resupply vehicle's reach point (the Supply Buggy's tailgate): Use resupplies you there instead of
   * getting in (sim/resupply.ts). True when Use was taken by it: resupplied, or nothing given (full, empty, waiting;
   * the event says which, so the HUD can).
   */
  private resupplyAtMount(c: Combatant): boolean {
    if (this.bare(c)) return false;
    let best: MountRt | null = null;
    let bestD = Infinity;
    for (const m of this.mounts) {
      if (!m.alive || !m.def.resupply) continue;
      const d = resupplyReach(m.def.resupply, m.pos, m.yaw, c.move.pos);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (!best) return false;
    // Something to give, stock and no wait: hold Use (sim/holdUse.ts); otherwise say why not at once.
    if (best.supply > 0 && this.tick >= (c.resupplyAt ?? 0) && this.resupplyWanted(c)) c.hold = startHold('resupply', this.tick, c.current, { mount: best.index });
    else this.pendingEvents.push({ e: 'resupply', s: c.slot, m: best.index, left: best.supply, ok: false });
    return true;
  }

  /** A finished hold at a resupply vehicle's tailgate: the stock, a use spent, the wait begun. */
  private giveFromMount(c: Combatant, best: MountRt): void {
    const spec = best.def.resupply!;
    let left = best.supply;
    let given = false;
    if (best.alive && left > 0 && this.tick >= (c.resupplyAt ?? 0)) {
      const r = resupplyLoadout(c.weapons.values(), c.throwable, this.resupplySpawnThrowable(c));
      if (r.given) {
        given = true;
        c.throwable = r.throwable;
        left = --best.supply;
        c.resupplyAt = this.tick + Math.round(spec.wait * TICK_RATE);
      }
    }
    this.pendingEvents.push({ e: 'resupply', s: c.slot, m: best.index, left, ok: given });
  }

  private enterMount(c: Combatant): boolean {
    if (this.bare(c)) return false;
    let best: MountRt | null = null;
    let bestD = Infinity;
    for (const m of this.mounts) {
      if (!m.alive || !m.def.seats.length || !m.seats.includes(null)) continue;
      if (m.def.vehicle && this.mode?.blocksVehicle(c)) continue;
      // Near its centre or its hull (a long hull, or one wedged with only its nose clear: sim/mounts.ts enterReach).
      const d = enterReach(m.def, m.pos, m.yaw, c.move.pos);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (!best) return false;
    const order: SeatRole[] = ['driver', 'gunner', 'passenger'];
    let seat = -1;
    for (const role of order) {
      seat = best.def.seats.findIndex((s, i) => s.role === role && best!.seats[i] === null);
      if (seat >= 0) break;
    }
    if (seat < 0) return false;
    best.seats[seat] = c.slot;
    c.mount = { index: this.mounts.indexOf(best), seat };
    c.move = this.seatMove(best, seat);
    c.reloadTicks = c.reloadTicks2 = 0;
    c.windup = 0;
    c.burstLeft = 0;
    this.pendingEvents.push({ e: 'mount', s: c.slot, m: best.index, seat });
    return true;
  }

  /** Get out (beside the mount, where there is room), or just free the seat (death, leaving the match). */
  leaveMount(c: Combatant, step: boolean): void {
    if (!c.mount) return;
    const m = this.mounts[c.mount.index];
    const seat = c.mount.seat;
    c.mount = undefined;
    c.rideCrouch = false;
    if (!m) return;
    m.seats[seat] = null;
    if (m.def.seats[seat]?.role === 'driver') m.drive = { forward: 0, right: 0 };
    this.pendingEvents.push({ e: 'mount', s: c.slot, m: m.index, seat: -1 });
    this.planeDrops.delete(c.slot);
    if (!step) return;
    if (m.route) {
      // Out of the plane's tail ramp, carried along by its speed; the automatic opener is armed.
      const pose = routePose(m.route, this.routeTick(m));
      const at = mountToWorld(m.pos, m.yaw, [0, -1.5, -m.def.half[2] - 1]);
      c.move = { pos: at, velY: 0, grounded: false, vx: pose.vel.x * 0.5, vz: pose.vel.z * 0.5, drop: true };
      return;
    }
    const [hx, , hz] = m.def.half;
    let spots: (readonly [number, number, number])[] = [[-(hx + 0.9), 0, 0], [hx + 0.9, 0, 0], [0, 0, -(hz + 0.9)], [0, 0, hz + 0.9]];
    // Moving (owner, 2026-11-27: jumping out of a moving speeder killed them): out behind it, back along the way it is
    // going (not just its tail: a hovercraft slides), then the sides that aren't ahead of it; never in front.
    const vel = m.vel ?? { x: Math.sin(m.yaw) * m.speed, z: Math.cos(m.yaw) * m.speed };
    const speed = Math.hypot(vel.x, vel.z);
    if (m.def.vehicle && speed > EXIT_BEHIND_SPEED) {
      const sn = Math.sin(m.yaw);
      const cs = Math.cos(m.yaw);
      // Its way in its own axes (mountToWorld's inverse).
      const ux = (vel.x * cs - vel.z * sn) / speed;
      const uz = (vel.x * sn + vel.z * cs) / speed;
      const k = 1 / Math.max(Math.abs(ux) / (hx + 0.9), Math.abs(uz) / (hz + 0.9));
      const ahead = (o: readonly [number, number, number]) => (o[0] * ux + o[2] * uz) / Math.hypot(o[0], o[2]);
      spots = [[-ux * k, 0, -uz * k] as const, ...spots.filter((o) => ahead(o) < 0.5).sort((a, b) => ahead(a) - ahead(b))];
    }
    for (const o of spots) {
      const spot = mountToWorld(m.pos, m.yaw, o);
      // Room to stand: nothing solid from the knees to above the head (a ray starting inside a wall hits at once).
      if (this.physics.raycastHit({ x: spot.x, y: spot.y + 0.4, z: spot.z }, { x: 0, y: 1, z: 0 }, PLAYER.height)) continue;
      if (!this.exitReachable(m, o, spot)) continue;
      c.move = this.bailOut({ x: spot.x, y: spot.y + 0.3, z: spot.z });
      this.exitSafe(m, c);
      return;
    }
    c.move = this.bailOut({ x: m.pos.x, y: m.pos.y + m.def.half[1] * 2 + 0.2, z: m.pos.z });
    this.exitSafe(m, c);
  }

  /** Who just got out of a vehicle can't be run over by it for EXIT_SAFE_TICKS (it glides on as they step down). */
  private exitSafe(m: MountRt, c: Combatant): void {
    if (m.def.vehicle) m.runOver.set(c.slot, Math.max(m.runOver.get(c.slot) ?? 0, this.tick + EXIT_SAFE_TICKS));
  }

  /**
   * A side's step-out spot (leaveMount) is on this side of whatever the hull is parked against: nothing solid (a wall,
   * a fence) between the hull's face and the spot, at the knees and at the chest; and ground under it within
   * EXIT_STEP_DOWN (or water; a flyer's rider may step out anywhere, under the parachute when high): a buggy parked along Riot Junction's east wall put a
   * rider beyond the wall, over the void outside the street, and it fell to the slab 4 m under the street with no
   * way out (gunplay pass 3's find).
   */
  private exitReachable(m: MountRt, o: readonly [number, number, number], spot: Vec3): boolean {
    const len = Math.hypot(o[0], o[2]);
    // (Where the line out from the middle crosses the hull's side: a corner-ward spot behind a sliding hull too.)
    const face = Math.min(Math.abs(o[0]) > 1e-6 ? (m.def.half[0] * len) / Math.abs(o[0]) : Infinity, Math.abs(o[2]) > 1e-6 ? (m.def.half[2] * len) / Math.abs(o[2]) : Infinity);
    const dir = { x: (spot.x - m.pos.x) / len, y: 0, z: (spot.z - m.pos.z) / len };
    const reach = len - face + PLAYER.radius;
    for (const h of [0.5, 1.2]) {
      const from = { x: m.pos.x + dir.x * (face + 0.02), y: spot.y + h, z: m.pos.z + dir.z * (face + 0.02) };
      if (this.physics.moveRay(from, dir, reach) !== null) return false;
    }
    // (A flyer in the air: out under the parachute. Afloat: into the water.)
    if (m.def.vehicle?.fly || liquidAt(this.liquids, { x: spot.x, y: spot.y + 0.1, z: spot.z })) return true;
    return this.physics.moveRay({ x: spot.x, y: spot.y + 0.4, z: spot.z }, { x: 0, y: -1, z: 0 }, 0.4 + EXIT_STEP_DOWN) !== null;
  }

  /** Stepping out at `at`: high up (a flyer in the air), the parachute's automatic opener is armed. */
  private bailOut(at: Vec3): MoveState {
    const high = heightAboveGround(this.physics, at, CHUTE.minHeight + 1) === null;
    return { pos: at, velY: 0, grounded: false, ...(high ? { drop: true } : {}) };
  }

  /**
   * A bot riding the plane: it picks where to come down (its side's
   * objective or base) and jumps when the plane passes over it, then
   * parachutes in. It never presses E or jump aboard otherwise.
   */
  private planeBot(c: Combatant, input: PlayerInput): void {
    const m = c.mount ? this.mounts[c.mount.index] : undefined;
    if (!m?.route) return;
    input.buttons &= ~(BUTTON_USE | BUTTON_JUMP);
    const drops = this.dropPlanFor(m);
    // Stay aboard through the countdown (and pick where to come down once play has begun: the mode has handed out
    // its roles by then, on play's first tick).
    if (this.phase !== 'playing' || this.routeTick(m) < 1) return;
    let plan = this.planeDrops.get(c.slot);
    if (!plan) {
      const objective = dropTarget(this.map, c.faction, this.rng(), this.rules.mode);
      // Where the mode sends it, when it does (a CTF defender comes down by its own flag, not the enemy's: before,
      // the whole planeload jumped over the enemy flag and the defenders walked home from there), else its side's
      // objective or base.
      const goal = this.mode?.botGoal(c, [])?.pos;
      const target = goal ? { ...goal } : objective;
      // The good stretch nearest its target where it lands on ground it can walk on from.
      const at = botDropIndex(drops, m.route, target, dropOffsets(m.route, m.def.half[2])[1], this.rng());
      this.planeDrops.set(c.slot, (plan = { target, ...(at >= 0 ? { at } : {}) }));
    }
    if (!canDrop(drops, m.route, this.routeTick(m))) return;
    if (plan.at !== undefined) {
      if (dropIndex(drops, m.route, this.routeTick(m)) === plan.at) input.buttons |= BUTTON_USE;
      return;
    }
    const { jump, dist } = shouldJump(m.pos, plan.target, plan.prev, ticksToRouteEnd(m.route, this.routeTick(m)));
    plan.prev = dist;
    if (jump) input.buttons |= BUTTON_USE;
  }

  /** Ticks a drop route has flown: its clock starts with play (the wait and countdown hold it at its first point). */
  private routeTick(m: MountRt): number {
    return Math.max(0, this.tick - (m.routeT0 ?? 0));
  }

  /**
   * Where riders of a drop route may jump out: over the map's play area
   * (dropArea), above a floor or the terrain (not the void), clear of lava
   * and acid; bots also want ground on their navmesh. Worked out once.
   */
  dropPlanFor(m: MountRt): DropPlan {
    if (m.drops) return m.drops;
    const route = m.route!;
    const area = dropArea(this.map);
    const ground = (x: number, z: number): number | null => {
      if (area && (x < area.x0 || x > area.x1 || z < area.z0 || z > area.z1)) return null;
      const top = route.y - 4;
      const d = this.physics.raycastWorld({ x, y: top, z }, { x: 0, y: -1, z: 0 }, top - this.killY);
      if (d === null) return null;
      const y = top - d;
      if (y < this.killY + 2) return null;
      const wet = liquidAt(this.liquids, { x, y: y + 0.3, z });
      if (wet && (wet.liquid === 'lava' || wet.liquid === 'acid')) return null;
      return y;
    };
    const reach = (x: number, z: number): boolean => {
      const y = ground(x, z);
      if (y === null) return false;
      const q = this.nav.closestPoint({ x, y: y + 0.5, z }, { x: 2, y: 2, z: 2 });
      return !!q && Math.abs(q.y - y) < 1.5;
    };
    return (m.drops = dropPlan(route, (x, z) => ground(x, z) !== null, reach, dropOffsets(route, m.def.half[2])));
  }

  /** Whether a rider of mount `m` may jump out now; if not, they're told why (once a second at most). */
  private mayJumpOut(c: Combatant, m: MountRt): boolean {
    if (!m.route || canDrop(this.dropPlanFor(m), m.route, this.routeTick(m))) return true;
    if (!c.npc && this.tick - (this.dropHints.get(c.slot) ?? -Infinity) >= TICK_RATE) {
      this.dropHints.set(c.slot, this.tick);
      this.pendingEvents.push({ e: 'msg', text: `Not over the drop zone: you can jump when the ${m.def.displayName.toLowerCase()} is over the map`, secs: 2, s: c.slot });
    }
    return false;
  }

  /** Air drop: seat a spawning player in a transport plane with a free bench; false when there is none. */
  private boardPlane(c: Combatant): boolean {
    for (const m of this.mounts) {
      if (!m.route || m.airdrop === 'off' || m.airdrop === undefined) continue;
      if (m.airdrop === 'start' && this.airdropped.has(c.slot)) continue;
      const seat = m.seats.indexOf(null);
      if (seat < 0) continue;
      this.airdropped.add(c.slot);
      m.seats[seat] = c.slot;
      c.mount = { index: this.mounts.indexOf(m), seat };
      c.move = this.seatMove(m, seat);
      c.yaw = m.yaw;
      this.pendingEvents.push({ e: 'mount', s: c.slot, m: m.index, seat });
      return true;
    }
    return false;
  }

  /** Damage whatever mount owns this collider; false when it isn't one. */
  private damageMountBody(handle: number, amount: number, attacker: Combatant | null, hit: MountHit = 'other', weapon?: string): boolean {
    if (this.mode?.damageBody?.(handle, amount, attacker)) return true;
    const cv = this.covers.find((c) => c.bodies.some((b) => b.handle === handle));
    if (cv) {
      this.damageCover(cv, amount);
      return true;
    }
    const box = this.boxes.find((b) => b.body?.handle === handle);
    if (box) {
      this.damageBox(box, amount, attacker);
      return true;
    }
    const m = this.mountBodies.get(handle);
    if (!m) return false;
    this.damageMount(m, amount, attacker, false, hit, weapon);
    return true;
  }

  /**
   * Hurt a mount. Vehicles take the match's vehicle damage share (tough:
   * half, off: none); `raw` skips that (fire, lava and water run on their
   * own clock). The attacker gets the credit when it blows; damage from
   * nobody (fire, crashes, water) leaves the last attacker's credit standing.
   * The transport plane can't be hurt. Armour (MountDef.armour) takes its share of bullets, blasts and melee (`hit`).
   * A vehicle takes `weapon`'s vehicleDamage multiple of it (rockets: more), before its armour's share.
   */
  private damageMount(m: MountRt, amount: number, attacker: Combatant | null, raw = false, hit: MountHit = 'other', weapon?: string): void {
    if (!m.alive || this.phase !== 'playing' || amount <= 0 || m.route) return;
    if (m.def.kind === 'vehicle' && !raw) amount *= VEHICLE_DAMAGE_SCALE[this.rules.vehicleDamage ?? 'normal'] * (weapon ? (CORE_WEAPONS[weapon]?.vehicleDamage ?? 1) : 1);
    amount *= armourScale(m.def, hit);
    if (amount <= 0) return;
    m.health -= amount;
    if (attacker) m.lastHitBy = attacker.slot;
    // A hit on it is a hit on everyone in it, as for the respawn key (respawnKeyIn): a sealed crew can't be hit itself.
    for (const s of attacker ? m.seats : []) {
      const c = s === null ? null : this.actor(s);
      if (c && this.hostileHit(c, attacker)) c.enemyHitAt = this.tick;
    }
    if (m.health > 0 && m.def.kind === 'vehicle' && m.health < m.def.health * MOUNT_BURN_FRACTION) m.burning = true;
    if (m.health <= 0) this.destroyMount(m);
  }

  /**
   * It blows up: everyone aboard is thrown out into the blast, which hurts
   * people, other mounts and destructibles (so barrels and gas cans nearby go
   * up too) and lights oil. A vehicle leaves a charred wreck that stays as
   * solid cover for a while; it comes back where it was placed later.
   * `wreck` false: nothing is left (it fell off the map).
   */
  private destroyMount(m: MountRt, wreck = true): void {
    m.alive = false;
    m.health = 0;
    m.burning = false;
    m.arc = undefined;
    m.respawnAt = this.tick + m.respawnTicks;
    const aboard = m.seats.map((slot) => (slot === null ? undefined : this.actor(slot))).filter((c): c is Combatant => !!c);
    const killer = m.lastHitBy === null ? null : (this.actor(m.lastHitBy) ?? null);
    // A sealed crew (the Tank's) dies with it, credited to whoever destroyed it; anyone else is thrown out into the blast.
    if (sealedMount(m.def) && wreck) for (const c of aboard) this.kill(c, killer === c ? null : killer, 'core.wreck');
    else for (const c of aboard) this.leaveMount(c, true);
    const keep = wreck && m.def.vehicle ? Math.min(MOUNT_WRECK_SECONDS * TICK_RATE, m.respawnTicks - Math.round(MOUNT_WRECK_FADE_SECONDS * TICK_RATE)) : 0;
    m.wreckUntil = keep > 0 ? this.tick + keep : 0;
    m.speed *= 0.4;
    m.slide *= 0.4;
    // The blast starts inside the body: take it out of the world while it goes off, or it would shield everything.
    this.physics.setBoxEnabled(m.body, false);
    this.physics.commit();
    const at = { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z };
    this.pendingEvents.push({ e: 'explode', s: m.lastHitBy ?? -1, p: tuple(at), r: m.def.blast.radius, m: m.index });
    const by = m.lastHitBy === null ? null : (this.actor(m.lastHitBy) ?? null);
    this.splash(at, m.def.blast.radius, m.def.blast.damage, m.def.blast.damage * 0.2, by, 'core.wreck', 1, 9);
    this.ignite(at, m.def.blast.radius);
    if (m.wreckUntil && !m.alive) {
      this.physics.setBoxEnabled(m.body, true);
      this.physics.commit();
    }
  }

  private respawnMount(m: MountRt): void {
    m.alive = true;
    m.health = m.def.health;
    m.supply = m.def.resupply?.uses ?? 0;
    m.burning = false;
    m.wreckUntil = 0;
    m.restSince = undefined;
    m.offUntil = undefined;
    m.pos = { ...m.home.pos };
    m.yaw = m.aimYaw = m.home.yaw;
    m.aimPitch = 0;
    m.speed = m.velY = m.slide = 0;
    m.vel = { x: 0, z: 0 };
    m.moveOwed = false;
    m.airborne = m.afloat = false;
    m.push = { x: 0, z: 0 };
    m.lastHitBy = null;
    m.stall = m.climbAssist = 0;
    m.assistFrom = null;
    m.wedged = undefined;
    m.low = false;
    if (m.suspSetup) m.susp = newSuspension(m.suspSetup);
    m.guns.forEach((g, i) => {
      if (!g) return;
      g.heat = 0;
      g.overheated = false;
      const ammo = m.def.seats[i]?.ammo;
      if (ammo) {
        g.shells = ammo.start ?? ammo.max;
        g.shellTicks = 0;
      }
    });
    this.physics.setBoxEnabled(m.body, true);
    this.physics.setBoxPose(m.body, { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z }, m.yaw);
  }

  private stepMounts(): void {
    const prof = simProfile.on;
    this.suspensionRays = 0;
    for (const m of this.mounts) {
      const t0 = prof ? performance.now() : 0;
      this.stepMount(m);
      // Profiling (bench --spikes): which kind of mount a slow tick went on.
      if (prof) simProfile.add(`mount ${m.def.kind}${m.seats.some((s) => s !== null) ? ' (manned)' : ''}`, performance.now() - t0);
    }
    // Moved bodies must be in place before this tick's shots and sight checks.
    if (this.mounts.length) this.physics.commit();
  }

  private stepMount(m: MountRt): void {
    {
      if (!m.alive) {
        // The wreck settles where it fell, then stops being solid while it fades; the mount respawns at home later.
        if (this.tick < m.wreckUntil) this.settleWreck(m);
        else if (m.wreckUntil) {
          m.wreckUntil = 0;
          this.physics.setBoxEnabled(m.body, false);
        }
        if (this.phase === 'playing' && this.tick >= m.respawnAt) this.respawnMount(m);
        return;
      }
      // Mounted guns cool whenever they are not firing.
      for (const g of m.guns) {
        if (!g?.def.heat || g.firedTick === this.tick) continue;
        g.heat = Math.max(0, (g.heat ?? 0) - g.def.heat.coolPerTick);
        if (g.heat === 0) g.overheated = false;
      }
      if (m.ammoGuns) this.resupply(m);
      if (m.route) this.flyPlane(m);
      if (m.def.vehicle) {
        // Empty vehicles far from every player (ambient traffic) drive every other tick, two ticks at a time.
        if (this.farVehicle(m) && !m.moveOwed && (this.tick + m.index) % 2 === 0) m.moveOwed = true;
        else {
          this.driveVehicle(m, m.moveOwed ? 2 : 1);
          m.moveOwed = false;
        }
      }
      if (m.def.sentry) this.runSentry(m);
      if (m.alive && m.def.vehicle) this.vehicleHazards(m);
      if (!m.alive) return;
      // Riders move with it; shooting their own guns from a moving one spreads like shooting on the run.
      m.seats.forEach((slot, seat) => {
        const c = slot === null ? undefined : this.actor(slot);
        if (!c?.alive) return;
        c.move = this.seatMove(m, seat, c.rideCrouch);
        c.moveSpeed = Math.abs(m.speed);
      });
    }
  }

  /**
   * Limited mounted ammunition (SeatDef.ammo): a round back every refillSeconds, and every round back when the
   * vehicle, crewed, stands over one of the ammo pickups the seat names (SeatAmmo.pickups: the Tank's cannon, the
   * Ammo Box only) that is up (which it takes, as a player would).
   */
  private resupply(m: MountRt): void {
    let short = false;
    m.guns.forEach((g, i) => {
      const ammo = m.def.seats[i]?.ammo;
      if (!g || !ammo || g.shells === undefined) return;
      if (g.shells >= ammo.max) {
        g.shellTicks = 0;
        return;
      }
      short = true;
      const every = ammoRefillTicks(ammo, TICK_RATE);
      if (every && (g.shellTicks = (g.shellTicks ?? 0) + 1) >= every) {
        g.shells++;
        g.shellTicks = 0;
      }
    });
    if (!short || (this.tick + m.index) % 6) return;
    const crew = m.seats.find((s) => s !== null);
    if (crew === undefined || crew === null) return;
    const reach = Math.max(m.def.half[0], m.def.half[2]) + PICKUP_RADIUS;
    // A map's Ammo Box is a crate now (sim/resupply.ts): pulled up beside one, a crewed vehicle refills from it (a use).
    for (const b of this.boxes) {
      if (!b.body || b.uses <= 0 || b.kind !== 'placed' || restrictedWeapons(this.rules)) continue;
      if (!m.guns.some((g, i) => g?.shells !== undefined && m.def.seats[i]?.ammo && g.shells < m.def.seats[i]!.ammo!.max && ammoRefilledBy(m.def.seats[i]!.ammo!, AMMO_BOX_ITEM))) continue;
      if (horizontalDistance(b.pos, m.pos) > reach + AMMO_BOX_REACH || Math.abs(b.pos.y - m.pos.y) > 1.5) continue;
      const s = Math.sin(m.yaw);
      const c = Math.cos(m.yaw);
      const dx = b.pos.x - m.pos.x;
      const dz = b.pos.z - m.pos.z;
      if (Math.abs(dx * c - dz * s) > m.def.half[0] + AMMO_BOX_REACH || Math.abs(dx * s + dz * c) > m.def.half[2] + AMMO_BOX_REACH) continue;
      m.guns.forEach((g, i) => {
        const ammo = m.def.seats[i]?.ammo;
        if (g && ammo && ammoRefilledBy(ammo, AMMO_BOX_ITEM)) {
          g.shells = ammo.max;
          g.shellTicks = 0;
        }
      });
      b.uses--;
      this.pendingEvents.push({ e: 'resupply', s: crew, m: m.index, b: b.id, left: b.uses, ok: true });
      if (b.uses <= 0) this.removeBox(b);
      return;
    }
    for (const p of this.pickups) {
      if (!p.enabled || this.tick < p.availableAt || p.item.effect.kind !== 'ammo' || restrictedWeapons(this.rules)) continue;
      // Only a pickup that refills a gun running short (SeatAmmo.pickups).
      if (!m.guns.some((g, i) => g?.shells !== undefined && m.def.seats[i]?.ammo && g.shells < m.def.seats[i]!.ammo!.max && ammoRefilledBy(m.def.seats[i]!.ammo!, p.item.id))) continue;
      if (horizontalDistance(p.pos, m.pos) > reach || p.pos.y < m.pos.y - 1.5 || p.pos.y > m.pos.y + m.def.half[1] * 2 + 1) continue;
      // Over its footprint (seen from above), with PICKUP_RADIUS to spare round the hull.
      const s = Math.sin(m.yaw);
      const c = Math.cos(m.yaw);
      const dx = p.pos.x - m.pos.x;
      const dz = p.pos.z - m.pos.z;
      if (Math.abs(dx * c - dz * s) > m.def.half[0] + PICKUP_RADIUS || Math.abs(dx * s + dz * c) > m.def.half[2] + PICKUP_RADIUS) continue;
      m.guns.forEach((g, i) => {
        const ammo = m.def.seats[i]?.ammo;
        if (g && ammo && ammoRefilledBy(ammo, p.item.id)) {
          g.shells = ammo.max;
          g.shellTicks = 0;
        }
      });
      p.availableAt = this.tick + p.respawnTicks;
      this.pendingEvents.push({ e: 'pickup', s: crew, id: p.id, item: p.item.id });
      this.scenario.pickupTaken(p.id, crew);
      this.reroll(p);
      return;
    }
  }

  /** The private seat state (PrivateState.mo): [map entity index, seat, the gun's heat %, and its rounds aboard when they are limited]. */
  private seatState(c: Combatant): [number, number, number] | [number, number, number, number] {
    const m = this.mounts[c.mount!.index]!;
    const gs = this.gunSeatOf(c);
    const gun = gs === null ? null : m.guns[gs];
    const heat = Math.round((gun?.heat ?? 0) * 100);
    return gun?.shells !== undefined ? [m.index, c.mount!.seat, heat, gun.shells] : [m.index, c.mount!.seat, heat];
  }

  /** The plane follows its route by the clock; at the end of an open route it starts over, throwing out anyone still aboard. */
  private flyPlane(m: MountRt): void {
    const route = m.route!;
    const t = this.routeTick(m);
    const pose = routePose(route, t);
    const drops = this.dropPlanFor(m);
    // Leaving the stretch riders can land from (or the end of an open route over it): out they go, here.
    // A route with no good stretch at all throws them out where an open route ends, as it always did.
    if (drops.any ? dropStretchEnds(drops, route, t) : ticksToRouteEnd(route, t) <= 1) {
      for (const slot of m.seats) {
        const c = slot === null ? undefined : this.actor(slot);
        if (c) this.leaveMount(c, true);
      }
    }
    m.pos = pose.pos;
    m.yaw = m.aimYaw = pose.yaw;
  }

  /**
   * Fire, lava and water. A burning vehicle loses health on its own (from
   * the burn threshold it blows in MOUNT_BURN_SECONDS), so it goes up unless
   * someone finishes it first; lava sets it alight at once and eats it fast;
   * acid corrodes it; a ground vehicle sunk in deep water floods. Credit goes
   * to whoever hit it last.
   */
  private vehicleHazards(m: MountRt): void {
    if (this.phase !== 'playing' || (this.rules.vehicleDamage ?? 'normal') === 'off') return;
    const v = m.def.vehicle!;
    const max = m.def.health;
    if (this.liquids.length) {
      const low = liquidAt(this.liquids, { x: m.pos.x, y: m.pos.y + 0.2, z: m.pos.z });
      if (low?.liquid === 'lava') {
        m.burning = true;
        this.damageMount(m, (max * 0.2) / TICK_RATE, null, true);
      } else if (low?.liquid === 'acid') this.damageMount(m, (max * 0.06) / TICK_RATE, null, true);
      // Afloat it rides at the surface and never floods; lava and acid carry nothing, so a floater sinks in and burns.
      const deep = !v.hover && !v.fly && !m.afloat ? liquidAt(this.liquids, { x: m.pos.x, y: m.pos.y + m.def.half[1] * 1.5, z: m.pos.z }) : null;
      if (deep && deep.liquid !== 'lava') this.damageMount(m, (max * 0.12) / TICK_RATE, null, true);
    }
    if (m.alive && m.burning) this.damageMount(m, (max * MOUNT_BURN_FRACTION) / MOUNT_BURN_SECONDS / TICK_RATE, null, true);
  }

  /** A wreck coasts to a stop and drops to the ground (a downed flyer falls), staying solid. */
  private settleWreck(m: MountRt): void {
    if (!m.probe) return;
    m.speed *= 0.9;
    m.slide *= 0.8;
    m.push = { x: m.push.x * 0.85, z: m.push.z * 0.85 };
    const vx = Math.sin(m.yaw) * m.speed + Math.cos(m.yaw) * m.slide + m.push.x;
    const vz = Math.cos(m.yaw) * m.speed - Math.sin(m.yaw) * m.slide + m.push.z;
    // At rest on the ground: only look again now and then (something under it may have broken).
    if (Math.abs(vx) + Math.abs(vz) < 0.05 && !m.airborne && this.tick % 15 !== m.index % 15) {
      m.vel = { x: 0, z: 0 };
      return;
    }
    m.velY = Math.max(-30, m.velY - PLAYER.gravity * TICK_DT);
    const moved = this.moveVehicleProbe(m, { x: vx * TICK_DT, y: m.velY * TICK_DT, z: vz * TICK_DT });
    if (moved.grounded) m.velY = 0;
    m.airborne = !moved.grounded;
    m.vel = { x: vx, z: vz };
    m.pos = moved.feet;
    this.physics.setBoxPose(m.body, { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z }, m.yaw);
    if (m.pos.y < this.killY) {
      m.wreckUntil = 0;
      this.physics.setBoxEnabled(m.body, false);
    }
  }

  /**
   * Move a vehicle's probe by `delta`. The probe capsule's dome stands well over the hull (its radius follows the
   * hull's width: a Hauler's is 3.4 m tall, its hull 2 m), so under a deck, a beam or a low roof the capsule caught
   * where the hull fits and the vehicle wedged there, unable to drive in or out. With something over the hull that
   * the dome would touch (PhysicsWorld.overhead), or when the capsule is stopped and the low probe (the same bottom,
   * cut off at the hull's top) gets further, the low probe carries it (`low`) until the space over it is clear
   * again. Over open ground nothing is overhead: the capsule alone, as before.
   */
  private moveVehicleProbe(m: MountRt, delta: Vec3): { feet: Vec3; grounded: boolean; blocked: number } {
    const lowProbe = m.lowProbe;
    if (!lowProbe) return this.physics.moveVehicle(m.probe!, m.body, m.pos, delta, !m.def.vehicle!.fly);
    const r = Math.min(m.def.half[0], m.def.half[2]) * 0.95;
    const hull = m.def.half[1] * 2;
    m.low = this.physics.overhead(m.pos, hull, this.physics.probeHeight(m.probe!) + 0.1, r, m.body);
    if (m.low) return this.physics.moveVehicle(lowProbe, m.body, m.pos, delta);
    const moved = this.physics.moveVehicle(m.probe!, m.body, m.pos, delta);
    if (moved.blocked < 0.25) return moved;
    // Stopped: by a wall (the low probe does no better) or by something over the hull's top (it gets further).
    const low = this.physics.moveVehicle(lowProbe, m.body, m.pos, delta);
    if (low.blocked > moved.blocked - 0.05) return moved;
    m.low = true;
    return low;
  }

  /**
   * Crashes between mounts: a vehicle driven into another vehicle, a wreck
   * or a turret hurts both, by how fast they closed and how heavy the other
   * one is (a hover bike into a tank comes off far worse), and shoves the lighter
   * one. Each side's driver gets the credit for the other's damage.
   */
  private ramMounts(m: MountRt, vx: number, vz: number, driver: Combatant | null): void {
    if (hypot(vx, vz) < RAM_MIN_SPEED) return;
    const reach = hypot(m.def.half[0], m.def.half[2]) + 0.5;
    for (const o of this.mounts) {
      if (o === m || o.route || (!o.alive && this.tick >= o.wreckUntil) || (m.rammed.get(o.index) ?? 0) > this.tick) continue;
      // Too far apart to touch (the exact test below is dearer).
      const r = reach + hypot(o.def.half[0], o.def.half[2]);
      if (Math.abs(o.pos.x - m.pos.x) > r || Math.abs(o.pos.z - m.pos.z) > r) continue;
      const c = footprintGap({ pos: m.pos, yaw: m.yaw, half: m.def.half }, { pos: o.pos, yaw: o.yaw, half: o.def.half });
      if (!c || c.gap > 0.3) continue;
      const closing = (vx - o.vel.x) * c.nx + (vz - o.vel.z) * c.nz;
      if (closing < RAM_MIN_SPEED) continue;
      m.rammed.set(o.index, this.tick + TICK_RATE / 2);
      o.rammed.set(m.index, this.tick + TICK_RATE / 2);
      const ma = mountMass(m.def);
      const mb = mountMass(o.def);
      const hit = (closing - 3) * RAM_DAMAGE;
      const otherSlot = o.alive ? (o.seats[o.def.seats.findIndex((s) => s.role === 'driver')] ?? null) : null;
      const other = otherSlot === null ? null : (this.actor(otherSlot) ?? null);
      this.damageMount(o, (hit * 2 * ma) / (ma + mb), driver);
      this.damageMount(m, (hit * 2 * mb) / (ma + mb), other);
      if (o.def.vehicle) {
        const shove = (closing * ma) / (ma + mb);
        o.push = { x: o.push.x + c.nx * shove, z: o.push.z + c.nz * shove };
      }
      if (m.alive) m.speed *= mb > ma ? 0.3 : 0.6;
      const at = { x: (m.pos.x + o.pos.x) / 2, y: m.pos.y + Math.min(m.def.half[1], o.def.half[1]), z: (m.pos.z + o.pos.z) / 2 };
      this.pendingEvents.push({ e: 'crash', p: tuple(at), n: Math.min(1, closing / 25) });
    }
  }

  /**
   * Arcade driving with weight. Throttle pushes along the heading; the tyres
   * (or hover pads) only kill part of any sideways slide each tick, so
   * turning hard at speed drifts, the handbrake (jump) breaks grip for a
   * powerslide, and hovercraft glide. Steering is sharpest at mid speed.
   * Going over a crest keeps the climb's upward speed, so ramps launch you;
   * in the air there's little steering and no throttle, and a hard landing
   * dents the vehicle. Walls bleed speed, less for heavy ones.
   */
  private driveVehicle(m: MountRt, ticks = 1): void {
    if (m.rigid) return this.driveRigid(m, ticks);
    const dt = TICK_DT * ticks;
    const v = m.def.vehicle!;
    // Stopped by an EMP: as with nobody at the wheel, whoever sits there (a track's own driver too).
    const off = this.stopped(m);
    const { forward, right, brake, lift } = off ? NO_DRIVE : m.drive;
    const speedBefore = m.speed;
    const mass = v.mass ?? 1;
    const grounded = !m.airborne || !!v.hover || !!v.fly;
    // On a track's road tyres grip better; off it wheeled vehicles are a little slower.
    const road = roadHandling(this.road, m.pos, !!v.hover || !!v.fly);
    // On water: a little slower, and the hull slides more (see FLOAT).
    const water = m.afloat ? FLOAT.speed : 1;
    const target = (forward > 0 ? v.maxSpeed * forward : forward < 0 ? -v.reverseSpeed * -forward : 0) * road.speed * water;
    const braking = target === 0 || Math.sign(target) !== Math.sign(m.speed);
    let rate = (target === 0 ? v.accel * (v.hover ? 0.35 : 0.8) : braking ? v.accel * 1.8 : v.accel) * dt;
    if (!grounded) rate = 0;
    if (brake && grounded) rate = Math.max(rate, v.accel * 1.2 * dt);
    const piloted = !off && m.def.seats.some((s, i) => s.role === 'driver' && m.seats[i] !== null);
    // Nobody at the wheel (and no track driver): it brakes to a stop (`idleBrake`), its slide with it. Before, an empty
    // hovercraft glided on at accel × 0.35 (a Hauler bailed out of at 12.7 m/s went ~35 m, into a door it then blocked).
    const idle = !piloted && (off || !m.ambient) && grounded ? (v.idleBrake ?? DEFAULT_IDLE_BRAKE) * dt : 0;
    if (idle) {
      rate = Math.max(rate, idle);
      const slide = Math.abs(m.slide);
      m.slide = slide > idle ? m.slide - Math.sign(m.slide) * idle : 0;
    }
    m.speed += Math.max(-rate, Math.min(rate, (brake || idle ? 0 : target) - m.speed));
    // Steering: needs some speed, tightest around half speed, a little lazier flat out; barely any in the air.
    const frac = Math.min(1, Math.abs(m.speed) / v.maxSpeed);
    const steer = Math.min(1, Math.abs(m.speed) / 5) * (1 - 0.35 * frac * frac) * (grounded ? 1 : 0.2) * (brake ? 1.35 : 1);
    // Tracks (`pivot`) turn it on the spot too, fading out as it picks up speed (the wheel's own turn takes over).
    const pivot = v.pivot && grounded ? v.pivot * Math.max(0, 1 - Math.abs(m.speed) / 5) : 0;
    const turn = right * dt * (v.turnRate * steer + pivot) * (m.speed >= -0.05 ? 1 : -1);
    m.yaw += turn;
    // Turning swings the heading out from under the momentum: that becomes slide, which grip then eats.
    m.slide += -m.speed * Math.sin(turn);
    // Loose at speed (drift): the grip falls off with the square of speed, so a hard turn flat out powerslides.
    // With suspension, wheels off the ground (over a crest, two on a kerb) grip less.
    const loose = v.drift ? 1 - v.drift * frac * frac : 1;
    const wheels = m.susp && m.suspSetup ? 0.35 + (0.65 * m.susp.contact) / m.suspSetup.points.length : 1;
    const grip = grounded ? Math.min(0.6, (v.grip ?? (v.hover ? 0.06 : 0.25)) * road.grip * loose * wheels) * (brake ? 0.25 : 1) * (m.afloat ? FLOAT.grip : 1) : 0;
    m.slide *= (1 - grip) ** ticks;
    if (Math.abs(m.slide) < 0.02) m.slide = 0;
    if (v.fly) {
      // Flyers hold their height: climb or dive at the pilot's say, and sink back down with nobody at the controls.
      // Driven into something it can't pass (a wreck's hull, a wall, a prop too tall to ride over), a flyer climbs on
      // its own until it clears it (climbAssist): it lifts over instead of wedging (a bot pilot never climbs). Past
      // it, it settles back down to the height it was flying at (assistFrom), unless the pilot climbs or dives.
      const asked = lift ?? 0;
      if (asked) m.assistFrom = null;
      else if (m.climbAssist > 0) m.assistFrom ??= m.pos.y;
      else if (m.assistFrom !== null && m.pos.y <= m.assistFrom + 0.05) m.assistFrom = null;
      const want = !piloted ? -v.fly.climb * 0.5 : m.climbAssist > 0 ? Math.max(1, asked) * v.fly.climb : m.assistFrom !== null ? -v.fly.climb * 0.5 : asked * v.fly.climb;
      m.velY += Math.max(-v.fly.climb * 3 * dt, Math.min(v.fly.climb * 3 * dt, want - m.velY));
      if (m.pos.y >= m.home.pos.y + v.fly.ceiling && m.velY > 0) m.velY = 0;
    } else m.velY -= PLAYER.gravity * dt;
    const dir = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
    const side = { x: Math.cos(m.yaw), z: -Math.sin(m.yaw) };
    const vx = dir.x * m.speed + side.x * m.slide + m.push.x;
    const vz = dir.z * m.speed + side.z * m.slide + m.push.z;
    // Parked and settled (nobody aboard, nothing pushing): no physics, but a look every half second
    // in case the ground went from under it.
    const parked = !vx && !vz && m.seats.every((s) => s === null) && (!m.susp || m.susp.settled);
    if (!parked) m.restSince = undefined;
    else if (m.restSince !== undefined && (this.tick - m.restSince) % 30 !== 0) {
      m.vel = { x: 0, z: 0 };
      m.velY = 0;
      return;
    }
    const startY = m.pos.y;
    // Riding on water: the surface holds it up with its feet `draft` under, rising to it from below
    // (it comes back up after a plunge); on the way down from a jump the water catches it.
    const surface = m.floats && this.liquids.length ? floatSurface(this.liquids, m.pos) : null;
    const line = surface === null ? null : surface - (v.draft ?? FLOAT.draft);
    if (line !== null && m.pos.y + m.velY * dt < line) m.velY = Math.min(FLOAT.rise, (line - m.pos.y) / dt);
    const moved = this.moveVehicleProbe(m, { x: vx * dt, y: m.velY * dt, z: vz * dt });
    if (parked && Math.abs(moved.feet.y - startY) < 1e-3) m.restSince ??= this.tick;
    else m.restSince = undefined;
    const climbed = (moved.feet.y - startY) / dt;
    const afloat = line !== null && moved.feet.y <= line + 0.02;
    const wasAfloat = m.afloat;
    m.afloat = afloat;
    if (afloat && !moved.grounded) {
      // On the water, not the bed or the shore: it rides the surface (a splash, never a hard landing).
      m.velY = 0;
      m.airborne = false;
    } else if (moved.grounded) {
      // Hard landing: only past a drop far bigger than any ramp (landingDamage), the heavier and faster the more it hurts.
      if (m.airborne && !wasAfloat && !afloat && !v.hover && !v.fly) this.damageMount(m, landingDamage(-m.velY, mass), null);
      // On the ground the vertical speed follows the slope, so leaving a ramp keeps the climb (a flyer lifts off at will).
      m.velY = v.fly ? Math.max(0, m.velY) : Math.max(0, Math.min(climbed, 14));
      m.airborne = false;
    } else m.airborne = true;
    if (moved.blocked > 0.6 && Math.abs(m.speed) > 4) {
      m.speed *= Math.min(0.8, 0.4 + mass * 0.1);
      m.slide *= 0.5;
    }
    const throttle = piloted && Math.abs(forward) > 0.2;
    if (v.fly) m.climbAssist = throttle && moved.blocked > 0.5 ? CLIMB_ASSIST_TICKS : Math.max(0, m.climbAssist - ticks);
    // Wedged: driven and getting nowhere for a while (bots leave it for something else until it is got out).
    const step = Math.hypot(moved.feet.x - m.pos.x, moved.feet.z - m.pos.z);
    m.stall = throttle && step < WEDGE_STEP * ticks ? m.stall + ticks : Math.max(0, m.stall - 2 * ticks);
    if (m.stall >= WEDGE_TICKS && !m.wedged) m.wedged = { at: { ...moved.feet } };
    else if (m.wedged && Math.hypot(moved.feet.x - m.wedged.at.x, moved.feet.z - m.wedged.at.z) > WEDGE_FREED) {
      // Got out: free, and the stall it built up is over (left over, it marked the vehicle wedged again a tick later).
      m.wedged = undefined;
      m.stall = 0;
    }
    m.pos = moved.feet;
    if (m.susp) this.suspend(m, ticks, speedBefore, turn, right, moved.feet.y - startY);
    const decay = (moved.grounded || afloat ? 0.9 : 0.99) ** ticks;
    m.push = { x: m.push.x * decay, z: m.push.z * decay };
    // (The hull is hit where it is seen: at the height its springs hold it.)
    this.physics.setBoxPose(m.body, { x: m.pos.x, y: m.pos.y + m.def.half[1] + (m.susp?.h ?? 0), z: m.pos.z }, m.yaw);
    if (m.pos.y < this.killY) {
      this.destroyMount(m, false);
      return;
    }
    const driverSlot = m.seats[m.def.seats.findIndex((s) => s.role === 'driver')] ?? null;
    const driver = driverSlot === null ? null : (this.actor(driverSlot) ?? null);
    m.vel = { x: vx, z: vz };
    this.ramMounts(m, vx, vz, driver);
    if (!m.alive) return;
    this.runOver(m, driver);
  }

  /** Running people over (5 m/s and up), credited to the driver. */
  private runOver(m: MountRt, driver: Combatant | null): void {
    if (Math.abs(m.speed) < 5) return;
    const dir = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
    for (const c of this.actors()) {
      if (!c.alive || m.seats.includes(c.slot) || (m.runOver.get(c.slot) ?? 0) > this.tick) continue;
      const rel = { x: c.move.pos.x - m.pos.x, z: c.move.pos.z - m.pos.z };
      const lx = rel.x * Math.cos(m.yaw) - rel.z * Math.sin(m.yaw);
      const lz = rel.x * Math.sin(m.yaw) + rel.z * Math.cos(m.yaw);
      if (Math.abs(lx) > m.def.half[0] + PLAYER.radius || Math.abs(lz) > m.def.half[2] + PLAYER.radius || Math.abs(c.move.pos.y - m.pos.y) > 1.5) continue;
      // Teammates only with friendly fire on (canHurt): then it is a team kill like any other.
      if (driver && driver !== c && !this.canHurt(driver, c)) continue;
      m.runOver.set(c.slot, this.tick + 30);
      if (!this.spared(c, driver)) this.push(c, { x: dir.x + (lx >= 0 ? 1 : -1) * Math.cos(m.yaw) * 0.6, y: 0.4, z: dir.z - (lx >= 0 ? 1 : -1) * Math.sin(m.yaw) * 0.6 }, Math.abs(m.speed) * 0.8);
      this.damage(c, Math.abs(m.speed) * 5, driver, 'core.roadkill');
      this.pendingEvents.push({ e: 'crash', p: tuple(chest(c.move.pos)), n: Math.min(1, Math.abs(m.speed) / 40) });
    }
  }

  /**
   * A rigid vehicle's tick (sim/wheelPhysics.ts): the body on its wheels, then what the classic drive does after a
   * move (hard landings, the wedge watch, crashes, running people over), and the box, seats and snapshot from its pose.
   */
  private driveRigid(m: MountRt, ticks: number): void {
    const t = m.rigidSetup!;
    const v = m.def.vehicle!;
    const seen = m.rigidSeen!;
    let s = m.rigid!;
    // Put somewhere from outside (a respawn, a test, a teleport): it starts again there, upright and still.
    if (m.pos !== seen.pos || m.yaw !== seen.yaw) {
      s = m.rigid = newRigid(t, m.pos, m.yaw);
      m.driveWait = 0;
    }
    else if (m.speed !== seen.speed) {
      // Its speed changed from outside (stopped dead, a crash's loss, a test): its speed along its heading becomes that.
      this.takeSpeed(m, s);
    }
    // Pushes (blasts, being rammed): straight into its speed.
    if (m.push.x || m.push.z) {
      s.vel = { x: s.vel.x + m.push.x, y: s.vel.y, z: s.vel.z + m.push.z };
      m.push = { x: 0, z: 0 };
      s.rest = 0;
    }
    // Stopped by an EMP: as with nobody at the wheel, but still a step for each of the driver's inputs (their prediction's).
    const off = this.stopped(m);
    const piloted = !off && (m.def.seats.some((seat, i) => seat.role === 'driver' && m.seats[i] !== null) || !!m.ambient);
    const road = roadHandling(this.road, m.pos, false);
    const world = this.physics.chassisWorld(m.chassisProbe ?? null, m.body, m.chassisBody);
    const before = { ...m.pos };
    let landing = 0;
    let blocked = 0;
    // Driven, it steps once per driver input, as the driver's prediction does (and as players move: one move per
    // input), so the host runs exactly what the driver predicted however the link bunches the inputs. A tick with
    // none in waits for them (DRIVE_WAIT_MAX ticks at most: then it goes on with the last controls).
    const queue = m.driveQueue ?? [];
    m.driveQueue = [];
    const driven = m.def.seats.some((seat, i) => seat.role === 'driver' && m.seats[i] !== null);
    const atWheel = (): Combatant | null => {
      const slot = m.seats[m.def.seats.findIndex((seat) => seat.role === 'driver')] ?? null;
      return slot === null ? null : (this.actor(slot) ?? null);
    };
    const run = (asked: MountRt['drive']) => {
      const drive = off ? NO_DRIVE : asked;
      const r = stepRigid(s, t, world, { forward: drive.forward, right: drive.right, brake: !!drive.brake, piloted, grip: road.grip, speed: road.speed }, TICK_DT);
      landing = Math.max(landing, r.landing);
      blocked = Math.max(blocked, r.blocked);
    };
    if (!driven || ticks > 1) {
      for (let k = 0; k < ticks; k++) run(m.drive);
      m.driveWait = 0;
      m.driveFed = false;
    } else if (queue.length) {
      // Two inputs in a tick: a crash is looked for between their steps too, as had each come in a tick of its own.
      // (Only at the tick's end, a vehicle at 16 m/s went from half a metre off to stopped dead against the other: no crash.)
      for (let k = 0; k < queue.length && m.alive; k++) {
        run(queue[k]!);
        if (k === queue.length - 1) break;
        m.pos = { ...s.pos };
        m.yaw = yawPitchRoll(s.q).yaw;
        const speed = (m.speed = rigidSpeeds(s).forward);
        this.ramMounts(m, s.vel.x, s.vel.z, atWheel());
        if (m.speed !== speed) this.takeSpeed(m, s);
      }
      m.driveWait = 0;
      m.driveFed = true;
    } else {
      m.driveWait = (m.driveWait ?? 0) + 1;
      if (m.driveWait > DRIVE_WAIT_MAX) m.driveFed = false;
      if (!m.driveFed) run(m.drive);
    }
    const forward = m.drive.forward;
    const pose = yawPitchRoll(s.q);
    const speeds = rigidSpeeds(s);
    m.pos = { ...s.pos };
    m.yaw = pose.yaw;
    m.speed = speeds.forward;
    m.slide = speeds.side;
    m.velY = s.vel.y;
    m.airborne = s.contact === 0 && !s.hull;
    // Hard landing: as the classic drive, by how fast it came down and how heavy it is.
    this.damageMount(m, landingDamage(landing, v.mass ?? 1), null);
    // The drawn body: no sprung offset of its own (the pose is the body's), its pitch and roll, steering and springs.
    const susp = m.susp!;
    susp.h = susp.hv = susp.pv = susp.rv = 0;
    susp.p = pose.pitch;
    susp.r = pose.roll;
    susp.steer = s.steer;
    for (let i = 0; i < susp.wheel.length; i++) susp.wheel[i] = s.comp[i] ?? 0;
    susp.contact = s.contact;
    susp.settled = s.rest > 0;
    const mid = rotateQ(s.q, { x: 0, y: m.def.half[1], z: 0 });
    this.physics.setBoxTransform(m.body, { x: m.pos.x + mid.x, y: m.pos.y + mid.y, z: m.pos.z + mid.z }, s.q);
    if (m.pos.y < this.killY) {
      this.destroyMount(m, false);
      return;
    }
    // Wedged: driven and getting nowhere for a while (bots leave it for something else until it is got out).
    const throttle = piloted && Math.abs(forward) > 0.2;
    const step = Math.hypot(m.pos.x - before.x, m.pos.z - before.z);
    m.stall = throttle && step < WEDGE_STEP * ticks ? m.stall + ticks : Math.max(0, m.stall - 2 * ticks);
    if (m.stall >= WEDGE_TICKS && !m.wedged) m.wedged = { at: { ...m.pos } };
    else if (m.wedged && Math.hypot(m.pos.x - m.wedged.at.x, m.pos.z - m.wedged.at.z) > WEDGE_FREED) {
      m.wedged = undefined;
      m.stall = 0;
    }
    void blocked;
    const driver = atWheel();
    m.vel = { x: s.vel.x, z: s.vel.z };
    const speed = m.speed;
    this.ramMounts(m, s.vel.x, s.vel.z, driver);
    m.rigidSeen = { pos: m.pos, yaw: m.yaw, speed };
    if (!m.alive) return;
    this.runOver(m, driver);
  }

  /** A rigid vehicle's speed was changed from outside (`m.speed`): its speed along its heading becomes that. */
  private takeSpeed(m: MountRt, s: RigidState): void {
    const f = { x: Math.sin(m.yaw), z: Math.cos(m.yaw) };
    const along = s.vel.x * f.x + s.vel.z * f.z;
    s.vel = { x: s.vel.x + f.x * (m.speed - along), y: s.vel.y, z: s.vel.z + f.z * (m.speed - along) };
    if (m.speed === 0) s.spin = { x: 0, y: 0, z: 0 };
  }

  /** Suspension rays cast this tick (stepMounts resets it): past SUSPENSION_RAY_BUDGET, vehicles sample less often. */
  private suspensionRays = 0;

  /**
   * The sprung body (sim/suspension.ts) after the chassis moved: one ray down per wheel, then the springs. Far,
   * parked and settled vehicles skip it (driveVehicle's parked early return, Match.farVehicle); past the tick's
   * ray budget a vehicle reuses the ground it found last tick on two ticks of three.
   */
  private suspend(m: MountRt, ticks: number, speedBefore: number, turn: number, steer: number, rise: number): void {
    const s = m.susp!;
    const t = m.suspSetup!;
    // Moving two ticks at a time (empty and far from every player: nobody sees it): the body just sits level.
    if (ticks > 1) {
      s.h = s.hv = s.p = s.pv = s.r = s.rv = s.steer = s.climb = 0;
      s.wheel.fill(0);
      s.contact = t.points.length;
      s.settled = true;
      return;
    }
    const dt = TICK_DT;
    // A crash stops it in a tick: the springs see a hard stop, not a thousand m/s².
    const aLong = Math.max(-40, Math.min(40, (m.speed - speedBefore) / dt));
    const aLat = Math.max(-40, Math.min(40, (m.speed * turn) / dt));
    const grounded = !m.airborne;
    // Nothing to do: settled, standing still on ground that stays. The body stays as it is.
    if (s.settled && grounded && Math.abs(rise) < 1e-3 && m.vel.x === 0 && m.vel.z === 0 && m.speed === 0 && steer === 0) return;
    // Ground under each wheel (in the air too: a hop off a kerb is lower than the wheels hang).
    if (this.suspensionRays < SUSPENSION_RAY_BUDGET || (this.tick + m.index) % 3 === 0) {
      const sin = Math.sin(m.yaw);
      const cos = Math.cos(m.yaw);
      const top = t.hubY + 0.6;
      const reach = top + t.travel + 0.5;
      for (let i = 0; i < t.points.length; i++) {
        const [x, z] = t.points[i]!;
        const d = this.physics.groundBelow({ x: m.pos.x + x * cos + z * sin, y: m.pos.y + top, z: m.pos.z - x * sin + z * cos }, reach, m.body);
        rollOnto(s, i, d === null ? null : top - d + VEHICLE_SKIN, rise, dt);
      }
      this.suspensionRays += t.points.length;
    } else for (let i = 0; i < s.ground.length; i++) if (s.ground[i] !== null) s.ground[i]! -= rise;
    stepSuspension(s, t, dt, { grounded, aLong, aLat, rise, steer });
  }

  /** Sentries turn toward the nearest enemy they can see and fire while lined up. */
  private runSentry(m: MountRt): void {
    const spec = m.def.sentry!;
    // Stopped by an EMP: it looks at nobody. (What cools goes on cooling.)
    if (this.stopped(m)) {
      if (m.cooldown > 0) m.cooldown--;
      if (m.arc && m.arc.vent > 0) m.arc.vent--;
      return;
    }
    if (spec.arc) return this.runArcSentry(m);
    const muzzle = { x: m.pos.x, y: m.pos.y + m.def.half[1] * 2 + 0.2, z: m.pos.z };
    let target: Combatant | null = null;
    let bestD = spec.range;
    for (const c of this.actors()) {
      if (!c.alive || c.slot === m.builtBy) continue;
      if (m.faction !== null && relation(this.factions, m.faction, c.faction) !== 'enemy') continue;
      const d = distance(muzzle, chest(c.move.pos));
      if (d < bestD && this.sees(muzzle, chest(c.move.pos))) {
        bestD = d;
        target = c;
      }
    }
    if (m.cooldown > 0) m.cooldown--;
    if (!target) return;
    const want = lookAngles(muzzle, chest(target.move.pos));
    const dy = Math.atan2(Math.sin(want.yaw - m.aimYaw), Math.cos(want.yaw - m.aimYaw));
    const turn = spec.turnRate * TICK_DT;
    m.aimYaw += Math.max(-turn, Math.min(turn, dy));
    m.aimPitch += Math.max(-turn, Math.min(turn, want.pitch - m.aimPitch));
    if (Math.abs(dy) > 0.12 || m.cooldown > 0) return;
    const def = getWeapon(spec.weapon);
    m.cooldown = def.fireIntervalTicks;
    const dir = this.spreadDir(viewDirection(m.aimYaw, m.aimPitch), def.spread);
    const world = this.physics.raycastHit(muzzle, dir, def.range);
    const targets = this.actors()
      .filter((c) => c.alive && c.slot !== m.builtBy && (m.faction === null || relation(this.factions, m.faction, c.faction) === 'enemy'))
      .map((c) => this.shotBody(c));
    let shot = resolveHitscan(muzzle, dir, def.range, world && world.handle !== m.body.handle ? world.dist : null, targets);
    const water = waterTakes(this.liquids, def.waterEnergy, muzzle, dir, shot.distance);
    if (water.stop !== null) shot = { hitSlot: null, distance: water.stop, end: add(muzzle, scale(dir, water.stop)), zone: 0 };
    this.scenario.shootGlass(muzzle, dir, shot.distance, m.builtBy ?? null);
    this.shootMines(muzzle, dir, shot.distance);
    this.pendingEvents.push({ e: 'shot', s: -1, w: def.id, from: tuple(muzzle), to: [tuple(shot.end)], hit: [shot.hitSlot] });
    // A built sentry's kills are its builder's.
    if (shot.hitSlot !== null) this.damage(this.actor(shot.hitSlot)!, def.damage * water.keep, m.builtBy === undefined ? null : (this.slots[m.builtBy] ?? null), def.id, false, shot.zone === SHIELD_ZONE);
  }

  /** Whether an arc sentry may shoot this combatant (alive, not its builder, an enemy of its team if it has one). */
  private arcTargetable(m: MountRt, c: Combatant | undefined): c is Combatant {
    if (!c || !c.alive || c.slot === m.builtBy) return false;
    return m.faction === null || relation(this.factions, m.faction, c.faction) === 'enemy';
  }

  /**
   * An arc sentry (mounts.ts ArcSentrySpec): keeps to the target it has while it can see it in range, else takes
   * the nearest one it can see; turns to it, winds up while lined up, then holds an arc on it that hits every
   * `fireIntervalTicks` (and jumps to one enemy beside it, `chain`). Losing sight or range drops the lock and the
   * charge: the next target needs the full wind-up. A full lock ends in a vent.
   */
  private runArcSentry(m: MountRt): void {
    const spec = m.def.sentry!;
    const arc = spec.arc!;
    const st = (m.arc ??= { charge: 0, target: null, lockTicks: 0, vent: 0 });
    const def = getWeapon(spec.weapon);
    const muzzle = { x: m.pos.x, y: m.pos.y + m.def.half[1] * 2 + 0.2, z: m.pos.z };
    const sees = (c: Combatant): boolean => distance(muzzle, chest(c.move.pos)) <= spec.range && this.sees(muzzle, chest(c.move.pos));
    if (m.cooldown > 0) m.cooldown--;
    if (st.vent > 0) {
      st.vent--;
      return;
    }
    const held = st.target === null ? undefined : this.actor(st.target);
    if (!this.arcTargetable(m, held) || !sees(held)) {
      // Lost (or never had) it: start again on whoever is nearest in sight.
      st.target = null;
      st.charge = 0;
      st.lockTicks = 0;
      let bestD = spec.range;
      for (const c of this.actors()) {
        if (!this.arcTargetable(m, c)) continue;
        const d = distance(muzzle, chest(c.move.pos));
        if (d < bestD && this.sees(muzzle, chest(c.move.pos))) {
          bestD = d;
          st.target = c.slot;
        }
      }
      if (st.target === null) return;
    }
    const target = this.actor(st.target!)!;
    const want = lookAngles(muzzle, chest(target.move.pos));
    const dy = Math.atan2(Math.sin(want.yaw - m.aimYaw), Math.cos(want.yaw - m.aimYaw));
    const turn = spec.turnRate * TICK_DT;
    m.aimYaw += Math.max(-turn, Math.min(turn, dy));
    m.aimPitch += Math.max(-turn, Math.min(turn, want.pitch - m.aimPitch));
    const windUp = Math.round(arc.windUpSeconds * TICK_RATE);
    if (st.charge < windUp) {
      // Winds up only while lined up (a quick sidestep out of its swing slows the charge, it doesn't reset it).
      if (Math.abs(dy) <= 0.2) st.charge++;
      return;
    }
    // Locked on: it follows the target without missing, hitting on its weapon's beat.
    if (st.lockTicks >= Math.round(arc.lockSeconds * TICK_RATE)) {
      st.vent = Math.round(arc.ventSeconds * TICK_RATE);
      st.target = null;
      st.charge = 0;
      st.lockTicks = 0;
      m.cooldown = 0;
      return;
    }
    st.lockTicks++;
    if (m.cooldown > 0) return;
    m.cooldown = def.fireIntervalTicks;
    const by = m.builtBy === undefined ? null : (this.slots[m.builtBy] ?? null);
    const pts: Tuple3[] = [tuple(muzzle), tuple(chest(target.move.pos))];
    this.damage(target, def.damage, by, def.id);
    // The arc jumps on to the nearest other enemy in reach with a clear line, weaker.
    const chain = def.chain;
    let at = target;
    let damage = def.damage;
    const hit = new Set([target.slot]);
    for (let j = 0; chain && j < chain.jumps; j++) {
      const here = chest(at.move.pos);
      let next: Combatant | null = null;
      let best = chain.range;
      for (const o of this.actors()) {
        if (hit.has(o.slot) || !this.arcTargetable(m, o)) continue;
        const d = distance(here, chest(o.move.pos));
        if (d < best && this.physics.lineOfSight(here, chest(o.move.pos))) {
          best = d;
          next = o;
        }
      }
      if (!next) break;
      damage *= chain.falloff;
      hit.add(next.slot);
      pts.push(tuple(chest(next.move.pos)));
      this.damage(next, damage, by, def.id);
      at = next;
    }
    this.pendingEvents.push({ e: 'arc', s: -1, pts, m: m.index });
  }

  /** Vehicles with raycast suspension, alive, for snapshots (`ms`, see suspensionSnapshot). */
  suspensionSnapshots(): number[][] {
    const out: number[][] = [];
    for (const m of this.mounts) if (m.susp && m.alive) out.push(suspensionSnapshot(m.index, m.susp));
    return out;
  }

  /** Mounts for snapshots (see MountSnapshot). */
  mountSnapshots(): MountSnapshot[] {
    return this.mounts.map((m) => [m.index, r3(m.pos.x), r3(m.pos.y), r3(m.pos.z), r3(m.yaw), r3(m.aimYaw), r3(m.aimPitch), Math.ceil((Math.max(0, m.health) / m.def.health) * 100), (m.alive ? MOUNT_FLAG_ALIVE : 0) | (m.alive && this.tick < (m.offUntil ?? 0) ? MOUNT_FLAG_OFF : 0) | (this.tick < m.wreckUntil ? MOUNT_FLAG_WRECK : 0) | (m.burning ? MOUNT_FLAG_BURNING : 0) | (m.alive && m.arc ? arcFlags(m) : 0), ...m.seats.map((s) => s ?? -1), ...(m.def.resupply ? [m.supply] : [])]);
  }

  // ---------------------------------------------------------------- hazards and status effects

  /** A smoke zone's radius now (SMOKE: it billows out, sits, thins; 0 once it hides nothing). */
  private smokeNow(z: Zone): number {
    return smokeRadius(z.radius, (this.tick - z.start) / TICK_RATE, (z.endTick - z.start) / TICK_RATE);
  }

  private smokeCache: { tick: number; clouds: SmokeCloud[] } = { tick: -1, clouds: [] };

  /** The smoke clouds up now, for the sight checks (bots, sentries, homing, spawn safety); worked out once a tick. */
  smokeClouds(): readonly SmokeCloud[] {
    if (this.smokeCache.tick === this.tick) return this.smokeCache.clouds;
    const clouds: SmokeCloud[] = [];
    for (const z of this.zones) {
      if (z.kind !== 'smoke') continue;
      const radius = this.smokeNow(z);
      if (radius > 0) clouds.push({ x: z.pos.x, y: z.pos.y + radius * SMOKE.rise, z: z.pos.z, radius });
    }
    this.smokeCache = { tick: this.tick, clouds };
    return clouds;
  }

  /**
   * Whether `b` can be seen from `a`: nothing static in the way and no smoke cloud across it. For sight only:
   * shots, blasts and chain lightning go through smoke (they use the physics' own line).
   */
  sees(a: Vec3, b: Vec3): boolean {
    return this.physics.lineOfSight(a, b) && !smokeBlocks(a, b, this.smokeClouds());
  }

  private spawnZone(spec: ZoneSpec, at: Vec3, from: { owner: number; by: Combatant; side: string | null }, weapon: string): void {
    const { owner, by, side } = from;
    let pos = at;
    // Puddles, flames and smoke settle on the floor below (smoke billows up from where the grenade lies); toxic
    // clouds and fields stay where they burst.
    if (spec.kind === 'fire' || spec.kind === 'oil' || spec.kind === 'goo' || spec.kind === 'smoke') {
      const down = this.floorUnder(at);
      if (down) pos = { x: at.x, y: at.y + 0.3 - down.dist, z: at.z };
    }
    const endTick = this.tick + Math.round(spec.seconds * TICK_RATE);
    // A fresh splash on top of a puddle of the same kind, for the same side, just tops it up (and it is the newer
    // shooter's). One for another side lays its own: a zone never changes side in its life (BT04-P).
    const same = this.zones.find((z) => z.kind === spec.kind && z.side === side && distance(z.pos, pos) < spec.radius * 0.5);
    if (same) {
      same.endTick = Math.max(same.endTick, endTick);
      same.owner = owner;
      same.by = by;
      return;
    }
    this.zones.push({ kind: spec.kind, pos, radius: spec.radius, start: this.tick, endTick, owner, by, side, weapon });
    if (this.zones.length > MAX_ZONES) this.zones.shift();
  }

  /** Oil within reach of a flame or blast catches fire. */
  private ignite(at: Vec3, reach: number): void {
    for (const z of this.zones) {
      if (z.kind !== 'oil' || distance(z.pos, at) > z.radius + reach) continue;
      z.kind = 'fire';
      z.radius *= 1.15;
      z.endTick = this.tick + TICK_RATE * 7;
    }
  }

  private stepZones(): void {
    if (!this.zones.length) return;
    const live: Zone[] = [];
    for (const z of this.zones) {
      if (this.tick < z.endTick) {
        live.push(z);
        continue;
      }
      if (z.kind === 'singularity') {
        // The field collapses with a bang.
        this.pendingEvents.push({ e: 'explode', s: this.shotSlot(z), p: tuple(z.pos), r: 5, w: z.weapon });
        this.splash(z.pos, 5, 90, 20, this.firedBy(z), z.weapon, 0.6, blastKnockback({ splashDamage: 90 }));
        this.ignite(z.pos, 5);
      }
    }
    this.zones = live;
    // Fire spreads along oil.
    for (const f of this.zones) if (f.kind === 'fire') this.ignite(f.pos, f.radius * 0.5);
    for (const c of this.actors()) {
      if (!c.alive) continue;
      for (const z of this.zones) {
        // Smoke only hides (smokeClouds): nothing happens to whoever stands in it.
        if (z.kind === 'smoke' || !inZone(z, c.move.pos)) continue;
        const owner = this.firedBy(z);
        switch (z.kind) {
          case 'fire':
            this.applyStatus(c, { kind: 'burn', seconds: 2 }, owner, z.weapon);
            this.damage(c, FIRE_ZONE_DPS / TICK_RATE, owner, z.weapon);
            break;
          case 'toxic':
            this.applyStatus(c, { kind: 'poison', seconds: 2 }, owner, z.weapon);
            break;
          case 'goo':
            this.applyStatus(c, { kind: 'slow', seconds: 0.4 }, owner, z.weapon);
            break;
          case 'singularity': {
            // Dragged in, harder near the middle, and lifted off the ground.
            const to = sub(z.pos, chest(c.move.pos));
            const d = hypot(to.x, to.y, to.z) || 1;
            const pull = 0.9 * (1 - d / z.radius) + 0.15;
            const vx = Math.max(-14, Math.min(14, (c.move.vx ?? 0) + (to.x / d) * pull));
            const vz = Math.max(-14, Math.min(14, (c.move.vz ?? 0) + (to.z / d) * pull));
            c.move = { ...c.move, vx, vz, velY: Math.max(c.move.velY, to.y > 0 ? 2.5 : c.move.velY), grounded: to.y > 0 ? false : c.move.grounded };
            break;
          }
          case 'oil':
            break;
        }
        if (!c.alive) break;
      }
    }
  }

  /** Lava and acid burn while you stand in them; staying under water too long drowns you. */
  private stepLiquid(c: Combatant): void {
    if (!this.liquids.length) return;
    const p = c.move.pos;
    const feet = liquidAt(this.liquids, { x: p.x, y: p.y + 0.1, z: p.z });
    if (feet && LIQUID_SPECS[feet.liquid].dps > 0) this.damage(c, LIQUID_SPECS[feet.liquid].dps / TICK_RATE, null, `core.${feet.liquid}`);
    // (Its own eyes, where it looks from: at a standard body's, a large one drowned with its head out of the water, and a
    // small one breathed under it; at a standing one's, whoever crouched in a pool looked at its floor and never ran out.)
    const under = !!liquidAt(this.liquids, this.eyeOf(c));
    c.breath = stepBreath(c.breath, under);
    if (c.alive && under && outOfAir(c.breath)) this.damage(c, 10 / TICK_RATE, null, 'core.drown');
  }

  /** Damage over time, slows wearing off, chill thawing. */
  private stepStatuses(): void {
    for (const c of this.actors()) {
      if (!c.alive) continue;
      const by = c.statusBy && this.firedBy(c.statusBy);
      if (c.burnTicks > 0) {
        c.burnTicks--;
        this.damage(c, BURN_DPS / TICK_RATE, by, c.statusWeapon);
      }
      if (c.alive && c.poisonTicks > 0) {
        c.poisonTicks--;
        this.damage(c, POISON_DPS / TICK_RATE, by, c.statusWeapon);
      }
      if (c.alive && c.ice !== undefined) this.damage(c, FREEZE_DPS / TICK_RATE, by, c.statusWeapon);
      if (c.alive) this.stepLiquid(c);
      if (c.slowTicks > 0) c.slowTicks--;
      stepImpact(c.impact);
      if (c.frozenTicks > 0) c.frozenTicks--;
      else if (c.chill > 0) c.chill = Math.max(0, c.chill - 0.45 / TICK_RATE);
    }
  }

  /** Radial damage falling off from `damage` at the centre to `edge` at `radius`, blocked by walls. Also hits destructibles. */
  private splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number, knockback = 0, status?: StatusHit): void {
    // Lunar: every blast throws players about (as hard as a disc launcher's), in the low gravity a long way.
    if (this.rules.lunar && knockback < LUNAR_BLAST_KNOCK && damage > 0) knockback = LUNAR_BLAST_KNOCK;
    for (const c of this.actors()) {
      if (!c.alive || this.sheltered(c)) continue;
      const target = chest(c.move.pos);
      const d = distance(at, target);
      if (d > radius || !this.physics.lineOfSight(at, target)) continue;
      let dmg = damage + (edge - damage) * (d / radius);
      if (owner && c === owner) dmg *= selfScale;
      // Knockback throws everyone up and out (you too: rocket and disc jumps), friends included; damage() decides who is hurt (teammates only with friendly fire on).
      if (knockback && !c.mount && !this.spared(c, owner)) this.throwBy(c, blastThrow(d > 0.01 ? scale(sub(target, at), 1 / d) : { x: 0, y: 1, z: 0 }, d, radius, knockback, c === owner));
      // A blast in front of a worn shield's face (within its arc) is blocked as a round would be, and wears it hardest.
      if (dmg > 0) this.damage(c, dmg, owner, weapon, false, this.blastOnShield(c, at), at);
      if (status && c.alive) this.applyStatus(c, status, owner, weapon);
    }
    const boost = owner && owner.damageTicks > 0 ? DAMAGE_BOOST : 1;
    // Mounts, boxes and the map's destructibles remember who hit them (wrecks and cook-offs credit them later): only
    // an owner still here (a blast of one who has left is nobody's: BT04-P). The mode's pieces go by their side.
    const credit = owner && this.here(owner) ? owner : null;
    for (const m of this.mounts) {
      if (!m.alive) continue;
      const centre = { x: m.pos.x, y: m.pos.y + m.def.half[1], z: m.pos.z };
      const d = Math.max(0, distance(at, centre) - Math.min(m.def.half[0], m.def.half[2]));
      if (d <= radius) this.damageMount(m, (damage + (edge - damage) * (d / radius)) * boost, credit, false, 'blast', weapon);
    }
    for (const b of [...this.boxes]) {
      if (!b.body) continue;
      const d = Math.max(0, distance(at, { x: b.pos.x, y: b.pos.y + AMMO_BOX_HALF[1], z: b.pos.z }) - AMMO_BOX_HALF[2]);
      if (d <= radius) this.damageBox(b, (damage + (edge - damage) * (d / radius)) * boost, credit);
    }
    for (const cv of [...this.covers]) {
      const d = Math.max(0, distance(at, { x: cv.pos.x, y: cv.pos.y + cv.half.y, z: cv.pos.z }) - cv.half.x);
      // Bags soak blasts well: explosives are the way through, just slower than you'd like. A planted shield takes them plain.
      if (d <= radius) this.damageCover(cv, (damage + (edge - damage) * (d / radius)) * boost * (cv.owner !== undefined ? 1 : 1.5));
    }
    this.scenario.splash(at, radius, damage * boost, edge * boost, credit?.slot ?? null, this.physics);
    this.mode?.splash?.(at, radius, damage * boost, edge * boost, owner);
  }

  private boosted(attacker: Combatant, amount: number): number {
    return attacker.damageTicks > 0 ? amount * DAMAGE_BOOST : amount;
  }

  /**
   * Fall damage (when the match or map has it on): the drop from the top of
   * the fall to where you land, weighted by gravity, past 5 m hurts and about
   * 16 m kills. Jump-pad flights, ladders and water landings are free.
   */
  private trackFall(c: Combatant, before: MoveState, padded: boolean): void {
    const m = c.move;
    // Down from a Gravity Inverter's lift (its float over), or held by something softer than the ground: that landing counts once.
    let lifted = c.lifted;
    if (lifted && !c.float && (m.grounded || padded || m.climb || m.swim || m.zip !== undefined)) {
      c.lifted = undefined;
      c.liftFrom = this.tick + LIFT_REST;
    }
    if (lifted && this.tick >= lifted.until) lifted = undefined;
    if (m.chute) {
      // Under a canopy the fall starts over every tick: you land at its gentle sink rate.
      c.fallPeak = m.pos.y;
      c.padFlight = false;
      return;
    }
    if (padded || m.climb || m.swim) {
      c.fallPeak = undefined;
      c.padFlight = padded || c.padFlight;
      return;
    }
    if (!m.grounded) {
      c.fallPeak = Math.max(c.fallPeak ?? before.pos.y, m.pos.y);
      return;
    }
    const peak = c.fallPeak;
    const free = c.padFlight;
    c.fallPeak = undefined;
    c.padFlight = false;
    // Moon Boots: no fall damage.
    if ((!this.phys.fallDamage && !lifted) || peak === undefined || free || before.grounded || c.power.moon > 0) return;
    // A landing in a low-gravity zone is as soft as the gravity there.
    const drop = (peak - m.pos.y) * this.phys.gravity * gravityAt(this.gravityZones, m.pos);
    const fell = this.phys.fallDamage && drop > 5 ? (drop - 5) * 9 : 0;
    // The Gravity Inverter's landing and the fall's never add up: the larger of the two.
    const landed = lifted ? LIFT_LANDING.most * clamp((drop - LIFT_LANDING.safe) / (LIFT_LANDING.full - LIFT_LANDING.safe), 0, 1) : 0;
    if (lifted && landed > fell) {
      // (Whoever laid it gets the credit for an enemy; how hard they hit otherwise makes no landing harder. Their own side
      // and they themselves land as hard, on nobody's account, as in any fall: friendly fire has no part in it.)
      const by = this.firedBy(lifted);
      const foe = this.hostile(by, c);
      this.damage(c, foe ? landed / (by.stats.damage * (by.damageTicks > 0 ? DAMAGE_BOOST : 1)) : landed, foe ? by : null, throwableWeaponId('inverter'));
    } else if (fell > 0) this.damage(c, fell, null, 'core.fall');
  }

  /** A weapon's body-zone multiple in this match: the head's under the headshot rule (sim/combatRules.ts). */
  private zoneScale(gp: Gunplay, zone: HitZone): number {
    return zone === 1 ? headMultiple(gp.head, this.combat.headshots) : zoneScale(gp, zone);
  }

  /**
   * A hit on `victim` meets armour (the shot's `ar`: the shooter's armour hit marker and clank): their armour pool, or
   * the mode's (CTF: the flag carrier's armour against the enemy).
   */
  private armouredFor(victim: Combatant, attacker: Combatant | null): boolean {
    return victim.armor > 0 || (!!this.mode?.damageTaken && this.mode.damageTaken(victim, attacker) < 1);
  }

  /** Apply damage through armor and the attacker's damage boost. */
  private damage(victim: Combatant, amount: number, attacker: Combatant | null, weapon: string, head = false, shield = false, blast?: Vec3): void {
    if (!victim.alive || this.phase !== 'playing' || victim.invulnerable) return;
    // Whoever gets the credit: the attacker while they are still in their place. A round in flight whose shooter has
    // left (firedBy) is still theirs for every rule below (friendly fire, spawn protection, their damage), and
    // nobody's for the rest: no marker, damage number, assist, heal or kill for whoever has their slot (A3 / BT04).
    const credit = attacker && this.here(attacker) ? attacker : null;
    // Overdrive: nothing hurts them (a fall out of the map still kills).
    if (victim.power.overdrive > 0) return;
    // Shut inside a sealed vehicle (the Tank): nothing from outside reaches the crew; they die with it (destroyMount).
    if (this.sheltered(victim)) return;
    if (this.mode?.blocksDamage?.(victim, attacker)) return;
    // Spawn protection (content/match-play.json): nobody else's damage gets through until it runs out or they fire.
    if (attacker && attacker !== victim && this.shielded(victim)) return;
    if (this.classes) amount = this.classes.adjustDamage(victim, attacker, weapon, amount);
    // Lethality (spec §10): one systemic multiple, so every weapon keeps its identity.
    amount *= lethalityScale(this.rules);
    // Combat rules (sim/combatRules.ts): the damage scale on what someone deals; the health scale as effective health of players and bots.
    if (attacker) amount *= this.combat.damageScale;
    if (!victim.npc) amount /= this.combat.healthScale;
    if (amount <= 0) return;
    // No friendly fire; hazards (no attacker) and your own grenades still hurt.
    if (attacker && attacker !== victim && !this.hostile(attacker, victim)) {
      // Friendly fire (team modes and co-op, when the match turns it on): players hurt teammates, NPCs never do.
      const ff = this.rules.friendlyFire ?? 'off';
      if (ff === 'off' || attacker.npc || victim.npc) return;
      if (ff === 'half') amount *= 0.5;
    }
    if (attacker?.npc && !victim.npc) amount *= NPC_DAMAGE_TO_PLAYERS;
    if (attacker?.npc) amount *= (NPC_ROLE_SPECS[attacker.npc.role].damage ?? 1) * attacker.npc.damage;
    // Character stats: the attacker's damage dealt (melee strength for a melee hit), the victim's armor.
    else if (attacker && attacker !== victim) amount *= isMeleeWeapon(weapon) ? attacker.stats.melee : attacker.stats.damage;
    if (victim.stats.armor > 0) amount *= 1 - victim.stats.armor;
    // The mode's armour (CTF: the flag carrier's, FLAG_CARRIER_ARMOUR).
    const modeArmour = this.mode?.damageTaken?.(victim, attacker) ?? 1;
    amount *= modeArmour;
    // A hit that met the face of the shield on their off arm (in hand, or beside a blade: sim/offhand.ts, a hit shape of
    // its own, sim/hitbox.ts) loses the shield's block share. Blasts and what got round it don't.
    // What it stopped comes off the shield (a blast's share `guard.blast` times over), and it may break.
    if (shield) {
      const keep = this.shieldKeep(victim);
      this.wearShield(victim, amount * (1 - keep), blast);
      amount *= keep;
    }
    let dmg = attacker && attacker !== victim && attacker.damageTicks > 0 ? amount * DAMAGE_BOOST : amount;
    const hit = dmg;
    if (victim.armor > 0) {
      const absorbed = Math.min(victim.armor, dmg * ARMOR_ABSORB);
      victim.armor -= absorbed;
      dmg -= absorbed;
      // The hit that broke their armour (the armour-break sparks).
      if (victim.armor <= 0.01) {
        victim.armor = 0;
        this.pendingEvents.push({ e: 'hurt', a: 'armor', s: victim.slot, p: [round2(victim.move.pos.x), round2(victim.move.pos.y + 1.2 * victim.size), round2(victim.move.pos.z)] });
      }
    }
    // A heavy hit (content/match-play.json heavyHit): the big-hit effect on them, the screen edge if it's you.
    if (credit && credit !== victim && hit >= MATCH_PLAY.heavyHit) this.pendingEvents.push({ e: 'hurt', a: 'big', s: victim.slot, k: credit.slot, n: Math.round(hit), p: [round2(victim.move.pos.x), round2(victim.move.pos.y + 1.1 * victim.size), round2(victim.move.pos.z)] });
    const armoured = dmg < hit || modeArmour < 1;
    // Vampire: a share of what the hit took off them (never more than they had) comes back to the attacker.
    if (credit && attacker && attacker !== victim && attacker.alive && attacker.power.vampire > 0 && this.hostile(attacker, victim)) {
      const took = Math.min(hit, Math.max(0, victim.health) + (hit - dmg));
      attacker.health = Math.min(attacker.maxHealth, attacker.health + took * VAMPIRE_SHARE);
    }
    // The death recap (people only): what hit them lately, no more than they had left (armour included).
    if (victim.kind === 'human' && hit > 0) {
      const list = (victim.taken ??= []);
      while (list.length && (list[0]![0] < this.tick - RECAP_SECONDS * TICK_RATE || list.length >= 64)) list.shift();
      list.push([this.tick, credit && credit !== victim ? credit.slot : -1, weapon, Math.min(hit, Math.max(0, victim.health) + (hit - dmg)), head ? 1 : 0]);
    }
    victim.health -= dmg;
    victim.hurtAt = this.tick;
    if (this.hostileHit(victim, attacker)) victim.enemyHitAt = this.tick;
    if (credit && attacker && attacker !== victim) {
      // Assists (every mode; sim/squadScores.ts): a player's or bot's hit on an enemy (a player, a bot or an NPC).
      if (!attacker.npc && this.hostile(attacker, victim)) this.assistHits.hurt(attacker.slot, victim.slot, this.tick);
      const k = victim.size;
      const at = { x: victim.move.pos.x, y: victim.move.pos.y + (head ? 1.75 : 1.2) * k, z: victim.move.pos.z };
      this.noteDealt(attacker, hit, (head ? 1 : 0) | (armoured ? 2 : 0) | (victim.health <= 0 ? 4 : 0), at, victim.slot);
    }
    // A hard hit knocks a zipline rider off the line (keeping the ride's momentum).
    if (victim.move.zip !== undefined && dmg >= ZIP.knockDamage) victim.move = leaveZipline(this.ziplines, victim.move);
    if (victim.health <= 0) this.kill(victim, credit === victim ? null : credit, weapon, head);
  }

  /**
   * Damage numbers (a HUD option): what a human player's hit did, summed per target per tick, kept for the last few
   * snapshots (privateState `dd`). `key` tells targets apart (a combatant's slot, or -1 - a body's handle).
   */
  private noteDealt(attacker: Combatant, amount: number, flags: number, at: Vec3, key: number): void {
    if (attacker.kind !== 'human' || !(amount > 0)) return;
    const list = (attacker.dealt ??= []);
    const last = list[list.length - 1];
    if (last && last[0] === this.tick && last[6] === key) {
      last[1] += amount;
      last[2] |= flags;
      return;
    }
    while (list.length && (list[0]![0] < this.tick - DEALT_KEEP_TICKS || list.length >= 24)) list.shift();
    list.push([this.tick, amount, flags, at.x, at.y, at.z, key]);
  }

  /**
   * A round struck a body: on a target (a breakable board, crate or barrel), the shooter sees what it would do to a body.
   * A Practice Target (map v55) counts the zone it struck as a player's hit boxes do (`gp`: the weapon's head and legs
   * multiples) and reports the hit to everyone (sim/scenario.ts targetHit: the shooter's readout, its ring and fall).
   */
  private noteTargetHit(owner: Combatant | null, handle: number, amount: number, at: Vec3, gp?: Gunplay): void {
    const zone = this.scenario.targetZone(handle, at);
    if (zone !== null) {
      const n = amount * (gp ? this.zoneScale(gp, zone) : 1) * this.combat.damageScale;
      this.scenario.targetHit(handle, n, zone, owner?.slot ?? null, owner ? hypot(at.x - owner.move.pos.x, at.y - owner.move.pos.y, at.z - owner.move.pos.z) : 0);
      if (owner?.kind === 'human') this.noteDealt(owner, n, 8 | (zone === 1 && headshotsCount(this.combat) ? 1 : 0), at, -1 - handle);
      return;
    }
    if (owner?.kind === 'human' && this.scenario.shootableTarget(handle)) this.noteDealt(owner, amount, 8, at, -1 - handle);
  }

  private kill(victim: Combatant, killer: Combatant | null, weapon: string, head = false): void {
    // A death counts once (match integrity): a body already down (or waiting for its spawn wave) is no kill, death,
    // score, award or feed line again, whichever path reached it (a hit, a fall, a wreck, the respawn key).
    if (!victim.alive) return;
    // A killer who has left the match (their round, blast or wreck landed after): the death counts, for nobody. Never
    // whoever has their slot now (A3 / BT04).
    if (killer && !this.here(killer)) killer = null;
    victim.hold = undefined;
    this.leaveMount(victim, false);
    victim.alive = false;
    victim.health = 0;
    if (!victim.npc) this.dropWeapon(victim);
    // A team kill (friendly fire on: a teammate downed by your round, blast, grenade, vehicle, turret or burn; every
    // source ends here): marked in the kill feed (`tk`) for everyone, and nothing rewarding. No kill, no score, no
    // streak (it ends the killer's), no streak reward, no kill confirmation, no callout or award credit, no Roulette
    // or mode credit. Kills never go down.
    const teamKill = !!killer && killer !== victim && !this.hostile(killer, victim);
    // Assists (every mode): everyone else who hurt them lately, on a kill a player or bot scores (not a team kill,
    // a fall, or an NPC's). Each assister's own count (the scoreboard's A); never the team score.
    const assistFor = killer && killer !== victim && !killer.npc && !teamKill ? killer.slot : null;
    const assisters = this.assistHits.take(assistFor, victim.slot, this.tick, TICK_RATE).filter((a) => !!this.slots[a]);
    for (const a of assisters) this.slots[a]!.assists++;
    this.pendingEvents.push({ e: 'kill', killer: killer?.slot ?? null, victim: victim.slot, weapon, ...(head && !teamKill ? { hs: 1 as const } : {}), ...(teamKill ? { tk: 1 as const } : {}), ...(assisters.length ? { as: assisters } : {}) });
    if (victim.kind === 'human') this.recap(victim, killer, weapon);
    // Only players score; NPC kills of players count as the player's death.
    if (killer && !killer.npc && !teamKill) {
      killer.kills++;
      this.creditTeam(killer.faction, 1);
      this.mode?.creditKill?.(killer);
    }
    if (killer && killer !== victim && !teamKill) killer.bot?.onKill(this.tick);
    victim.streak = 0;
    if (teamKill) {
      killer!.streak = 0;
      this.awards.endStreak(killer!.slot);
      this.roulette?.endStreak(killer!);
    } else if (killer && killer !== victim && !killer.npc && killer.alive) {
      killer.streak = (killer.streak ?? 0) + 1;
      this.streakReward(killer);
    }
    // Whoever gets credit for it: nobody for a team kill (the death still counts).
    const credited = teamKill ? null : killer;
    if (!victim.npc) {
      // Awards and callouts (sim/awards.ts): a scoring kill, else just a death (a fall, their own grenade, a team kill).
      const scored = !!credited && credited !== victim && !credited.npc;
      for (const call of this.awards.kill(scored ? credited!.slot : null, victim.slot)) this.pendingEvents.push({ e: 'callout', ...call });
      // Fireteams' squad scores (Part 3): the kill and its assists, to each player and the squad they're in.
      if (this.fireteams) this.fireteams.scores.credit(scored ? credited!.slot : null, victim.slot, assisters, this.squadIdOf);
    }
    if (victim.npc) {
      victim.npc.removeAt = this.tick + TICK_RATE * 2;
      this.encounters.onNpcKilled(victim.slot, credited?.slot ?? null);
      return;
    }
    victim.deaths++;
    // Spawn choice: a fresh body here, downed by an enemy who may still be watching (sim/spawns.ts SpawnChoice.deaths).
    if (killer && killer !== victim && !teamKill) {
      this.recentDeaths.push({ pos: { ...victim.move.pos }, tick: this.tick });
      if (this.recentDeaths.length > SPAWN_DEATHS_KEPT) this.recentDeaths.shift();
    }
    // The team brain prices the corridors near where a teammate fell up for a minute (route variety: death cost).
    if (this.teams && victim.faction) this.director?.noteDeath(victim.faction, victim.move.pos, this.tick);
    // Zombies: the fallen sit out the rest of the wave.
    victim.respawnTick = this.zombies ? Infinity : this.tick + this.rules.respawnDelayTicks;
    // Suicides (falls, own grenades, traps) are just a death, counted for stats.
    if (!killer) victim.selfKills++;
    this.scenario.playerKilled(victim.slot, killer?.slot ?? null);
    if (this.isLeader(victim)) this.leaderDown(victim, credited);
    this.mode?.onKill(victim, credited);
    if (this.roulette) {
      const scorer = killer && !killer.npc && killer !== victim && !teamKill ? killer : null;
      const r = this.roulette.onKill(victim, scorer, !!scorer);
      if (scorer && r.bonus) {
        scorer.kills += r.bonus;
        this.creditTeam(scorer.faction, r.bonus);
      }
      if (scorer && r.swap && scorer.alive) this.swapLook(scorer, r.swap);
      for (const b of [victim, scorer]) if (b?.kind === 'bot' && !b.alive) this.roulette.botChoose(b, this.botBodyStyle(b));
    }
    // (Last Man Standing counts rounds won, not kills: its mode ends the match.)
    if (!credited || credited.npc || this.rules.scoreLimit <= 0 || (this.mode && !this.teams)) return;
    const score = this.teams && credited.faction ? (this.teamScores().get(credited.faction) ?? 0) : credited.kills;
    if (score >= this.rules.scoreLimit) this.scoreLimitReached();
  }

  /** A score reached the limit during this tick's play: the round ends once the whole tick has counted (scoreLimitReached). */
  private limitReached = false;
  /** Inside step()'s play: a score limit reached now waits for the tick's end. */
  private stepping = false;

  /**
   * A score reached the match's limit (owner, 2026-12-15; audit ME01, ME03). The whole tick counts before the result:
   * during step(), every other credit of the same tick still applies (falls, burns, captures in any slot order), then
   * the round ends at the tick's end and the scores decide it (higher wins, level is a draw); nothing scores after.
   * Outside a step (a host command, a test), at once.
   */
  private scoreLimitReached(): void {
    if (this.stepping) this.limitReached = true;
    else this.endRound();
  }

  // ---------------------------------------------------------------- pickups

  private collectPickups(c: Combatant): void {
    for (const p of this.pickups) {
      if (!p.enabled || p.ruledOut || this.tick < p.availableAt) continue;
      // Spears only: no other weapons, ammo or grenades to pick up.
      if (restrictedWeapons(this.rules) && (p.item.effect.kind === 'weapon' || p.item.effect.kind === 'ammo' || p.item.effect.kind === 'throwable')) continue;
      if (horizontalDistance(p.pos, c.move.pos) > PICKUP_RADIUS || Math.abs(p.pos.y - c.move.pos.y) > 1.5) continue;
      if (!this.applyItem(c, p.item)) continue;
      p.availableAt = this.tick + p.respawnTicks;
      this.pendingEvents.push({ e: 'pickup', s: c.slot, id: p.id, item: p.item.id });
      this.scenario.pickupTaken(p.id, c.slot);
      // A random pickup comes back as another weapon of its category.
      this.reroll(p);
    }
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i]!;
      if (horizontalDistance(d.pos, c.move.pos) > PICKUP_RADIUS || Math.abs(d.pos.y - c.move.pos.y) > 1.5) continue;
      if (!this.takeDrop(c, d)) continue;
      this.pendingEvents.push({ e: 'pickup', s: c.slot, id: `drop_${d.id}`, item: d.item.id });
      if (!dropSpent(d)) continue;
      this.drops.splice(i--, 1);
    }
  }

  /**
   * A fallen player's or bot's primary with ammo left drops at the body (rules.dropWeapons; sim/drops.ts):
   * the weapon in hand unless it's part of the starting loadout, else their best one with ammo. It lies on
   * the ground below them (none over the void) for DROP_LIE_SECONDS; past MAX_DROPS the oldest goes.
   */
  private dropWeapon(c: Combatant): void {
    if (!dropsInPlay(this.rules)) return;
    // Never what everyone spawns with (the set's, else the mode's) or the class's own; only the weapon set's weapons.
    const set = this.weaponSet;
    const defaults = new Set([...(set ? setSpawnWeapons(set, this.rules) : this.rules.startingWeapons), ...(c.cls ? CLASS_DEFS[c.cls.id].weapons : []), ...(thematicLoadout(c.look) ?? [])]);
    const w = chooseDrop(c.weapons.values(), c.weapons.get(c.current), defaults, (def) => setAllowsDrop(set, def.id));
    const item = w && dropItem(w.def);
    if (!w || !item) return;
    const at = c.move.pos;
    const pos = this.dropSpot(at);
    if (!pos) return;
    if (this.drops.length >= MAX_DROPS) this.drops.splice(0, this.drops.length - MAX_DROPS + 1);
    this.drops.push({ id: this.nextDropId++, def: w.def, item, mag: w.mag, reserve: w.reserve, alt: w.alt, pos, yaw: c.yaw, until: this.tick + Math.round(DROP_LIE_SECONDS * TICK_RATE), ...this.dropFall(at.y, pos.y) });
    // (The fallen's inventory stays as it was until they respawn with a fresh loadout: the rest is recycled.)
  }

  /**
   * Picking up a dropped weapon: someone without it gets it with exactly the ammo it held (and comes up like a
   * map pickup's); someone with it takes its ammo as far as their reserve has room. False: nothing taken.
   */
  private takeDrop(c: Combatant, d: WeaponDrop): boolean {
    const code = weaponCode(d.def);
    const owned = c.weapons.get(code);
    if (owned && !owned.off && this.canPair(c, d.def)) {
      // The second of a gun they hold: a pair, its magazine the drop's; the drop's reserve tops theirs up, and it goes.
      this.makePair(c, owned, d.mag);
      d.mag = 0;
      takeDropAmmo(owned, d);
      d.mag = d.reserve = d.alt = 0;
      d.until = -1;
      return true;
    }
    if (owned) return takeDropAmmo(owned, d);
    c.weapons.set(code, { def: d.def, mag: Math.min(d.def.magazine, d.mag), reserve: Math.min(d.def.reserveMax, d.reserve), alt: d.alt });
    d.mag = d.reserve = d.alt = 0;
    // Into the inventory; in hand only with no gun held (pickupTakesHand).
    if (pickupTakesHand(weaponByCode(c.current), d.def)) this.switchTo(c, code);
    // Taken whole: it goes (a heat weapon has no ammo to run out of).
    d.until = -1;
    return true;
  }

  /** A drop's fall (shown by clients for DROP_FALL_TICKS): from `from` down to `to`, when it fell any way. */
  private dropFall(from: number, to: number): Pick<WeaponDrop, 'fromY' | 'fellAt'> {
    return from - to > 0.05 ? { fromY: from, fellAt: this.tick } : {};
  }

  /** Vehicles' and turrets' boxes: a drop never lies on them (they drive off or go). */
  private readonly mountBody = (handle: number): boolean => this.mounts.some((m) => m.body.handle === handle);

  /**
   * Where a weapon dropped at `at` lies (owner, 2026-11-27): on the first walkable top surface under the spot (a
   * floor inside a building, the ground under a mid-air death; a rider's just beside the vehicle), never on a vehicle
   * or a turret. Over nothing (off a ledge into the void), the nearest floor within DROP_SHORE in sight of the spot and
   * about level with it. In water (or lava, acid, swamp) none: shore drops drew bots off their routes (Sunken
   * Kingdom's CTF survey, seeds 1-10: 1 match of 10 with a capture against 4 before; none in water, 6).
   */
  private dropSpot(at: Vec3): Vec3 | null {
    const wet = (x: number, y: number, z: number) => this.liquids.length > 0 && !!liquidAt(this.liquids, { x, y: y + 0.15, z });
    const lies = (x: number, y: number, z: number, reach: number): Vec3 | null => {
      const d = this.physics.dropGround({ x, y, z }, reach, this.mountBody);
      return d === null ? null : { x, y: y - d, z };
    };
    if (wet(at.x, at.y, at.z)) return null;
    const top = at.y + 0.5;
    const under = lies(at.x, top, at.z, DROP_REACH);
    if (under) {
      if (wet(under.x, under.y, under.z)) return null;
      // Under a vehicle (a rider's seat over its bed): just beside it, on the seat's side, where it can be seen and taken.
      const out = this.besideMount(under);
      const beside = out && lies(out.x, Math.max(top, out.y + DROP_CLIMB), out.z, DROP_REACH);
      // (About level with the ground under it, and dry: not on a wall the vehicle is parked against, nor down a drop.)
      return beside && Math.abs(beside.y - under.y) < 0.6 && !wet(beside.x, beside.y, beside.z) ? beside : under;
    }
    // Over nothing: the nearest dry floor around, in sight and about level (the ledge fallen off).
    for (let r = 1; r <= DROP_SHORE; r++) {
      let best: Vec3 | null = null;
      let bestD = Infinity;
      const n = 8 + r * 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const x = at.x + Math.cos(a) * r;
        const z = at.z + Math.sin(a) * r;
        const p = lies(x, at.y + DROP_CLIMB, z, DROP_CLIMB * 2);
        if (!p || wet(p.x, p.y, p.z) || !this.physics.lineOfSight({ x: at.x, y: at.y + 0.6, z: at.z }, { x, y: p.y + 0.6, z })) continue;
        const d = Math.abs(p.y - at.y);
        if (d < bestD) {
          best = p;
          bestD = d;
        }
      }
      if (best) return best;
    }
    return null;
  }

  /** A spot on the ground under a mount's hull: the nearest spot just outside its footprint (else null). */
  private besideMount(p: Vec3): Vec3 | null {
    for (const m of this.mounts) {
      if (!m.alive) continue;
      const [hx, hy, hz] = m.def.half;
      if (p.y < m.pos.y - 0.5 || p.y > m.pos.y + hy * 2) continue;
      const s = Math.sin(m.yaw);
      const c = Math.cos(m.yaw);
      // Into the hull's own axes (sim/mounts.ts mountToWorld: right is (cos, -sin), forward (sin, cos)).
      const dx = p.x - m.pos.x;
      const dz = p.z - m.pos.z;
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      if (Math.abs(lx) > hx || Math.abs(lz) > hz) continue;
      const side = hx - Math.abs(lx) <= hz - Math.abs(lz);
      const o: [number, number, number] = side ? [(lx < 0 ? -1 : 1) * (hx + DROP_BESIDE), 0, lz] : [lx, 0, (lz < 0 ? -1 : 1) * (hz + DROP_BESIDE)];
      return mountToWorld({ x: m.pos.x, y: p.y, z: m.pos.z }, m.yaw, o);
    }
    return null;
  }

  /**
   * Dropped weapons lying past their time go. Twice a second each is checked for what it lies on: gone (a crate
   * broken, a door swung, a wall knocked down), it falls to what is under it now (or goes, with nothing).
   */
  private stepDrops(): void {
    if (!this.drops.length) return;
    if (this.tick % DROP_SETTLE_TICKS === 0) {
      for (const d of this.drops) {
        if (this.physics.dropGround({ x: d.pos.x, y: d.pos.y + 0.3, z: d.pos.z }, 0.45, this.mountBody) !== null) continue;
        const pos = this.dropSpot({ x: d.pos.x, y: d.pos.y - 0.2, z: d.pos.z });
        if (!pos) {
          d.until = -1;
          continue;
        }
        Object.assign(d, this.dropFall(d.pos.y, pos.y));
        d.pos = pos;
      }
    }
    const keep = this.drops.filter((d) => d.until > this.tick);
    if (keep.length !== this.drops.length) this.drops.splice(0, this.drops.length, ...keep);
  }

  /** Dropped weapons lying now, for the snapshot (`dw`): [id, item ID, x, y, z, yaw]. */
  dropSnapshots(): ([number, string, number, number, number, number] | [number, string, number, number, number, number, number])[] {
    // (A drop that just fell carries the height it fell from for a moment: clients show the fall.)
    return this.drops.map((d) => (d.fromY !== undefined && d.fellAt !== undefined && this.tick - d.fellAt < DROP_FALL_TICKS ? [d.id, d.item.id, r3(d.pos.x), r3(d.pos.y), r3(d.pos.z), r3(d.yaw), r3(d.fromY)] : [d.id, d.item.id, r3(d.pos.x), r3(d.pos.y), r3(d.pos.z), r3(d.yaw)]));
  }

  /**
   * Work out what each pickup rolls from (the weapon set, its own category, or the host's mix-up), and roll those afresh
   * whose pool changed: guns together, spread out (dealOpening).
   */
  private repool(): void {
    const guns: PickupState[] = [];
    for (const p of this.pickups) {
      const pool = setPickupPool(this.weaponSet, p.entity, !!this.rules.mixPickups);
      // Pools are shared per category (categoryItems), so the same pool is the same array.
      if (pool === p.pool) continue;
      p.pool = pool;
      if (!pool) p.item = p.placed;
      else if (this.varied(p)) guns.push(p);
      else this.reroll(p);
    }
    const gives = (i: ItemDefinition) => i.effect.kind === 'throwable' && !!THROWABLE_DEFS[i.effect.throwable].projectile.rewind;
    if (this.pickups.some((p) => gives(p.item) || !!p.pool?.some(gives))) this.rewinds = true;
    if (!guns.length) return;
    const lying = this.pickups.filter((p) => p.item.effect.kind === 'weapon' && !guns.includes(p));
    const items = dealOpening(this.seed, guns.map((p) => ({ id: p.id, pos: p.pos, pool: p.pool!, placed: p.placed })), lying);
    guns.forEach((p, i) => {
      p.item = items[i]!;
      p.rolls++;
    });
  }

  /** Whether a pickup's guns are spread out: rolled by the weapon set or the host's mix-up. (Standard without it stays as it was.) */
  private varied(p: PickupState): boolean {
    return p.pool?.[0]?.effect.kind === 'weapon' && (!!this.rules.mixPickups || this.weaponSet?.weapons !== undefined);
  }

  /**
   * The next roll of a random pickup (deterministic: the match seed, its ID and its roll count; for guns also who holds
   * and what lies near: rollVaried). A grenade pickup in a set with grenades of its own is dealt from a deck of them
   * (every kind before a repeat), and never the one that lay there.
   */
  private reroll(p: PickupState): void {
    const pool = p.pool;
    if (!pool) return;
    if (this.varied(p)) {
      const by = this.combatants().filter((c) => c.alive && pickupsNear(c.move.pos, p.pos));
      const beside = this.pickups.filter((q) => q !== p && q.enabled && pickupsNear(q.pos, p.pos));
      const holds = (c: Combatant, i: ItemDefinition) => i.effect.kind === 'weapon' && c.weapons.has(weaponCode(getWeapon(i.effect.weapon)));
      p.item = rollVaried(this.seed, p.id, p.rolls++, pool, p.item, (i) => by.reduce((n, c) => n + (holds(c, i) ? 1 : 0), 0), (i) => beside.some((q) => q.item === i));
      return;
    }
    if (pool[0]?.effect.kind !== 'throwable') {
      p.item = rollPickup(this.seed, p.id, p.rolls++, pool, p.item);
      return;
    }
    const rare = this.weaponSet?.rare;
    let item = dealPickup(this.seed, p.id, p.rolls++, pool, rare);
    // (A deck never deals the same twice running; only the first deal can meet what was placed there.)
    if (item === p.item && pool.length > 1) item = dealPickup(this.seed, p.id, p.rolls++, pool, rare);
    p.item = item;
  }

  /** What random pickups hold now, where it isn't what was placed: [pickup ID, item ID] (the snapshot's `pw`). */
  pickupItems(): [string, string][] {
    return this.pickups.filter((p) => p.item !== p.placed).map((p) => [p.id, p.item.id]);
  }

  /** Returns false when the item would be wasted (full health, weapon already maxed), leaving it in place. */
  private applyItem(c: Combatant, item: ItemDefinition): boolean {
    const e = item.effect;
    switch (e.kind) {
      case 'health':
        if (c.health >= c.maxHealth) return false;
        c.health = Math.min(c.maxHealth, c.health + e.amount);
        return true;
      case 'armor':
        if (c.armor >= MAX_ARMOR) return false;
        c.armor = Math.min(MAX_ARMOR, c.armor + e.amount);
        return true;
      case 'ammo': {
        // A typed box fills weapons of that type (fully); the general box gives half a pickup to everything.
        let used = false;
        for (const w of c.weapons.values()) {
          // (A melee weapon with a reserve keeps it for its barrel: the Battle Axe's shells.)
          if (w.def.reserveMax === 0 || (e.ammo && w.def.ammo !== e.ammo)) continue;
          if (w.reserve < w.def.reserveMax) {
            w.reserve = Math.min(w.def.reserveMax, w.reserve + ammoGiven(e.ammo ? w.def.pickupAmmo : Math.ceil(w.def.pickupAmmo / 2), this.combat.ammo));
            used = true;
          }
        }
        // Explosives also refill underbarrel grenades.
        if (!e.ammo || e.ammo === 'explosive') {
          for (const w of c.weapons.values()) {
            const alt = w.def.alt;
            if (alt?.ammo === 'own' && !alt.reload && w.alt < (alt.max ?? 0)) {
              w.alt = Math.min(alt.max ?? 0, w.alt + (e.ammo ? (alt.pickup ?? 1) : 1));
              used = true;
            }
          }
        }
        return used;
      }
      case 'throwable': {
        // (A class whose G is its ability leaves it for a teammate.)
        if (!classCarries(c.cls, e.throwable)) return false;
        const max = THROWABLE_DEFS[e.throwable].max;
        // Carrying the other kind: swap to this one.
        if (c.throwable && c.throwable.kind === e.throwable && c.throwable.count >= max) return false;
        const have = c.throwable?.kind === e.throwable ? c.throwable.count : 0;
        c.throwable = { kind: e.throwable, count: Math.min(max, have + e.count) };
        return true;
      }
      case 'weapon': {
        const def = getWeapon(e.weapon);
        const owned = c.weapons.get(weaponCode(def));
        if (owned) {
          const altMax = def.alt?.ammo === 'own' ? (def.alt.max ?? 0) : 0;
          // Dual wielding: the second of a gun they hold makes a pair (a full magazine), and still gives its ammo.
          const pairs = !owned.off && this.canPair(c, def);
          if (pairs) this.makePair(c, owned, def.magazine);
          else if (owned.reserve >= def.reserveMax && owned.alt >= altMax) return false;
          owned.reserve = Math.min(def.reserveMax, owned.reserve + ammoGiven(def.pickupAmmo, this.combat.ammo));
          owned.alt = Math.min(altMax, owned.alt + (def.alt?.pickup ?? 0));
          return true;
        }
        c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: Math.min(def.reserveMax, ammoGiven(def.pickupAmmo, this.combat.ammo)), alt: def.alt?.ammo === 'own' ? (def.alt.pickup ?? 0) : 0 });
        // Into the inventory; it comes up only when no gun is held (owner, 2026-12-14; pickupTakesHand).
        if (pickupTakesHand(weaponByCode(c.current), def)) this.switchTo(c, weaponCode(def));
        return true;
      }
      case 'jetpack':
        if (c.jetFuel === JET.max) return false;
        c.jetFuel = JET.max;
        return true;
      case 'glider':
        if (c.glider) return false;
        c.glider = true;
        return true;
      case 'uav':
        this.uavUntil.set(this.uavSide(c), this.tick + e.seconds * TICK_RATE);
        this.pendingEvents.push({ e: 'msg', text: `${c.name}: UAV online`, secs: 3 });
        return true;
      case 'disc':
        // Only for disc throwers; a fresh one replaces what's left of the last.
        if (![...c.weapons.values()].some((w) => w.def.projectile?.disc)) return false;
        c.discPower = { kind: e.power, shots: DISC_POWER_SHOTS };
        return true;
      case 'powerup':
        if (e.powerup === 'speed') c.speedTicks = e.seconds * TICK_RATE;
        else if (e.powerup === 'damage') c.damageTicks = e.seconds * TICK_RATE;
        else c.power[e.powerup] = e.seconds * TICK_RATE;
        // Bottomless Mag: full at once (Match.applyInputs keeps it so).
        if (e.powerup === 'bottomless') {
          const w = c.weapons.get(c.current);
          if (w) fillMagazine(w);
          this.cancelReload(c);
        }
        return true;
    }
  }

  // ---------------------------------------------------------------- lifecycle

  /**
   * Spawn at the best spawn point (sim/spawns.ts pickSpawn: far from living
   * enemies, out of their sight, nobody standing on it, not used in the last
   * few seconds), with a little randomness among near-equal choices. In team
   * modes a team uses its own spawns when the map has any, and usually
   * spawns beside a teammate out of the fight (squad spawn).
   */
  private spawn(c: Combatant): void {
    if (this.teamMoves.size) this.commitTeamMove(c);
    this.ensureSpawnCapacity();
    const relook = this.relookOnSpawn(c);
    const enemies: Vec3[] = [];
    const occupants: Vec3[] = [];
    // Free-for-all parties (net/party.ts): the members aren't a danger the spawn avoids, and it leans their way.
    const party = !this.teams && c.party ? this.partyNear(c) : null;
    for (const o of this.actors()) {
      if (!o.alive || o === c) continue;
      occupants.push(o.move.pos);
      if (this.hostile(c, o) && !party?.has(o)) enemies.push(o.move.pos);
    }
    // A mode may say where (Breakthrough: the side's spawn group for the sector in play).
    const forMode = this.mode?.spawnSpots?.(c) ?? null;
    // (A team's spawns: its own, or the other team's once Bomb's or Hostage's sides have swapped: ModeLogic.spawnTeam.)
    const base = c.faction ? this.baseOf(c.faction) : null;
    const own = forMode?.length ? forMode : this.teams && base ? this.spawnPoints.filter((sp) => sp.team === base) : [];
    const shared = this.spawnPoints.filter((sp) => sp.team === null);
    // A team without spawns of its own (more teams than the map has bases) uses the shared ones, else anyone's, farthest from enemies.
    // Free-for-all: the shared points, or every point on the map (team bases too) when there are fewer shared points
    // than players, so everyone gets a point of their own (owner, 2026-11-18: "not all clumped on one another").
    const ffaAll = !this.teams && shared.length < this.combatants().length;
    const candidates = own.length ? own : shared.length && !ffaAll ? shared : this.spawnPoints;
    // Team modes on shared spawns: the sides rotate. Spawns near teammates out of a fight win, and each side keeps its
    // own end of the map (SpawnSides) wherever the fight has moved: no spawn flips. (On a side's own spawns, the
    // squad spawn below puts them beside a teammate.)
    const rotating = !!this.teams && c.faction !== null && !own.length;
    const calm = this.tick - TICK_RATE * 4;
    const mates = rotating && c.faction ? this.combatants().filter((o) => o !== c && o.alive && o.faction === c.faction && (o.hurtAt ?? -Infinity) < calm).map((o) => o.move.pos) : undefined;
    const side = rotating && base ? this.spawnSides.of(base) : null;
    // Made-up spawn points on a side: the ones nearer the side's base are preferred (they are on its own third anyway).
    const home = own.length && own.some((sp) => sp.generated) && base ? this.sideHome(base) : null;
    const partyAt = party?.size ? [...party].filter((o) => (o.hurtAt ?? -Infinity) < calm).map((o) => o.move.pos) : [];
    const mined = this.minedFor(c);
    const choice: SpawnChoice = { tick: this.tick, candidates, lastUsed: this.spawnUsed, enemies, occupants, ...(mates ? { mates } : {}), ...(partyAt.length ? { party: partyAt } : {}), home, side, deaths: this.recentDeaths, ...(mined ? { mined } : {}), sees: (a, b) => this.sees(a, b), rng: this.rng };
    const pick = pickSpawn(choice);
    let best: SpawnSpot | undefined = candidates[pick];
    // Every spawn point taken (more players than points): beside the chosen one, clear of whoever is on it; with no room
    // there, beside the next best that has some (SPAWN-DOUBLE); failing that a body's width from the others will do;
    // then the same beside a less safe point; and only when there isn't even that, on the chosen one itself.
    if (best && spawnTaken(best, { occupants, lastUsed: this.spawnUsed, tick: this.tick })) {
      const chosen = best;
      const beside = (by: SpawnSpot, apart: number): boolean => {
        const near = this.besideSpot(by.pos, by.yaw, occupants, apart);
        if (!near) return false;
        this.spawnUsed.set(by, this.tick);
        best = { ...by, pos: near };
        return true;
      };
      if (!beside(chosen, SPAWN_TAKEN)) {
        // (The chosen one had no room at the full distance just now: it is asked again only for a body's width.)
        const others = otherSpawns(choice, chosen);
        if (!others.some((by) => beside(by, SPAWN_TAKEN)) && ![chosen, ...others].some((by) => beside(by, PLAYER.radius * 2))) {
          // Full to the last place (a server filled past the map's sizes): a less safe point before a teammate's body.
          otherSpawns(choice, chosen, false).some((by) => !others.includes(by) && beside(by, PLAYER.radius * 2));
        }
      }
    }
    // Team modes: usually beside a teammate who's out of the fight and out of enemy sight, else the safest spawn point.
    // Fireteams: a squadmate beside its leader when that's safe, else at the team's spawn.
    const leader = this.fireteamSpawn(c);
    const squad = leader !== undefined ? leader : this.teams && this.rules.squadSpawn !== false && this.rng() < 0.7 ? this.squadSpawnSpot(c) : null;
    if (!squad && best && candidates.includes(best)) this.spawnUsed.set(best, this.tick);
    // Play from here: until play begins, this player's lives start where MapMaker's camera was (startHere).
    const at = c.startAt;
    const sp: Pick<SpawnSpot, 'pos' | 'yaw' | 'facing'> = at ? { pos: at.pos, yaw: at.yaw } : (squad ?? best ?? { pos: { x: 0, y: 0, z: 0 }, yaw: 0 });
    const facing = sp.facing ?? sp.yaw;
    if (rotating && base) this.spawnSides.note(base, sp.pos);
    c.streak = 0;
    c.order = undefined;
    c.move = { pos: { ...sp.pos }, velY: 0, grounded: false };
    // (A step skipped far from everyone, relaxedMove, is owed by the life that skipped it: S02.)
    c.moveOwed = false;
    c.yaw = facing;
    c.pitch = at?.pitch ?? 0;
    c.health = c.maxHealth;
    c.armor = 0;
    c.alive = true;
    c.burnTicks = c.poisonTicks = c.slowTicks = c.frozenTicks = 0;
    c.ice = undefined;
    c.float = c.lifted = c.liftFrom = undefined;
    c.past?.clear();
    c.emp = undefined;
    c.frost = c.reel = undefined;
    c.freezeImmuneUntil = 0;
    c.impact = newImpact();
    c.jetFuel = null;
    c.glider = undefined;
    // A fall cut short by death (shot under a parachute, say) doesn't carry over to the new life.
    c.fallPeak = undefined;
    c.padFlight = false;
    c.breath = 0;
    c.chill = c.bloom = c.windup = c.burstLeft = 0;
    c.semiLatch = c.semiLatch2 = false;
    c.fireBuffer = 0;
    c.gun = newGunState();
    c.reload = c.reload2 = null;
    c.fireCooldown2 = c.reloadTicks2 = 0;
    c.spawns = (c.spawns ?? 0) + 1;
    this.loadout(c, c.spawns);
    c.discPower = undefined;
    c.knockedBy = undefined;
    c.enemyHitAt = undefined;
    c.spawnedAt = this.tick;
    c.facedAt = this.tick;
    c.fireCooldown = 0;
    c.throwCooldown = 0;
    c.reloadTicks = 0;
    c.raiseTicks = 0;
    c.speedTicks = 0;
    c.damageTicks = 0;
    c.power = noPowers();
    c.bumpedAt = -1e9;
    // Classes: the class's loadout, health and speed replace all that.
    this.classes?.onSpawn(c);
    // (A class bot plays its class: bots/weaponRole.ts classJob.)
    if (c.kind === 'bot' && this.director) this.director.planFor(c.slot).cls = c.cls?.id ?? null;
    if (c.hand) this.give(c, c.hand);
    // Roulette: the character's signature weapon in hand, a jackpot's armour, a tiny body, spawn protection.
    const rl = this.roulette && !c.cls && c.kind !== 'npc' ? this.roulette : null;
    if (rl) {
      const sig = rl.signatureFor(c);
      if (sig) this.give(c, sig);
      rl.equip(c);
      if (c.bot) c.bot.playAs(this.bodyProfile(c));
    }
    // Spawn protection: a short shield (content/match-play.json, by mode), dropped the moment they fire. Every
    // respawn, and a first life that begins mid-round (someone joining); not the lives the round opens with (everyone
    // is spread over the spawns, and a round with a start gate holds them in the countdown).
    const midRound = (c.spawns ?? 0) > 1 || this.tick - this.roundBegan > TICK_RATE * 2;
    const shield = c.kind === 'npc' || !midRound ? 0 : spawnProtection(this.rules);
    c.shieldUntil = shield > 0 ? this.tick + Math.round(shield * TICK_RATE) : 0;
    c.bot?.onSpawn(facing);
    this.mode?.onSpawn?.(c);
    const roll = rl?.rollOf(c);
    this.pendingEvents.push({ e: 'spawn', s: c.slot, ...(relook ? { l: c.look } : {}), ...(roll ? { j: roll === 'jackpot' ? (1 as const) : (2 as const) } : {}), ...(rl ? { nx: rl.upcoming(c, 3) } : {}) });
    if (rl && c.kind === 'bot') rl.botChoose(c, this.botBodyStyle(c));
    // Play from here: on foot where you asked (no grid, no plane).
    if (at || this.bare(c)) return;
    // Air drop maps start you (or always spawn you) in the transport plane.
    if (this.mounts.some((m) => m.route && m.airdrop && m.airdrop !== 'off')) this.boardPlane(c);
  }

  /**
   * The weapon set in play (sim/weaponSets.ts, docs/WEAPON_SETS_PLAN.md): the host's (rules.weaponSet), else the map's
   * default, else Standard; null where the weapons are fixed (spears or discs only, Disc Arena).
   */
  get weaponSet(): WeaponSetDef | null {
    return weaponSetInPlay(this.rules, this.map);
  }

  /**
   * The scoped gun a sniper-role Player Bot spawns with in place of its main gun (docs/BOT_AI_PLAN.md Phase B item 5):
   * the weapon set's (Military: the marksman rifle; Sci-fi: the railgun). None in the other sets, where a sniper goes
   * for a scoped pickup first (BotBrain.pickupScore).
   */
  get sniperGun(): string | null {
    return this.weaponSet?.sniper ?? null;
  }

  /**
   * The starting weapons and grenades for life number `life` (a bot waiting for its spawn wave carries them already):
   * the weapon set's (sim/weaponSets.ts setLoadout: its spawn weapons, its random gun for the life, a sniper-role
   * bot's scoped gun, its first grenade), or one spear or a hand of arena discs where the weapons are fixed.
   */
  /**
   * PlayerSnapshot.dw: a pair is drawn. Alive, the weapon in hand has its second gun and it is out (not put away
   * with the fire-mode key), and not from a seat that takes the hands (a driver, a seat with a gun, the plane).
   */
  private pairDrawn(c: Combatant): boolean {
    if (!this.pairs || !c.alive) return false;
    const w = c.weapons.get(c.current);
    if (!w?.off || w.off.away) return false;
    if (c.mount) {
      const seat = this.seatOf(c);
      if (!seat || seat.role === 'driver' || seat.weapon || this.mounts[c.mount.index]?.def.airplane) return false;
    }
    return true;
  }

  private loadout(c: Combatant, life: number): void {
    // (A fresh life's shield is whole: wear stays with the weapon it was on, and a new life's weapons are new.)
    c.weapons = new Map();
    const set = this.weaponSet;
    const kit = set
      ? setLoadout(set, this.rules, { seed: this.seed, slot: c.slot, life, sniper: c.kind === 'bot' && this.director?.roleOf(c.slot) === 'sniper' })
      : { weapons: [this.rules.weapons === 'spears' ? 'core.spear' : ARENA_DISC], throwable: null };
    // The character's thematic loadout in place of the kit's weapons in its slots (sim/characterLoadouts.ts; a
    // class, the Armory's Try it or a Roulette signature, given after, still win).
    for (const id of set ? withThematic(kit.weapons, c.look) : kit.weapons) {
      const def = getWeapon(id);
      c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: Math.min(def.reserveMax, ammoGiven(def.pickupAmmo, this.combat.ammo)), alt: def.alt?.ammo === 'own' ? (def.alt.pickup ?? 0) : 0 });
      c.current = weaponCode(def);
    }
    // A grenade or two of the life's kind, dealt from the set's (frags without a set's own; the rest are pickups after that).
    c.throwable = kit.throwable ? { ...kit.throwable } : null;
  }

  /**
   * The Armory's Try it in the range: `id` in hand now (when alive) and at every spawn after; an unknown weapon is
   * ignored. `swap` (the range's weapon picker: client game/rangePicker.ts): the weapon the last pick put in hand goes,
   * so trying gun after gun doesn't fill your slots with every one of them.
   */
  holdOnSpawn(c: Combatant, id: string, swap = false): void {
    let def: WeaponDefinition;
    try {
      def = getWeapon(id);
    } catch {
      return;
    }
    const was = c.hand;
    c.hand = id;
    if (swap && was && was !== id) {
      try {
        const old = weaponCode(getWeapon(was));
        if (old !== weaponCode(def)) c.weapons.delete(old);
      } catch {
        // (A weapon gone from the tables since: nothing to take away.)
      }
    }
    if (c.alive) this.give(c, id);
  }

  /** A weapon in hand at spawn (Roulette's signature): added full (or topped up when carried), and held. */
  private give(c: Combatant, id: string): void {
    const def = getWeapon(id);
    const code = weaponCode(def);
    c.weapons.set(code, { def, mag: def.magazine, reserve: Math.min(def.reserveMax, ammoGiven(def.pickupAmmo, this.combat.ammo)), alt: def.alt?.ammo === 'own' ? (def.alt.pickup ?? 0) : 0 });
    c.current = code;
  }

  /** How a bot plays its body (Roulette's picks and tokens): a pusher (large, or aggressive), a flanker (small, or a lone wolf). */
  private botBodyStyle(c: Combatant): { push: boolean; flank: boolean } {
    const p = c.bot?.profile;
    const flank = !!p && (p.tags.includes('LONE_WOLF') || p.tags.includes('SNIPER') || p.tags.includes('COWARD'));
    return { push: !!p && !flank && (p.aggression >= 60 || p.tags.includes('BERSERKER')), flank };
  }

  /**
   * A bot whose role was worked out after it spawned (a bot is added, spawns, then the roles are shared out again)
   * takes the loadout of its role at once while it still carries its untouched spawn loadout: a sniper the set's
   * scoped gun, a bot that is no longer one the set's main gun.
   */
  private rearmForRole(c: Combatant): void {
    if (!c.alive || c.kind !== 'bot' || c.cls || this.bare(c) || !this.sniperGun || c.spawnedAt !== this.tick) return;
    const set = this.weaponSet;
    if (!set) return;
    const life = c.spawns ?? 0;
    const kit = (sniper: boolean) => setLoadout(set, this.rules, { seed: this.seed, slot: c.slot, life, sniper }).weapons.join();
    const now = [...c.weapons.values()].map((w) => w.def.id).join();
    const sniper = this.director?.roleOf(c.slot) === 'sniper';
    if (now !== kit(sniper) && now === kit(!sniper)) this.loadout(c, life);
  }

  /** Under spawn protection now (sim/spawns.ts spawnProtection): nobody else's damage gets through. */
  shielded(c: Combatant): boolean {
    return c.alive && this.tick < (c.shieldUntil ?? 0);
  }

  /**
   * Whether spawn protection keeps what `by`'s hit brings besides damage off `c` (owner, 2026-12-27): an enemy's shoves
   * (their vehicle's and their Overdrive's too), freeze, slow, burn and poison. Not their own (rocket jumps), a teammate's or the surroundings' (`by` null).
   */
  private spared(c: Combatant, by: Combatant | null): boolean {
    return !!by && by !== c && this.shielded(c) && this.hostile(by, c);
  }

  /** Spawn points used lately (tick), for the recent-use penalty. */
  private readonly spawnUsed = new Map<SpawnSpot, number>();
  /** Where people died lately (the newest SPAWN_DEATHS_KEPT): a spawn point by a fresh body is a worse one. */
  private readonly recentDeaths: SpawnDeath[] = [];
  /** Team modes on shared spawns: where each side has been spawning lately (each keeps its end of the map). */
  private readonly spawnSides = new SpawnSides();
  /** Players the made-up spawn points were last worked out for. */
  private impromptuFor = 0;

  /**
   * Big matches on maps with too few (or too bunched) spawn points for the
   * players in it: extra points made up from the navmesh (sim/spawns.ts
   * generateSpawns), added to `spawnPoints` for this match only (the map is
   * never changed). Worked out again only when the match grows past the
   * players they were made for; the same map and seed give the same points.
   */
  private ensureSpawnCapacity(): void {
    const sized = this.teams && this.rules.teamSizes?.length ? this.rules.teamSizes.reduce((a, b) => a + b, 0) : 0;
    const players = Math.min(MAX_PLAYER_SLOTS, Math.max(sized, this.combatants().length));
    if (players <= this.impromptuFor || players < IMPROMPTU_MIN_PLAYERS) return;
    // In steps of eight players (a match filling up one bot at a time works this out a few times, not every time).
    const target = Math.min(MAX_PLAYER_SLOTS, Math.ceil(players / 8) * 8);
    this.impromptuFor = target;
    const mapSpots = this.spawnPoints.filter((sp) => !sp.generated);
    const targets = this.teamTargets();
    const planned = [...targets.values()].reduce((a, b) => a + b, 0);
    // At the sizes the match is set up for, those; filled past them, as many as are in it, shared out the same way.
    const share = sized && players <= sized ? 1 : target / Math.max(1, planned);
    const sides = this.teams && !this.turned ? this.teams.map((t) => ({ id: t.id, players: Math.ceil((targets.get(t.id) ?? 1) * share) })) : null;
    const short = spawnShortfall(mapSpots, sides, target);
    if (!short.size) return;
    const avoid = this.map.entities.filter((e) => e.kind === 'trap' || e.kind === 'zone' || e.kind === 'pad' || e.kind === 'portal').map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
    const valid = (p: Vec3): boolean => {
      if (p.y < this.killY + 3) return false;
      if (avoid.some((a) => horizontalDistance(a, p) < 4.5 && Math.abs(a.y - p.y) < 4)) return false;
      if (this.liquids.length && (liquidAt(this.liquids, { x: p.x, y: p.y + 0.3, z: p.z }) || liquidAt(this.liquids, { x: p.x, y: p.y - 0.6, z: p.z }))) return false;
      if (!this.physics.headroom({ x: p.x, y: p.y + 0.05, z: p.z }, PLAYER.height)) return false;
      if (this.physics.raycastWorld({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, 1.5) === null) return false;
      // Not at the edge of a drop: walkable ground all round.
      let around = 0;
      for (const [dx, dz] of [[2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]] as const) {
        const q = this.nav.closestPoint({ x: p.x + dx, y: p.y + 0.5, z: p.z + dz }, { x: 0.6, y: 1.2, z: 0.6 });
        if (q && Math.abs(q.y - p.y) < 1) around++;
      }
      // Nor where nobody gets back from (Skyward's small islands: a server filled past the sizes started people there).
      return around >= 3 && this.inPlay(p);
    };
    const made: SpawnSpot[] = [];
    const allCentre = centroid(mapSpots.map((sp) => sp.pos)) ?? { x: 0, y: 0, z: 0 };
    let k = 0;
    for (const [side, count] of short) {
      const home = side ? this.sideHome(side) : null;
      const away = side ? centroid(mapSpots.filter((sp) => sp.team !== null && sp.team !== side).map((sp) => sp.pos)) : null;
      made.push(
        ...generateSpawns({
          places: this.nav.places(),
          existing: [...mapSpots, ...made],
          side,
          count,
          seed: (this.seed * 2654435761 + 977 * ++k) >>> 0,
          home,
          away,
          faceTo: away ?? allCentre,
          valid,
          reachable: (a, b) => this.nav.findPath(a, b) !== null,
        }),
      );
    }
    this.spawnPoints.length = 0;
    this.spawnPoints.push(...mapSpots, ...made);
  }

  /** Whose spawn points (and end of the map) a team uses now: its own, unless the mode says (ModeLogic.spawnTeam). */
  private baseOf(team: string): string {
    return this.mode?.spawnTeam?.(team) ?? team;
  }

  /** The middle of a side's own spawn points (the map's), or null when it has none. */
  private sideHome(side: string): Vec3 | null {
    return centroid(this.spawnPoints.filter((sp) => sp.team === side && !sp.generated).map((sp) => sp.pos));
  }

  /**
   * Big matches: a bot joining (or starting a round) waits for its spawn wave
   * instead of spawning on the spot (Match.spawnDue): its loadout now, its place
   * when its turn comes, a few bots a tick.
   */
  private queueSpawn(c: Combatant): void {
    c.alive = false;
    c.respawnTick = this.tick;
    this.loadout(c, (c.spawns ?? 0) + 1);
    // Made-up spawn points now, while the match is being set up, not in its first tick.
    this.ensureSpawnCapacity();
  }

  /** Spawn everyone due: people at once, bots a few a tick in big matches (spawnsPerTick), longest-waiting first. */
  private spawnDue(): void {
    const all = this.combatants();
    const budget = spawnsPerTick(all.length);
    let due: Combatant[] | null = null;
    for (const c of all) {
      if (c.alive || this.tick < c.respawnTick || this.mode?.spawnWaits?.(c)) continue;
      if (c.kind === 'human' || budget === Infinity) this.spawn(c);
      else (due ??= []).push(c);
    }
    if (!due) return;
    due.sort((a, b) => a.respawnTick - b.respawnTick || a.slot - b.slot);
    for (let i = 0; i < due.length && i < budget; i++) this.spawn(due[i]!);
  }

  /** In a big match a bot waits for its spawn wave; otherwise it spawns now. */
  private spawnOrQueue(c: Combatant): void {
    if (c.kind === 'bot' && this.combatants().length >= WAVE_MIN_PLAYERS) this.queueSpawn(c);
    else this.spawn(c);
  }

  /**
   * Ends the round; the winner is the top scorer unless scenario logic names
   * one (`null` = nobody). Co-op missions end with an outcome instead.
   */
  /** The map a "Next map" logic action sent everyone on to (a suite map ID; hosts check it), once the round has ended. */
  nextMap: string | null = null;

  private endRound(forced?: number | null, outcome?: 'victory' | 'defeat', next?: string, winTeam?: string | null, why?: RoundWinWhy): void {
    if (this.phase !== 'playing') return;
    if (next) this.nextMap = next;
    const ranked = this.combatants().sort((a, b) => b.kills - a.kills);
    const named = forced === undefined || forced === null ? undefined : this.actor(forced);
    const top = forced === undefined ? ranked[0] : named && !named.npc ? named : undefined;
    const tied = forced === undefined && top && ranked[1] && ranked[1].kills === top.kills;
    this.phase = 'intermission';
    this.phaseEndTick = this.tick + this.rules.intermissionTicks;
    // Switches still waiting end with the match: nobody moves at the next one's start (HU07).
    this.expireTeamMoves(null);
    // The match's awards (and Roulette's), with the round's end: the scoreboard shows them.
    const players = this.combatants().filter((c) => c.kind !== 'npc');
    // (Fireteams: the objective plays of this last tick counted first.)
    if (this.fireteams) this.tallySquads(false);
    const here = new Set(players.map((c) => c.slot));
    const aw = [...this.awards.awards(players.map((c) => c.slot)), ...(this.fireteams ? this.fireteams.scores.awards(this.fireteams.squads, here) : []), ...(this.roulette ? this.roulette.awards(players) : [])];
    if (aw.length) this.pendingEvents.push({ e: 'awards', aw });
    // (Lunar's storm is over with the round.)
    if (this.roulette) this.phys.gravity = this.roulette.calmGravity();
    this.projectiles = [];
    this.bullets = [];
    this.zones = [];
    this.powerBack();
    if (this.teams && !outcome) {
      // Team Deathmatch: the highest team score wins; a tie at the top is a draw (logic can still name a player, whose
      // team wins; a mode can name the team: Breakthrough's attack, or the better of its two rounds).
      const scores = [...this.teamScores()].sort((x, y) => y[1] - x[1]);
      const team = winTeam !== undefined ? winTeam : named && !named.npc ? named.faction : scores.length > 1 && scores[0]![1] === scores[1]![1] ? null : (scores[0]?.[0] ?? null);
      // (A tie-break decided it: CTF after overtime, on flag time or kills.)
      this.pendingEvents.push({ e: 'round_end', winner: null, team, ...(why && team ? { why } : {}) });
      return;
    }
    this.pendingEvents.push(outcome ? { e: 'round_end', winner: null, outcome, ...(next ? { next } : {}) } : { e: 'round_end', winner: top && !tied ? top.slot : null });
  }

  /** Scenario chains: start this player with what they carried from the previous map (score, weapons). */
  applyCarry(c: Combatant, carry: CarryOver): void {
    if (carry.kills !== undefined) c.kills = carry.kills;
    if (carry.deaths !== undefined) c.deaths = carry.deaths;
    if (carry.assists !== undefined) c.assists = carry.assists;
    for (const [id, mag, reserve] of carry.weapons ?? []) {
      let def: WeaponDefinition;
      try {
        def = getWeapon(id);
      } catch {
        continue;
      }
      c.weapons.set(weaponCode(def), { def, mag: Math.max(0, Math.min(def.magazine, mag)), reserve: Math.max(0, Math.min(def.reserveMax, reserve)), alt: def.alt?.max ?? 0 });
    }
  }

  /**
   * Host handoff: the mode's own state from a checkpoint (Breakthrough's `bt`), set by BotFiller.restore and put back
   * by resume() after its reset of the mode (then cleared).
   */
  handedMode: BreakthroughCheckpoint | null = null;
  /** The round the checkpoint says to play (the old host's `mode.roundToPlay()`), used the same way; null: counted from the rounds won. */
  handedRound: number | null = null;
  /**
   * The wave or the hill as the checkpoint has it (`zo`, `kh`), and how old it is (seconds), used the same way; `forts`:
   * Fort Wars is back as it was already (BotFiller.restore), so resume() leaves the mode as it is.
   */
  handedState: (Pick<MatchCheckpoint, 'zo' | 'kh' | 'ls'> & { age: number; forts?: boolean; places?: ReadonlyMap<number, number> }) | null = null;

  /**
   * Host handoff: everyone in the match as they stand now (people, away players and Player Bots), for a
   * successor host to restore (MatchCheckpoint). `keyOf`: a person's hashed key (handoffKey), when known.
   */
  checkpointPlayers(keyOf: (c: Combatant) => string | null, successor: number | null): CheckpointPlayer[] {
    const r = (v: number) => Math.round(v * 100) / 100;
    return this.combatants().map((c) => {
      const person = c.kind === 'human' || !!c.away;
      const key = person ? keyOf(c) : null;
      const held = c.weapons.get(c.current);
      return {
        name: c.away ? c.away.name : c.name,
        kind: person ? 'human' : 'bot',
        ...(key ? { key } : {}),
        // (Idle: still connected, so no such time runs.)
        ...(key && c.away && c.away.until !== null ? { hold: Math.max(0, Math.ceil((c.away.until - this.tick) / TICK_RATE)) } : {}),
        ...(c.slot === successor ? { succ: 1 as const } : {}),
        ...(c.account ? { acct: 1 as const } : {}),
        ...(person && c.party ? { py: c.party } : {}),
        // What everyone sees them as, so nobody changes body with the host: a pick somebody waits for comes back with their
        // own hello (BotFiller.reclaim). Characters dealt by the match are dealt again there: a person's pick, then.
        look: c.risen ?? (person && this.dealsLooks ? (c.ownLook ?? c.look) : c.look),
        team: c.faction,
        k: c.kills,
        d: c.deaths,
        ...(c.selfKills ? { x: c.selfKills } : {}),
        ...(c.objective ? { o: c.objective } : {}),
        ...(c.assists ? { a: c.assists } : {}),
        alive: c.alive,
        ...(c.alive ? { p: [r(c.move.pos.x), r(c.move.pos.y), r(c.move.pos.z)] as [number, number, number], yaw: r(c.yaw), hp: Math.round(c.health), ar: Math.round(c.armor) } : {}),
        w: [...c.weapons.values()].map((w): [string, number, number] => [w.def.id, w.mag, w.reserve]),
        ...(held ? { cur: held.def.id } : {}),
        kit: this.kitOf(c),
        ...((t) => (t && tallied(t) ? { sp: tallyRow(t) } : {}))(this.fireteams?.scores.player(c.slot)),
      };
    });
  }

  /** Host handoff: what `c` carries besides its weapons' magazines and reserves (restoreCombatant gives it back). */
  private kitOf(c: Combatant): CheckpointKit {
    const of = (n: (w: WeaponState) => number | undefined): [string, number][] =>
      [...c.weapons.values()].flatMap((w): [string, number][] => {
        const v = n(w);
        return v === undefined ? [] : [[w.def.id, v]];
      });
    const a = of((w) => w.alt || undefined);
    const p = of((w) => w.off?.mag);
    const s = of((w) => (w.wear === undefined ? undefined : Math.round(w.wear * 1000) / 1000));
    return {
      ...(a.length ? { a } : {}),
      ...(p.length ? { p } : {}),
      ...(s.length ? { s } : {}),
      ...(c.throwable ? { g: [c.throwable.kind, c.throwable.count] as [string, number] } : {}),
      ...(c.jetFuel !== null ? { j: c.jetFuel } : {}),
      ...(c.breath ? { br: c.breath } : {}),
      ...(c.glider ? { gl: 1 as const } : {}),
    };
  }

  /**
   * Host handoff (Fireteams follow-ups): the squads as they stand, their members and leader by their index in
   * `checkpointPlayers`' list (the same order: `combatants()`), with each squad's points. Undefined: no squads.
   */
  checkpointSquads(): CheckpointSquad[] | undefined {
    const ft = this.fireteams;
    if (!ft?.squads.length) return undefined;
    const index = new Map(this.combatants().map((c, i) => [c.slot, i]));
    const out: CheckpointSquad[] = [];
    for (const q of ft.squads) {
      const m = q.members.map((slot) => index.get(slot)).filter((i): i is number => i !== undefined);
      if (!m.length) continue;
      const l = q.leader !== null ? (index.get(q.leader) ?? -1) : -1;
      out.push({ m, l, t: tallyRow(ft.scores.squad(q.id)), ...(q.human ? { h: 1 as const } : {}) });
    }
    return out.length ? out : undefined;
  }

  /**
   * Host handoff (Fireteams follow-ups): the squads and points a checkpoint carried, put back once its players are in
   * (`placed`: each checkpoint player's index → their new place). The squads are made again as they were (in their
   * order, members and leader), each with its points, and every player gets their own points back, so nothing starts
   * from zero; the next `sync` brings them in line with whoever is here (a person still away: a bot leads their squad
   * until they're back, as for anyone away).
   */
  restoreSquads(cp: MatchCheckpoint, placed: ReadonlyMap<number, Combatant>): void {
    const size = this.rules.fireteams;
    if (!size || !this.teams || !fireteamMode(this.rules.mode)) return;
    if (!this.fireteams || this.fireteams.size !== size) {
      this.fireteams = new Fireteams(size);
      this.rolesFor = -1;
    }
    const ft = this.fireteams;
    this.squadsDirty = true;
    cp.players.forEach((p, i) => {
      const c = placed.get(i);
      if (c && p.sp) ft.scores.restorePlayer(c.slot, tallyOf(p.sp));
    });
    const list = (cp.squads ?? []).map((q) => {
      const lead = q.l >= 0 ? placed.get(q.l) : undefined;
      const first = lead ?? q.m.map((i) => placed.get(i)).find((c) => !!c?.faction);
      const team = first?.faction ?? null;
      const members = q.m.map((i) => placed.get(i)).filter((c): c is Combatant => !!c && c.faction === team && team !== null).map((c) => c.slot);
      return { team: team ?? '', leader: lead && lead.faction === team ? lead.slot : null, members: team === null ? [] : members, human: q.h === 1 && lead?.kind === 'human' };
    });
    ft.adopt(list, this.tick).forEach((s, k) => {
      if (s) ft.scores.restoreSquad(s.id, tallyOf(cp.squads![k]!.t));
    });
  }

  /**
   * Host handoff: who left play in this match and may be back in it (MatchCheckpoint `lf`): those watching now, then the
   * latest to go, LEAVERS_KEPT at most, and only whoever has a wait or a score (strangers who come and go under new keys
   * would fill it); in Zombies and Horde everybody, as a bot may have the life they left with (comeIn). `keyOf`: a
   * spectator's hashed key, when known. The wave they sit out is the checkpoint's; a round is played again from its start
   * with everyone in it, so nobody sits that out.
   */
  checkpointLeavers(keyOf: (slot: number) => string | null, successor: number | null): CheckpointLeaver[] {
    const out = new Map<string, CheckpointLeaver>();
    const wave = this.zombies ? this.satOut() : null;
    const add = (key: string | null, s: Spectator, succ = false) => {
      // (How long the attack has waited for them: ModeHost.owed.)
      const gone = s.due && !this.zombies && s.gone !== undefined ? Math.min(AWAY.holdSeconds, Math.floor((this.tick - s.gone) / TICK_RATE)) : 0;
      const had = {
        ...(wave !== null && s.out === wave ? { out: 1 as const } : {}),
        ...(s.due ? { due: 1 as const } : {}),
        ...(gone ? { g: gone } : {}),
        ...(s.kills ? { k: s.kills } : {}),
        ...(s.deaths ? { d: s.deaths } : {}),
        ...(s.selfKills ? { x: s.selfKills } : {}),
        ...(s.objective ? { o: s.objective } : {}),
        ...(s.assists ? { a: s.assists } : {}),
      };
      if (!key || out.has(key) || out.size >= LEAVERS_KEPT || (!this.zombies && !Object.keys(had).length)) return;
      out.set(key, { key, ...(succ ? { succ: 1 as const } : {}), ...(s.team !== undefined ? { team: s.team } : {}), ...had });
    };
    for (const [slot, s] of this.spectators) if (s.match === this.matchNo) add(keyOf(slot), s, slot === successor);
    for (const [key, s] of [...this.leavers].reverse()) add(key, s);
    return [...out.values()];
  }

  /** Host handoff: who may be back (checkpointLeavers), in a match that goes on in `wave` (Zombies, Horde). */
  restoreLeavers(lf: readonly CheckpointLeaver[], wave: number | undefined): void {
    for (const l of [...lf].reverse()) {
      this.remember(l.key, this.leftWith({ team: l.team, out: l.out ? wave : undefined, due: !!l.due, kills: l.k ?? 0, deaths: l.d ?? 0, selfKills: l.x ?? 0, objective: l.o ?? 0, assists: l.a ?? 0 }), l.g);
    }
  }

  /**
   * Host handoff: a player just added to this match (addHuman / addBot) takes the place a checkpoint
   * recorded: team, score, weapons, what else they carried, and (alive) where they stood, facing the same way, with the
   * same health. The dead wait a moment and respawn as usual.
   */
  restoreCombatant(c: Combatant, p: CheckpointPlayer): void {
    const team = p.team === null ? null : (this.teams?.find((t) => t.id === p.team)?.id ?? c.faction);
    if (team !== c.faction) {
      c.faction = team;
      this.squadsDirty = true;
    }
    c.kills = p.k;
    // Team Deathmatch's points, as a checkpoint from before the ledger (no `teams`) gives them: the members' kills.
    // resume() puts the old host's own totals in their place when the checkpoint carries them.
    this.creditTeam(c.faction, p.k);
    c.deaths = p.d;
    c.selfKills = p.x ?? 0;
    c.objective = p.o ?? 0;
    c.assists = p.a ?? 0;
    c.account = p.acct === 1;
    // Their party stays together with the new host (team modes: one side; free-for-all: friendly names, spawns).
    if (p.py && p.kind === 'human') c.party = p.py;
    if (p.alive && p.p) {
      if (!c.alive) this.spawn(c);
      if (this.bare(c)) {
        this.relookOnSpawn(c);
        this.turned!.dress(c);
      }
      this.leaveMount(c, false);
      c.move = { pos: { x: p.p[0], y: p.p[1], z: p.p[2] }, velY: 0, grounded: false };
      c.yaw = p.yaw ?? c.yaw;
      c.pitch = 0;
      c.health = Math.max(1, Math.min(c.maxHealth, p.hp ?? c.maxHealth));
      c.armor = Math.max(0, Math.min(MAX_ARMOR, p.ar ?? 0));
    } else {
      this.leaveMount(c, false);
      c.alive = false;
      c.respawnTick = this.zombies ? Infinity : this.tick + Math.max(TICK_RATE, this.rules.respawnDelayTicks);
    }
    const weapons = new Map<number, WeaponState>();
    const kit = p.kit;
    const kept = (list: CheckpointKit['a'], id: string): number | undefined => list?.find((e) => e[0] === id)?.[1];
    for (const [id, mag, reserve] of p.w ?? []) {
      let def: WeaponDefinition;
      try {
        def = getWeapon(id);
      } catch {
        continue;
      }
      const altMax = def.alt?.max ?? 0;
      const second = kept(kit?.p, id);
      const wear = kept(kit?.s, id);
      weapons.set(weaponCode(def), {
        def,
        mag: Math.max(0, Math.min(def.magazine, mag)),
        reserve: Math.max(0, Math.min(def.reserveMax, reserve)),
        alt: kit ? Math.min(altMax, kept(kit.a, id) ?? 0) : altMax,
        ...(second !== undefined && this.canPair(c, def) ? { off: { mag: Math.min(def.magazine, second) } } : {}),
        ...(wear !== undefined && def.guard?.health ? { wear } : {}),
      });
    }
    if (weapons.size) {
      c.weapons = weapons;
      const cur = [...weapons.values()].find((w) => w.def.id === p.cur) ?? [...weapons.values()][0]!;
      c.current = weaponCode(cur.def);
      c.raiseTicks = 0;
      c.reload = null;
    }
    // (An older host's record says nothing of these: they keep what their new life here began with.)
    if (kit) {
      const kind = THROWABLES.find((k) => k === kit.g?.[0]);
      c.throwable = kind && classCarries(c.cls, kind) ? { kind, count: Math.min(THROWABLE_DEFS[kind].max, kit.g![1]) } : null;
      c.jetFuel = kit.j === undefined ? null : Math.min(JET.max, kit.j);
      c.breath = Math.max(0, Math.min(BREATH_SECONDS * TICK_RATE, kit.br ?? 0));
      c.glider = kit.gl ? true : undefined;
    }
  }

  /**
   * Host handoff: carry on a match restored from a checkpoint in `phase`, with `timeLeft` seconds of it to
   * go: no start gate, countdown or round_start. Objective modes get their team scores back. A checkpoint
   * from before the round began just starts as a new match does. `overtime` (the checkpoint's `ot`): the round was
   * in overtime (CTF) and `timeLeft` is overtime's; the match's own time is up, and the mode carries overtime on.
   * `sideKills` (the checkpoint's `kt`): CTF's kills per side, the tie-break.
   */
  resume(phase: MatchPhase, timeLeft: number, teams?: readonly [string, number][], carry?: readonly [string, number][], locked?: boolean, overtime?: boolean, sideKills?: readonly [string, number][]): void {
    if (phase === 'playing') {
      this.phase = 'playing';
      const ot = !!overtime && this.rules.timeLimitSeconds > 0 && !!this.mode?.resumeOvertime;
      // The team lock's clock: the play already gone (a timed match; all of it in overtime), else from now; a lock the old host had stays.
      this.liveFrom = this.rules.timeLimitSeconds > 0 ? this.tick - Math.max(0, this.rules.timeLimitSeconds - (ot ? 0 : timeLeft)) * TICK_RATE : this.tick;
      for (const c of this.combatants()) c.spawnedAt = this.tick;
      // (With Fort Wars back as it was, what the mode said as it was made, "Build phase…", is for a new match only.)
      if (this.handedState?.forts) this.pendingEvents = this.pendingEvents.filter((e) => e.e !== 'msg');
      else this.mode?.reset();
      // A mode's own state the checkpoint carried (Breakthrough's round and sector, `bt`; the hill, `kh`), back after the reset.
      if (this.handedMode) this.mode?.restoreBtState?.(this.handedMode, timeLeft);
      if (this.handedState?.kh && this.mode instanceof KothMode) this.mode.restoreKhState(this.handedState.kh, this.handedState.age);
      if (this.handedState?.ls && this.mode instanceof LastManMode) this.mode.restoreLsState(this.handedState.ls, this.handedState.age, this.handedState.places ?? new Map());
      this.zombies?.reset();
      this.phaseEndTick = this.rules.timeLimitSeconds > 0 ? (ot ? this.tick : this.tick + Math.max(1, timeLeft) * TICK_RATE) : Infinity;
      if (ot) this.mode!.resumeOvertime!(timeLeft);
    } else if (phase === 'intermission') {
      this.phase = 'intermission';
      this.phaseEndTick = this.tick + Math.max(1, timeLeft) * TICK_RATE;
    }
    // Zombies and Horde: the wave as the old host had it (`zo`); between matches the best wave.
    if (this.handedState?.zo) this.zombies?.restoreZoState(this.handedState.zo, phase === 'playing' ? this.handedState.age : null);
    // Used in play only (a checkpoint between matches has no round to carry on); never left for a later resume.
    const round = this.handedRound ?? undefined;
    this.handedMode = null;
    this.handedRound = null;
    this.handedState = null;
    if (teams?.length && this.mode) {
      // (Before play there is no score or round to carry on: play starts as a new match's does.)
      if (phase === 'playing' || phase === 'intermission') this.mode.restoreScores?.(new Map(teams), round);
    } else if (teams?.length && this.teams && !this.zombies) {
      // Team Deathmatch: the old host's ledger (points stay with the team that earned them, whoever is on it now).
      this.teamPoints.clear();
      for (const [team, n] of teams) if (this.teams.some((t) => t.id === team)) this.teamPoints.set(team, n);
    }
    if (locked && this.teams) this.teamLock = true;
    if (carry?.length) this.mode?.restoreCarryTimes?.(carry);
    // CTF's side kills (the tie-break): the checkpoint's (`kt`), else, from an older host, the restored players' own.
    if (this.mode?.restoreSideKills) {
      const sum = new Map<string, number>();
      if (!sideKills) for (const c of this.combatants()) if (c.faction && !c.npc) sum.set(c.faction, (sum.get(c.faction) ?? 0) + c.kills);
      this.mode.restoreSideKills(sideKills ?? [...sum]);
    }
  }

  /** What `c` would carry into the next map of a chain. */
  carryOf(c: Combatant): CarryOver {
    return { kills: c.kills, deaths: c.deaths, ...(c.assists ? { assists: c.assists } : {}), weapons: [...c.weapons.values()].map((w): [string, number, number] => [w.def.id, w.mag, w.reserve]) };
  }

  /** People (players and spectators) whose client has loaded everything (start gate). */
  private readonly readySlots = new Set<number>();

  /** A client finished loading. Late joiners just play; the first ones start the countdown. */
  ready(slot: number): void {
    const c = this.slots[slot];
    if (c && !this.readySlots.has(slot)) this.tellStandIn(c);
    this.readySlots.add(slot);
  }

  private startCountdown(): void {
    this.phase = 'countdown';
    this.phaseEndTick = this.tick + COUNTDOWN_SECONDS * TICK_RATE;
  }

  /** The countdown is over: the round (and its clock, objectives and waves) starts now. */
  private beginPlay(): void {
    // Drop routes start from their first point as play begins (off the map's edge, for a run-in).
    for (const m of this.mounts) if (m.route) m.routeT0 = this.tick;
    this.phase = 'playing';
    this.liveFrom = this.tick;
    for (const c of this.combatants()) {
      c.spawnedAt = this.tick;
      // Play from here: from now on, lives start at the spawn points.
      c.startAt = undefined;
    }
    this.phaseEndTick = this.roundEndTick();
    this.mode?.reset();
    this.zombies?.reset();
    this.roulette?.calm();
    this.pendingEvents.push({ e: 'round_start' });
  }

  /**
   * Called as each new round starts (the scoreboard's end, or a restart), before it resets: HostControl puts the
   * rules the host saved for the next match in play.
   */
  beforeRound?: () => void;

  /** The tick the round in play began (spawn protection leaves out the lives the round opens with). */
  private roundBegan = 0;

  private startRound(): void {
    this.beforeRound?.();
    this.phase = 'playing';
    this.roundBegan = this.liveFrom = this.tick;
    for (const m of this.mounts) if (m.route) m.routeT0 = this.tick;
    this.phaseEndTick = this.roundEndTick();
    for (const p of this.pickups) p.availableAt = 0;
    this.drops.length = 0;
    for (const id of [...this.npcs.keys()]) this.removeNpc(id);
    this.encounters.reset();
    this.scenario.reset();
    for (const cv of [...this.covers]) this.removeCover(cv);
    for (const b of [...this.ices]) this.removeIce(b, false);
    this.uavUntil.clear();
    this.jamUntil.clear();
    this.powerBack();
    // A new match: every per-match team credit and team switch state goes together (HU01: none of it may carry over).
    this.teamPoints.clear();
    this.teamMoves.clear();
    this.botMoves.clear();
    this.teamAsked.clear();
    this.teamLock = false;
    this.matchNo++;
    this.leavers.clear();
    // Spectators' kept scores were this match's.
    for (const s of this.spectators.values()) s.kills = s.deaths = s.selfKills = s.objective = s.assists = 0;
    for (const c of this.combatants()) {
      c.kills = 0;
      c.selfKills = 0;
      c.objective = 0;
      c.deaths = 0;
      c.assists = 0;
      c.alive = false;
      this.leaveMount(c, false);
      // Everybody is living again.
      if (this.turned && this.bare(c)) this.joinTeam(c, TURNED_SIDES[0].id);
    }
    this.airdropped.clear();
    this.mode?.reset();
    this.zombies?.reset();
    this.classes?.reset();
    this.roulette?.reset();
    this.awards.reset();
    this.fireteams?.scores.reset();
    this.assistHits.reset();
    for (const c of this.combatants()) this.spawnOrQueue(c);
    if (this.opts.startGate) {
      // Every round opens with the countdown (round_start comes when it ends).
      this.startCountdown();
      return;
    }
    this.pendingEvents.push({ e: 'round_start' });
  }

  /** Host handoff: the round plays on in overtime (CTF), so the clock (timeLeftSeconds) is overtime's: the checkpoint's `ot`. */
  inOvertime(): boolean {
    return this.phase === 'playing' && !!this.mode?.inOvertime?.();
  }

  timeLeftSeconds(): number {
    // A mode with a clock of its own shows it while in play (Breakthrough's sector clock).
    const own = this.phase === 'playing' ? (this.mode?.clock?.() ?? null) : null;
    if (own !== null) return own;
    return Number.isFinite(this.phaseEndTick) ? Math.max(0, Math.ceil((this.phaseEndTick - this.tick) / TICK_RATE)) : 0;
  }

  // ---------------------------------------------------------------- snapshots

  /**
   * PlayerSnapshot.zm: the scope picture is up. The held gun carries a magnified optic (content/optics.json: a kind
   * with `mag`, the 2-3x optic and the sniper scope), the aim button is held in the last input taken, the gun is
   * ready (raised, not reloading: the client shows no scope otherwise) and its aim (GunState.ads, which the match
   * already steps) is at least SCOPE_UP_ADS: the line a shot's no-scope penalty is drawn at. Not from a seat whose
   * rider's hands are busy (a driver, a seat with a gun, the plane). Read only: nothing in the match depends on it.
   */
  private scopeUp(c: Combatant): boolean {
    if (!c.alive || !(c.prevButtons & BUTTON_ZOOM) || c.gun.ads < SCOPE_UP_ADS || c.raiseTicks > 0 || c.reload) return false;
    if (c.mount) {
      const seat = this.seatOf(c);
      if (!seat || seat.role === 'driver' || seat.weapon || this.mounts[c.mount.index]?.def.airplane) return false;
    }
    return magnifiedOptic(chosenOptic(heldWeapon(c).def.id, c.kind === 'human' ? c.optics : undefined));
  }

  /**
   * A person's optic choices (the `hello`'s `op`, or the `optics` message mid-match; sim/opticChoice.ts), made valid
   * here: guns that may carry that optic, not their default. True when they changed, so the host sends the roster
   * again (`op`). A spectator's are kept for when they play. Not for bots (they carry the defaults).
   */
  setOptics(slot: number, raw: unknown): boolean {
    const op = cleanOpticChoices(raw);
    const c = this.slots[slot];
    const holder = c && c.kind === 'human' ? c : this.spectators.get(slot);
    if (!holder || sameOpticChoices(holder.optics, op)) return false;
    if (op) holder.optics = op;
    else delete holder.optics;
    return true;
  }

  playerSnapshots(): PlayerSnapshot[] {
    return this.combatants().map((c) => {
      const s: PlayerSnapshot = {
        s: c.slot,
        p: [c.move.pos.x, c.move.pos.y, c.move.pos.z],
        vy: c.move.velY,
        g: c.move.grounded ? 1 : 0,
        yaw: r3(c.yaw),
        pitch: r3(c.pitch),
        hp: Math.ceil(c.health),
        ar: Math.ceil(c.armor),
        alive: c.alive ? 1 : 0,
        w: c.current,
        pu: c.alive ? powerBits(c) : 0,
      };
      if (c.move.vx || c.move.vz) {
        s.vx = c.move.vx ?? 0;
        s.vz = c.move.vz ?? 0;
      }
      const fx = statusBits(c) | (this.classes?.fx(c) ?? 0) | (c.alive && this.shielded(c) ? FX_PROTECTED : 0) | (this.roulette && c.alive && this.roulette.rollOf(c) === 'jackpot' ? FX_JACKPOT : 0) | (this.phantomHidden(c) ? FX_PHANTOM : 0);
      if (fx) s.fx = fx;
      if (c.cls) s.cl = classIndex(c.cls.id);
      if (c.bot) s.st = c.bot.state;
      if (c.move.stance) s.sn = c.move.stance;
      if (c.emoteUntil && this.tick < c.emoteUntil) s.em = 1;
      if (c.move.sprint) s.sr = 1;
      if (c.move.slide && c.alive && !c.mount) s.sd = 1;
      if (c.move.dodge && c.alive && !c.mount) s.dg = [dodgeKindOf(c.move), c.move.dodge];
      const lean = this.leanOf(c);
      if (lean) s.ln = lean;
      if (c.move.chute) s.ch = c.move.chute;
      if (c.move.drop) s.dr = 1;
      if (this.scopeUp(c)) s.zm = 1;
      if (this.pairDrawn(c)) s.dw = 1;
      // A shield on the left arm beside the blade in hand (sim/offhand.ts): its code, so others draw it there.
      if (c.alive && !c.mount) {
        const side = sideShield(c.weapons.get(c.current)?.def, carriedDefs(c));
        if (side) s.oh = weaponCode(side);
        // Raised (the second trigger): drawn up in front, as its hit shape is.
        if (c.shieldUp) s.sb = 1;
        // Worn down (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): what is left of it, drawn on it and as the bar.
        const sw = shieldLeftPercent(c);
        if (sw !== null) s.sw = sw;
        // Winding up or charging a gun with a sound for it (WeaponView `wind`): how far, so the others hear it.
        const held = c.weapons.get(c.current)?.def;
        const top = held?.view.wind ? (held.charge?.maxTicks ?? held.windupTicks ?? 0) : 0;
        if (top > 0 && c.windup > 0) s.wu = Math.max(1, Math.min(100, Math.round((100 * c.windup) / top)));
      }
      if (c.move.zip !== undefined) s.zl = [c.move.zip, c.move.zs ?? 0, c.move.zv ?? 0];
      return s;
    });
  }

  /** Who a radar or its jamming belongs to: a team, the one side everybody is on (co-op, Zombies, Horde), or yourself. */
  private uavSide(c: Combatant): string {
    return c.faction ? `team:${c.faction}` : `slot:${c.slot}`;
  }

  /** Under an enemy Counter-UAV: the minimap shows static. */
  private jammed(c: Combatant): number {
    const side = this.uavSide(c);
    let until = 0;
    for (const [jammer, end] of this.jamUntil) if (jammer !== side && end > until) until = end;
    return until > this.tick ? until : 0;
  }

  /**
   * Mark what you're aiming at for your side. A plain mark (`kind` null: PING): an enemy in your sights, else an item
   * lying at the spot, else the spot. A callout from the ping wheel (PING_KINDS): an enemy ping marks the enemy in
   * your sights (else the spot), an item ping the item nearest the spot (else the spot), go / danger / defend the spot.
   * An enemy pinged is heard by every bot it is an enemy of (a loud noise where it stands): the pinger's side's bots
   * go and look.
   */
  private ping(c: Combatant, kind: PingKind | null = null): void {
    const aim = this.aimAt(c);
    if (!aim) return;
    let { at } = aim;
    const target = kind === null || kind === 'enemy' ? aim.target : null;
    let item: PickupState | null = null;
    if (!target && (kind === null || kind === 'item')) {
      let best = kind === 'item' ? PING_ITEM_REACH : PING_ITEM_SNAP;
      for (const p of this.pickups) {
        if (p.ruledOut || !p.enabled || this.tick < p.availableAt) continue;
        const d = hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.z - at.z);
        if (d < best) {
          best = d;
          item = p;
        }
      }
      if (item) at = { ...item.pos };
    }
    const k: PingKind | null = target ? 'enemy' : item ? 'item' : kind;
    c.lastPing = { pos: { ...at }, target: target?.slot ?? null, tick: this.tick, ...(k ? { kind: k } : {}) };
    this.pendingEvents.push({ e: 'ping', s: c.slot, p: tuple(at), ...(target ? { t: target.slot } : {}), ...(k ? { k } : {}), ...(item ? { i: item.item.id } : {}), ...(this.teams && c.faction ? { team: c.faction } : {}) });
    if (target) this.noises.push({ pos: { ...target.move.pos }, tick: this.tick, by: target.slot, range: PING_HEARD });
  }

  /** The death recap for a person who went down (the `recap` event): the killer, and what hit them in their last seconds. */
  private recap(victim: Combatant, killer: Combatant | null, weapon: string): void {
    const since = this.tick - RECAP_SECONDS * TICK_RATE;
    const by = new Map<string, [number, string, number, number, number]>();
    for (const [tick, slot, w, n, head] of victim.taken ?? []) {
      if (tick < since) continue;
      const key = `${slot}|${w}`;
      const row = by.get(key) ?? [slot, w, 0, 0, 0];
      row[2] += n;
      row[3]++;
      row[4] += head;
      by.set(key, row);
    }
    victim.taken = [];
    const d = [...by.values()].map((r): [number, string, number, number, number] => [r[0], r[1], Math.round(r[2]), r[3], r[4]]).sort((a, b) => b[2] - a[2]).slice(0, 6);
    const k = killer && killer !== victim ? killer : null;
    this.pendingEvents.push({ e: 'recap', s: victim.slot, k: k?.slot ?? -1, w: weapon, ...(k?.alive ? { hp: Math.max(1, Math.round(k.health)) } : {}), d });
  }

  /**
   * What `c` aims at (a ping, a squad's order): an enemy in their sights (its middle), else the world along their view
   * within 150 m; null: nothing. In third person what the crosshair is on, along its own line from the camera.
   */
  private aimAt(c: Combatant): { at: Vec3; target: Combatant | null } | null {
    const eye = this.sightOf(c);
    const dir = viewDirection(c.yaw, c.pitch);
    const wall = this.physics.raycastWorld(eye, dir, 150) ?? 150;
    let target: Combatant | null = null;
    let best = wall;
    for (const o of this.actors()) {
      if (!o.alive || o === c || !this.hostile(c, o)) continue;
      const d = rayCapsule(eye, dir, o.move.pos, PLAYER.radius * o.size + 0.35, bodyHeightOf(o.move, o.size));
      if (d !== null && d < best) {
        best = d;
        target = o;
      }
    }
    if (best >= 150 && !target) return null;
    const at = target ? { x: target.move.pos.x, y: target.move.pos.y + 1, z: target.move.pos.z } : add(eye, scale(dir, best));
    return { at, target };
  }

  /** "Follow me!" / "Hold here!": your side's bots nearby do it for a while. */
  private orderBots(c: Combatant, kind: 'follow' | 'hold'): void {
    const lead = this.isLeader(c);
    for (const b of this.combatants()) {
      if (b.kind !== 'bot' || !b.alive || b === c || this.hostile(c, b)) continue;
      // Free-for-all has no side to order.
      if (!this.teams && this.rules.mode !== 'core.coop' && this.rules.mode !== 'core.zombies' && this.rules.mode !== 'core.horde') continue;
      // A team leader's order reaches the whole team; anyone else's, the bots within earshot.
      if (!lead && horizontalDistance(b.move.pos, c.move.pos) > 30) continue;
      b.order = { kind, leader: c.slot, pos: { ...c.move.pos }, until: this.tick + TICK_RATE * 40 };
    }
  }

  /** Kill-streak rewards, earned at these streaks. */
  private streakReward(c: Combatant): void {
    if (this.rules.killstreaks === false || c.npc || this.bare(c)) return;
    const r = STREAK_REWARDS.findIndex((x) => x.kills === c.streak);
    if (r < 0) return;
    const reward = STREAK_REWARDS[r]!;
    this.pendingEvents.push({ e: 'streak', s: c.slot, r });
    const side = this.uavSide(c);
    switch (reward.id) {
      case 'uav':
        this.uavUntil.set(side, Math.max(this.uavUntil.get(side) ?? 0, this.tick + TICK_RATE * 20));
        break;
      case 'supply':
        // Heal and restock you and every teammate within 15 m.
        for (const o of this.actors()) {
          if (!o.alive || o.npc || (o !== c && (this.hostile(c, o) || horizontalDistance(o.move.pos, c.move.pos) > 15))) continue;
          const healed = Math.min(50, o.maxHealth - o.health);
          o.health += healed;
          for (const w of o.weapons.values()) w.reserve = Math.max(w.reserve, w.def.reserveMax);
          if (healed > 0) this.pendingEvents.push({ e: 'heal', s: c.slot, t: o.slot, n: Math.round(healed) });
        }
        break;
      case 'counter_uav':
        this.jamUntil.set(side, this.tick + TICK_RATE * 20);
        break;
      case 'airstrike':
        c.throwable = { kind: 'airstrike', count: 1 };
        break;
    }
  }

  /**
   * Team modes: a spot beside a teammate nobody is shooting at (no enemy
   * within 20 m, not hurt in the last few seconds), or null.
   */
  private squadSpawnSpot(c: Combatant): { pos: Vec3; yaw: number } | null {
    if (!this.teams || !c.faction || this.rules.squadSpawn === false || c.kind === 'npc') return null;
    const enemies = this.actors().filter((o) => o.alive && this.hostile(c, o));
    const mates = this.combatants().filter((o) => o !== c && o.alive && !o.mount && o.faction === c.faction && o.move.grounded && this.tick - (o.hurtAt ?? -Infinity) > TICK_RATE * 4 && !enemies.some((e) => distance(e.move.pos, o.move.pos) < 20) && this.mode?.spawnBeside?.(c, o) !== false);
    if (!mates.length) return null;
    // A few of them at random, out of enemy sight (the nearest three within 50 m checked for a clear line to its head;
    // never beside a teammate an enemy is looking at), the one nearest the fight (none within 20 m, above).
    for (let i = mates.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [mates[i], mates[j]] = [mates[j]!, mates[i]!];
    }
    let mate: Combatant | null = null;
    let mateScore = -Infinity;
    for (const o of mates.slice(0, 4)) {
      // Never beside a teammate outside the play area (behind a fence, cut off): the squad would be stranded with them. Nor out of its depth.
      if (!this.startable(o.move.pos)) continue;
      const near = enemies.map((e) => ({ e, d: distance(e.move.pos, o.move.pos) })).filter((x) => x.d < 50).sort((a, b) => a.d - b.d);
      const head = { x: o.move.pos.x, y: o.move.pos.y + 1.6, z: o.move.pos.z };
      if (near.slice(0, 3).some((x) => this.sees({ x: x.e.move.pos.x, y: x.e.move.pos.y + 1.6, z: x.e.move.pos.z }, head))) continue;
      const score = -(near.length ? near[0]!.d : 50);
      if (score > mateScore) [mate, mateScore] = [o, score];
    }
    if (!mate) return null;
    return this.besideMate(mate);
  }

  /** A clear spot on walkable ground a step from `mate` (behind or beside them), facing their way; null: none. */
  /**
   * A place beside a spawn point everyone's on (more players than points): on a ring 3, 1.6 or 4.5 m out in sight of the point
   * (then up to 6 m, anywhere), on walkable floor (the navmesh), clear of walls, and at least `apart` from everyone. Null when none.
   */
  private besideSpot(at: Vec3, yaw: number, occupants: readonly Vec3[], apart: number): Vec3 | null {
    // In sight of the point first; past that, anywhere walkable on the rings (a point in a tight corner).
    for (const [r, sight] of [[3, true], [1.6, true], [4.5, true], [3, false], [4.5, false], [6, false]] as const) {
      for (let k = 0; k < 8; k++) {
        const a = yaw + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 4);
        const pos = { x: at.x + Math.sin(a) * r, y: at.y, z: at.z + Math.cos(a) * r };
        // Somebody there already: no need to look at the place. Only where the check below would say so whatever the
        // floor's height turns out to be (from 1 m under the point to 0.5 m over it, 2 m either way): same places, sooner.
        if (occupants.some((o) => o.y - pos.y >= -1.5 && o.y - pos.y <= 1 && horizontalDistance(o, pos) < apart)) continue;
        if (!this.physics.headroom({ x: pos.x, y: pos.y + 0.05, z: pos.z }, PLAYER.height)) continue;
        const floor = this.physics.raycastWorld({ x: pos.x, y: pos.y + 0.5, z: pos.z }, { x: 0, y: -1, z: 0 }, 1.5);
        if (floor === null) continue;
        if (sight && !this.physics.lineOfSight({ x: at.x, y: at.y + 1, z: at.z }, { x: pos.x, y: pos.y + 1, z: pos.z })) continue;
        const spot = { x: pos.x, y: pos.y + 0.5 - floor, z: pos.z };
        const q = this.nav.closestPoint({ x: spot.x, y: spot.y + 0.5, z: spot.z }, { x: 0.6, y: 1.2, z: 0.6 });
        if (!q || Math.abs(q.y - spot.y) >= 1) continue;
        // In the play area: a ring can reach past a see-through fence (sight lines pass between its slats), or into deep water beside a jetty.
        if (!this.startable(spot)) continue;
        if (occupants.some((o) => Math.abs(o.y - spot.y) <= 2 && horizontalDistance(o, spot) < apart)) continue;
        return spot;
      }
    }
    return null;
  }

  /** A place in the spawns' area that inPlay's hops head for (the navmesh's first main place), found once. */
  private homeGoal: Vec3 | null | undefined;
  private catchFloor: CatchFloor | null | undefined;

  /** Whether the navmesh is right under `p`. (nearestPoly alone also names polygons whose box is near and whose ground isn't.) */
  private onNavmesh(p: Vec3): boolean {
    const q = this.nav.nearestPoly(p, { x: 0.3, y: 0.4, z: 0.3 })?.point;
    return !!q && Math.hypot(q.x - p.x, q.z - p.z) < 0.45 && Math.abs(q.y - p.y) < 0.4;
  }

  /** The unseen floor under the map, for the out-of-play watch; null: none (terrain, water, a map over the void), or no navmesh made. */
  private catchFloorNow(): CatchFloor | null {
    if (this.catchFloor !== undefined) return this.catchFloor;
    if (this.lean && !this.navNow) return null;
    // (The floor of groundBoxes' five: the others are the walls round it.)
    const box = this.geometry.filter((b) => b.sourceId === 'ground' && b.kind === 'barrier').sort((a, b) => a.max[1] - b.max[1])[0];
    return (this.catchFloor = box
      ? new CatchFloor({
          physics: this.physics,
          top: box.max[1],
          climb: JUMP_CLEARS + MANTLE.reachAir,
          inside: (p) => this.insideBounds(p),
          main: (p) => this.onNavmesh(p) && !this.nav.stranded(p),
          navNear: (p, half) => this.nav.nearestPoly(p, half) !== null,
          mainBetween: (low, high) => this.nav.mainBetween(low, high),
          ladders: this.ladders,
          pads: this.pads,
        })
      : null);
  }

  private playArea: PlayAreaIndex | null = null;

  /** Inside the map's boundary rectangle (when it has one) or its drawn playable area, with a little give for a body against its wall. */
  private insideBounds(p: Vec3): boolean {
    const b = this.map.bounds;
    if (!b) return true;
    const give = PLAYER.radius + 0.25;
    if (this.map.playArea) return (this.playArea ??= new PlayAreaIndex(this.map.playArea)).inside(p.x, p.y, p.z, give);
    return p.x >= b.min[0] - give && p.x <= b.max[0] + give && p.z >= b.min[1] - give && p.z <= b.max[1] + give;
  }

  /**
   * In the play area: inside the boundary, and not on ground that can't get back to the spawns' area: none that routes
   * back (NavWorld.stranded), nor the step or hop bots take off a cut-off patch (NavWorld.escapes: a sunken court, a
   * pool) with nothing a body bumps into in the way (a fence's posts and its body-only box count; sight lines don't).
   * Where a squad may spawn beside a teammate, and where nobody is moved from. `strict` (where a wave rises: it must get
   * to the players by itself): NavWorld.stranded's.
   */
  inPlay(p: Vec3, strict = false): boolean {
    if (!this.insideBounds(p)) return false;
    // (A lean match, a solo range: its bounds are the play area; no navmesh made for its patches.)
    if (this.lean && !this.navNow) return true;
    if (!this.nav.stranded(p, strict)) return true;
    const goal = (this.homeGoal ??= this.nav.mainPlaces()[0] ?? null);
    if (!goal) return true;
    const moveRay = (a: Vec3, b: Vec3, h: number): boolean => {
      const d = { x: b.x - a.x, y: 0, z: b.z - a.z };
      const len = Math.hypot(d.x, d.z);
      return len < 1e-3 || this.physics.moveRay({ x: a.x, y: a.y + h, z: a.z }, { x: d.x / len, y: 0, z: d.z / len }, len) === null;
    };
    const clear = (a: Vec3, b: Vec3) => {
      const y = Math.max(a.y, b.y);
      if (!moveRay({ ...a, y }, { ...b, y }, 0.5) || !moveRay({ ...a, y }, { ...b, y }, 1.6)) return false;
      // (`strict`, a way down: nothing between the ledge's height and the ground below, or it is a floor under the feet.)
      return !strict || a.y - b.y < 1 || this.physics.moveRay({ x: b.x, y: a.y + 0.5, z: b.z }, { x: 0, y: -1, z: 0 }, a.y - b.y) === null;
    };
    return this.nav.escapes(p, goal, clear, strict ? 'fall' : 'body').length > 0;
  }

  /**
   * inPlay for somebody standing there (the out-of-play watch): also ground amid the play area that a body jumps onto
   * from it and back, over whatever is no higher than a standing jump clears (Express Lobby's walkways, behind the
   * hallways' 1 m glass rail). Not the ground outside a low fence at the map's edge, nor a roof (NavWorld.hopsBack).
   * Null while it is still being worked out, the first time somebody stands on that ground: a few ticks.
   * Only there: bots have no way over it, so starts, squad starts and waves keep to inPlay. `gap`: leastGap's.
   * `perches`: onPerch counts too (bots are still fetched down: they'd find no way off by themselves).
   */
  private standsInPlay(p: Vec3, gap: number, perches = true): boolean | null {
    if (this.inPlay(p)) {
      // (Off the navmesh counts as in play: a crate, a roof's edge. Not so the unseen floor under the map, unless a way leads up.)
      const floor = this.catchFloorNow();
      return !floor?.under(p) || this.onNavmesh(p) || floor.leadsBack(p, gap);
    }
    if (!this.insideBounds(p)) return false;
    if (perches && this.onPerch(p)) return true;
    // Feet, waist and head of a body at the top of its jump (as `a` stands: a ledge it can't get its feet onto is a wall).
    const free = (a: Vec3, b: Vec3, up: number): boolean => {
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 1e-3) return true;
      const dir = { x: (b.x - a.x) / len, y: 0, z: (b.z - a.z) / len };
      return [0, PLAYER.height / 2, PLAYER.height].every((h) => this.physics.moveRay({ x: a.x, y: a.y + up + h, z: a.z }, dir, len) === null);
    };
    return this.nav.hopsBack(p, (a, b) => b.y - a.y < JUMP_CLEARS && free(a, b, JUMP_CLEARS));
  }

  /** Where the map's jump pads throw you up onto ground with no route back, found once. */
  private perches: Vec3[] | null = null;

  /**
   * On ground one of the map's own jump pads throws you up onto, though nothing leads back down but a jump off it
   * (Skyward's towers and high perches, over the void): the map means you to be there. Down a pad's flight (a pit)
   * doesn't count.
   */
  private onPerch(p: Vec3): boolean {
    this.perches ??= padLandings(this.pads, this.physics, this.phys.gravity, this.gravityZones)
      .filter((l) => l.end.y > l.start.y + 1 && this.nav.stranded(l.end))
      .map((l) => l.end);
    return this.perches.some((e) => this.nav.reachable(e, p) && this.nav.reachable(p, e));
  }

  /**
   * In water inside the map's bounds, or on a floor under it with open water up to it (Norman Shores' seabed): in play
   * for the out-of-play watch (owner, 2026-11-27: swimming or going under there was warned, then returned). There is no
   * navmesh down there and no walking route out, but you can always swim back up.
   */
  private inOpenWater(p: Vec3): boolean {
    if (!this.liquids.length || !this.insideBounds(p)) return false;
    for (const l of this.liquids) {
      if (p.x < l.min.x || p.x > l.max.x || p.z < l.min.z || p.z > l.max.z || p.y > l.max.y) continue;
      if (p.y + 0.3 >= l.min.y) return true;
      // Under it: nothing solid between you and the water (not a sealed floor under the pool).
      if (this.physics.moveRay({ x: p.x, y: p.y + 0.3, z: p.z }, { x: 0, y: 1, z: 0 }, l.min.y - p.y - 0.3) === null) return true;
    }
    return false;
  }

  /**
   * Nobody stays outside the play area (crawled out through a gap, thrown over a fence, landed there): standing outside
   * it for OUT_OF_BOUNDS.warn they're told, calmly (a message, no flash: Reduce flashing), and after OUT_OF_BOUNDS.back
   * they're put back on the nearest clear ground inside it, as they are (no death, nothing taken). Checked every
   * OUT_OF_BOUNDS.every ticks, players and bots on foot; draws no random numbers.
   */
  private stepOutOfBounds(): void {
    // (A lean match without a navmesh has no such search under way: none is made for it.)
    this.navNow?.stepHops();
    this.catchFloor?.step();
    if (this.tick % OUT_OF_BOUNDS.every !== 0) return;
    for (const c of this.combatants()) {
      if (!c.alive || c.mount || c.move.zip !== undefined || c.move.chute) {
        c.outsideTicks = 0;
        continue;
      }
      // In the air: neither in nor out (a jump, a fall); the count waits for the ground.
      if (!c.move.grounded) continue;
      const stands = this.standsInPlay(c.move.pos, leastGap(c), c.kind === 'human');
      if (stands || this.inOpenWater(c.move.pos)) {
        c.outsideTicks = 0;
        continue;
      }
      const was = c.outsideTicks ?? 0;
      const now = was + OUT_OF_BOUNDS.every;
      const warnAt = OUT_OF_BOUNDS.warn * TICK_RATE;
      // (Not known yet: counted up to the warning, which waits for the answer.)
      if (stands === null && now >= warnAt) continue;
      c.outsideTicks = now;
      const backAt = OUT_OF_BOUNDS.back * TICK_RATE;
      if (was < warnAt && now >= warnAt && c.kind === 'human') {
        this.pendingEvents.push({ e: 'msg', text: `Outside the play area: back in ${Math.round(OUT_OF_BOUNDS.back - OUT_OF_BOUNDS.warn)} s, or you'll be returned`, secs: 3, s: c.slot });
      }
      if (now < backAt) continue;
      c.outsideTicks = 0;
      const spot = this.returnSpot(c);
      if (spot) {
        c.move = { pos: spot, velY: 0, grounded: false };
        c.bot?.moved();
        if (c.kind === 'human') this.pendingEvents.push({ e: 'msg', text: 'Returned to the play area', secs: 2, s: c.slot });
      } else this.spawn(c);
    }
  }

  /** The nearest clear place in the play area to `c` (the navmesh's main places), or null. */
  private returnSpot(c: Combatant): Vec3 | null {
    const at = c.move.pos;
    const occupants = this.actors().filter((o) => o.alive && o !== c).map((o) => o.move.pos);
    const near = this.nav
      .mainPlaces()
      .map((p) => ({ p, d: Math.hypot(p.x - at.x, p.z - at.z) + Math.abs(p.y - at.y) * 2 }))
      .sort((a, b) => a.d - b.d);
    for (const { p } of near.slice(0, 24)) {
      if (!this.insideBounds(p)) continue;
      if (!this.physics.headroom({ x: p.x, y: p.y + 0.05, z: p.z }, PLAYER.height)) continue;
      if (occupants.some((o) => Math.abs(o.y - p.y) <= 2 && horizontalDistance(o, p) < SPAWN_TAKEN)) continue;
      return { x: p.x, y: p.y + 0.05, z: p.z };
    }
    return null;
  }

  private besideMate(mate: Combatant): { pos: Vec3; yaw: number } | null {
    // Only beside a teammate on walkable ground (the navmesh), and onto it: one stuck where nobody walks drew every
    // squadmate spawning after it in with it (a rider thrown under a street's floor: four bots a round).
    const walkable = (p: Vec3): boolean => {
      const q = this.nav.closestPoint({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0.6, y: 1.2, z: 0.6 });
      return !!q && Math.abs(q.y - p.y) < 1;
    };
    if (!walkable(mate.move.pos)) return null;
    // Nor beside one outside the play area (Atomic Court, 2026-11-19: one player crawled out under the fence and half
    // the team spawned out there with him): the map's boundary, or ground that doesn't route back to the spawns. Nor one under water.
    if (!this.startable(mate.move.pos)) return null;
    // Not on top of someone already there (AS-B4, 2026-12-20: two teammates respawning on one tick took the same
    // place): a place within SPAWN_TAKEN of anyone alive but the teammate is skipped; with all six taken, the first
    // that is otherwise fine and a body's width from everyone; none (SPAWN-DOUBLE): a spawn point instead.
    const others = this.actors().filter((o) => o.alive && o !== mate).map((o) => o.move.pos);
    let fallback: { pos: Vec3; yaw: number } | null = null;
    for (const a of [Math.PI, Math.PI / 2, -Math.PI / 2, 0, (3 * Math.PI) / 4, (-3 * Math.PI) / 4]) {
      const yaw = mate.yaw + a;
      const pos = { x: mate.move.pos.x + Math.sin(yaw) * 1.4, y: mate.move.pos.y, z: mate.move.pos.z + Math.cos(yaw) * 1.4 };
      // Clear of walls, with floor under it, and not through a wall from the teammate.
      if (!this.physics.headroom({ x: pos.x, y: pos.y + 0.05, z: pos.z }, PLAYER.height)) continue;
      const floor = this.physics.raycastWorld({ x: pos.x, y: pos.y + 0.5, z: pos.z }, { x: 0, y: -1, z: 0 }, 1.5);
      if (floor === null) continue;
      if (!this.physics.lineOfSight({ x: mate.move.pos.x, y: mate.move.pos.y + 1, z: mate.move.pos.z }, { x: pos.x, y: pos.y + 1, z: pos.z })) continue;
      const at = { x: pos.x, y: pos.y + 0.5 - floor, z: pos.z };
      if (!walkable(at) || !this.startable(at)) continue;
      if (others.some((o) => Math.abs(o.y - at.y) <= 2 && horizontalDistance(o, at) < SPAWN_TAKEN)) {
        if (!others.some((o) => Math.abs(o.y - at.y) <= 2 && horizontalDistance(o, at) < PLAYER.radius * 2)) fallback ??= { pos: at, yaw: mate.yaw };
        continue;
      }
      return { pos: at, yaw: mate.yaw };
    }
    return fallback;
  }

  /** The driver of a rigid vehicle gets its whole state, to predict it from (PrivateState.vp, wheelPhysics.ts rigidWire). */
  private rigidPrivate(c: Combatant): { vp?: number[] } {
    const m = this.mounts[c.mount!.index];
    if (!m?.rigid || !m.alive || m.def.seats[c.mount!.seat]?.role !== 'driver') return {};
    return { vp: rigidWire(m.index, m.rigid, !!m.chassisBody) };
  }

  /**
   * Dual wielding's private state: `ow`, the second guns ([weapon code, magazine, flags: 1 no round chambered, 2 put
   * away]; flags left out when 0), and the second gun's reload (`rl2`, `rd2`, as `rl` and `rd`). Nothing without a pair.
   */
  private pairPrivate(c: Combatant): Pick<PrivateState, 'ow' | 'rl2' | 'rd2'> {
    let ow: [number, number, number?][] | undefined;
    for (const [code, w] of c.weapons) {
      if (!w.off) continue;
      const flags = (w.off.unchambered ? 1 : 0) | (w.off.away ? 2 : 0);
      (ow ??= []).push(flags ? [code, w.off.mag, flags] : [code, w.off.mag]);
    }
    if (!ow) return {};
    ow.sort((a, b) => a[0] - b[0]);
    return {
      ow,
      ...(c.reload2 && c.reloadTicks2 > 0 ? { rl2: c.reloadTicks2, rd2: [RELOAD_KINDS.indexOf(c.reload2.kind), c.reload2.t, c.reload2.total, c.reload2.stage] as [number, number, number, number] } : {}),
    };
  }

  /** The owning player's inventory and timers. */
  privateState(slot: number): PrivateState | undefined {
    const c = this.slots[slot];
    if (!c) return undefined;
    return {
      ...(c.facedAt !== undefined ? { lf: c.facedAt } : {}),
      inv: [...c.weapons.entries()].sort((a, b) => a[0] - b[0]).map(([code, w]) => (w.def.heat ? [code, w.mag, w.reserve, w.alt, Math.round((w.heat ?? 0) * 100) + (w.overheated ? 100 : 0)] : [code, w.mag, w.reserve, w.alt])),
      ...(statusSpeed(c) !== 1 ? { ms: Math.round(statusSpeed(c) * 1000) } : {}),
      ...(c.speedMul !== 1 || c.stats.jump !== 1 || c.stats.stamina !== 1 ? { bs: [Math.round(c.speedMul * 1000), Math.round(c.stats.jump * 1000), Math.round(c.stats.stamina * 1000)] as [number, number, number] } : {}),
      ...(c.mount ? { mo: this.seatState(c) } : {}),
      ...(c.mount ? this.rigidPrivate(c) : {}),
      ...(c.throwable ? { gr: [THROWABLES.indexOf(c.throwable.kind), c.throwable.count] as [number, number] } : {}),
      rl: c.reloadTicks,
      rs: c.raiseTicks,
      ...(c.dealt?.some((d) => d[0] > this.tick - DEALT_KEEP_TICKS) ? { dd: c.dealt.filter((d) => d[0] > this.tick - DEALT_KEEP_TICKS).map((d) => [d[0], Math.round(d[1]), d[2], round2(d[3]), round2(d[4]), round2(d[5])] as [number, number, number, number, number, number]) } : {}),
      ...(c.reload && c.reloadTicks > 0 ? { rd: [RELOAD_KINDS.indexOf(c.reload.kind), c.reload.t, c.reload.total, c.reload.stage] as [number, number, number, number] } : {}),
      ...(this.pairs ? this.pairPrivate(c) : {}),
      ...([...c.weapons.values()].some((w) => w.unchambered) ? { uc: [...c.weapons.entries()].filter(([, w]) => w.unchambered).map(([code]) => code) } : {}),
      sp: c.speedTicks,
      dm: c.damageTicks,
      ...(powersWire(c.power) ? { px: powersWire(c.power) } : {}),
      ...(c.float ? { fl: [c.float.t, c.float.total, Math.round(c.float.height * 10)] as [number, number, number] } : {}),
      ...(c.jetFuel !== null ? { jp: c.jetFuel } : {}),
      ...(c.alive && c.breath ? { br: c.breath } : {}),
      ...(c.glider ? { gl: 1 as const } : {}),
      ...(this.jammed(c) ? { jm: Math.ceil((this.jammed(c) - this.tick) / TICK_RATE) } : {}),
      ...(c.alive && this.tick < (c.emp ?? 0) ? { eu: c.emp } : {}),
      ...(c.mount && this.tick < (this.mounts[c.mount.index]?.offUntil ?? 0) ? { eo: this.mounts[c.mount.index]!.offUntil } : {}),
      ...(this.respawnKeyIn(c) ? { rw: Math.ceil(this.respawnKeyIn(c) / TICK_RATE) } : {}),
      ...(c.streak ? { ks: c.streak } : {}),
      ...((this.uavUntil.get(this.uavSide(c)) ?? 0) > this.tick ? { uv: Math.ceil((this.uavUntil.get(this.uavSide(c))! - this.tick) / TICK_RATE) } : {}),
      ...(c.move.stamina !== undefined || c.move.rest || c.move.winded ? { sta: [Math.round((c.move.stamina ?? 1) * 1000), c.move.rest ?? 0, c.move.winded ? 1 : 0] as [number, number, number] } : {}),
      // A slide under way and the stamina moves' cooldown, for prediction (sim/moves.ts).
      // A dodge-step or roll under way: [.., ticks into it, 1 a roll].
      ...(c.move.slide || c.move.moveCd || c.move.dodge ? { mv: (c.move.dodge ? [c.move.slide ?? 0, c.move.moveCd ?? 0, c.move.dodge, c.move.roll ? 1 : 0] : [c.move.slide ?? 0, c.move.moveCd ?? 0]) as [number, number] | [number, number, number, number] } : {}),
      ...(this.classes?.privateState(c) ?? {}),
      ...(c.discPower ? { dp: [DISC_POWERS.indexOf(c.discPower.kind), c.discPower.shots] as [number, number] } : {}),
      ...(this.roulette ? { rp: this.roulette.privateState(c) } : {}),
      ...(c.hold ? { hu: [HOLD_KINDS.indexOf(c.hold.kind), Math.max(0, this.tick - c.hold.start), c.hold.ticks] as [number, number, number] } : {}),
      ...(this.teamMoves.has(slot) ? { tm: this.pendingTeam(slot) } : {}),
      ...(c.kind === 'human' && c.alive ? this.noticedBy(c) : {}),
    };
  }

  /**
   * The noticed cue (PrivateState `nb`; bots/notice.ts): enemy bots whose meter on this player is partly filled (not
   * yet noticed), in tenths, the fullest two. A pass over the bots per snapshot; nothing sent when none.
   */
  private noticedBy(c: Combatant): Pick<PrivateState, 'nb'> {
    let nb: [number, number][] | undefined;
    for (const b of this.combatants()) {
      if (b.kind !== 'bot' || !b.alive || !b.bot || !this.hostile(b, c)) continue;
      const level = b.bot.noticeOf(c.slot, this.tick);
      if (level <= 0 || level >= 1) continue;
      const tenths = Math.max(1, Math.min(9, Math.round(level * 10)));
      (nb ??= []).push([b.slot, tenths]);
    }
    if (!nb) return {};
    nb.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    return { nb: nb.slice(0, 2) };
  }

  /** Compact NPC state for snapshots (see NpcSnapshot). */
  npcSnapshots(): NpcSnapshot[] {
    const factions = this.factions;
    const r2 = (v: number) => Math.round(v * 100) / 100;
    return [...this.npcs.values()].map((c) => {
      const role = NPC_ROLES.indexOf(c.npc!.role);
      const snap: NpcSnapshot = [c.slot, r2(c.move.pos.x), r2(c.move.pos.y), r2(c.move.pos.z), r3(c.yaw), r3(c.pitch), Math.ceil((Math.max(0, c.health) / c.maxHealth) * 100), role, Math.max(0, factions.findIndex((f) => f.id === c.faction)), c.alive ? 1 : 0, c.current];
      if (c.size !== 1) snap.push(r2(c.size));
      return snap;
    });
  }

  scores(): ScoreEntry[] {
    const ft = this.fireteams;
    return this.combatants().map((c) => {
      const pts = ft ? ft.scores.points(c.slot) : 0;
      return { s: c.slot, k: c.kills, ...(c.assists ? { a: c.assists } : {}), d: c.deaths, ...(c.selfKills ? { x: c.selfKills } : {}), ...(c.objective ? { o: c.objective } : {}), ...(pts ? { p: pts } : {}) };
    });
  }

  /** Credit objective plays (the scoreboard's Caps / Bomb / Rescues column) to the player who made them. */
  private noteObjectives(events: readonly GameEvent[]): void {
    for (const ev of events) {
      // (Breakthrough credits a zone's capture to the attackers standing in it itself.)
      const play = (ev.e === 'flag' && ev.a === 'capture') || ((ev.e === 'bomb' || ev.e === 'bt') && (ev.a === 'plant' || ev.a === 'defuse')) || (ev.e === 'hostage' && ev.a === 'rescue');
      if (!play || ev.s === null || ev.s === undefined) continue;
      const c = this.slots[ev.s];
      if (c) c.objective++;
    }
  }

  /** Snapshot message body shared by every recipient; hosts add the per-recipient `ack` and `me`. */
  snapshot(events: GameEvent[]): Omit<Extract<ServerMessage, { t: 'snapshot' }>, 't' | 'ack' | 'me'> {
    const bp = this.scenario.barrels.size ? this.scenario.barrels.snapshot() : undefined;
    return {
      tick: this.tick,
      phase: this.phase,
      timeLeft: this.timeLeftSeconds(),
      players: this.playerSnapshots(),
      score: this.scores(),
      ev: events,
      pr: this.projectiles.map((p) => (p.muzzle && p.age < MUZZLE_NAMED_TICKS && STREAM_VISUALS.has(p.spec.visual) && this.shooterHere(p) ? [p.id, r3(p.pos.x), r3(p.pos.y), r3(p.pos.z), PROJECTILE_VISUALS.indexOf(p.spec.visual), p.owner] : [p.id, r3(p.pos.x), r3(p.pos.y), r3(p.pos.z), PROJECTILE_VISUALS.indexOf(p.spec.visual)])),
      pk: this.pickups.filter((p) => !p.enabled || p.ruledOut || this.tick < p.availableAt).map((p) => p.id),
      ...(this.pickups.some((p) => p.item !== p.placed) ? { pw: this.pickupItems() } : {}),
      ...(this.drops.length ? { dw: this.dropSnapshots() } : {}),
      ...(this.mounts.length ? { mt: this.mountSnapshots() } : {}),
      ...(this.boxes.some((b) => b.body) ? { ab: this.boxSnapshots() } : {}),
      ...(bp ? { bp } : {}),
      ...(this.mounts.some((m) => m.susp && m.alive) ? { ms: this.suspensionSnapshots() } : {}),
      ...(this.ices.length ? { ic: this.ices.map((b): IceSnapshot => [b.id, b.slot, r3(b.pos.x), r3(b.pos.y), r3(b.pos.z), r3(b.half.x), r3(b.half.y)]) } : {}),
      ...(this.covers.length ? { cv: this.covers.map((c): CoverSnapshot => [c.id, r3(c.pos.x), r3(c.pos.y), r3(c.pos.z), r3(c.yaw), Math.ceil((Math.max(0, c.health) / c.max) * 100), ...(c.owner !== undefined ? [c.kind, c.owner] : c.kind ? [c.kind] : [])] as CoverSnapshot) } : {}),
      ...(this.zones.length ? { zn: this.zones.map((z): ZoneSnapshot => [ZONE_KINDS.indexOf(z.kind), r3(z.pos.x), r3(z.pos.y), r3(z.pos.z), r3(z.kind === 'smoke' ? this.smokeNow(z) : z.radius), Math.round((z.endTick - this.tick) / 6) / 10, zoneMakerCode(z.weapon)]) } : {}),
      sc: this.scenario.delta(),
      np: this.npcSnapshots(),
      ...(this.rules.leaders && this.teams ? { ld: this.teams.map((t) => this.leaderOf.get(t.id) ?? -1) } : {}),
      ...(this.fireteams && this.teams ? { fs: this.fireteams.squads.map((q) => squadSnapshot(q, this.teams!.findIndex((t) => t.id === q.team), this.fireteams!.scores.squad(q.id).points, q.human && q.ordered ? null : (this.mode?.squadRole?.(q.id) ?? null))) } : {}),
      ...(this.roulette?.snapshot() ? { rl: this.roulette.snapshot()! } : {}),
      ...(this.teams && !this.zombies ? { tw: this.teamState() } : {}),
      ...(this.mode ? { md: this.mode.snapshot() } : this.zombies ? { md: { ts: [this.zombies.wave], zb: this.zombies.snapshot() } } : {}),
    };
  }

  /** Snapshot `tw`: whether teams are locked, and Team Deathmatch's points in team order (the ledger). */
  teamState(): TeamState {
    const teams = this.teams ?? [];
    const scores = this.mode ? null : this.teamScores();
    return { ...(this.teamsLocked() ? { tl: 1 as const } : {}), ...(scores ? { ts: teams.map((t) => scores.get(t.id) ?? 0) } : {}) };
  }

  roster(): RosterEntry[] {
    const players = this.combatants().map((c): RosterEntry => {
      // (Idle and still here: a person whose place a bot keeps, so their card and the host's questions know them.)
      const idle = c.away?.why === 'afk' ? c.away : null;
      const person = c.kind === 'human' || !!idle;
      return { slot: c.slot, name: c.name, bot: c.kind === 'bot', look: c.look, team: this.teams ? c.faction : null, ...(idle ? { aw: idle.name } : {}), ...(c.account && person ? { acct: 1 as const } : {}), ...(c.party && person ? { py: c.party } : {}), ...(c.rankPoints !== undefined && c.kind === 'human' ? { rx: c.rankPoints } : {}), ...(c.optics && c.kind === 'human' ? { op: { ...c.optics } } : {}), ...(c.emblem && person ? { em: c.emblem } : {}), ...(c.title && person ? { tt: c.title } : {}) };
    });
    // Spectators by choice, last: on no team, marked `sp`.
    if (!this.spectators.size) return players;
    return [...players, ...[...this.spectators].map(([slot, s]): RosterEntry => ({ slot, name: s.name, bot: false, look: s.look, team: null, sp: 1, ...(s.account ? { acct: 1 as const } : {}), ...(s.party ? { py: s.party } : {}), ...(s.rankPoints !== undefined ? { rx: s.rankPoints } : {}), ...(s.optics ? { op: { ...s.optics } } : {}), ...(s.emblem ? { em: s.emblem } : {}), ...(s.title ? { tt: s.title } : {}) }))];
  }

  destroy(): void {
    this.navNow?.destroy();
    this.physics.free();
    this.propShots?.free();
  }
}

/**
 * An actor as bots see it. Every view has every field (one object shape):
 * perception reads dozens of them a look, and views of mixed shapes made those
 * reads polymorphic.
 */
/** (Every field present from the start, those fillView sets included: one shape for every view, as for the world view.) */
function toView(c: Combatant, concealed = false, sheltered = false, hull: CombatantView['hull'] = undefined): CombatantView {
  return { slot: c.slot, hull, pos: c.move.pos, yaw: c.yaw, pitch: c.pitch, health: c.health, armor: c.armor, alive: c.alive, stance: stanceOf(c.move), locomotion: locomotionOf(c.look), human: c.kind === 'human', mounted: !!c.mount, sheltered, grounded: c.move.grounded, object: false, concealed, riding: c.move.zip !== undefined, climbing: !!c.move.climb, chute: !!c.move.chute, size: c.size, box: hitboxOf(c), hitScale: c.hitScale, winded: !!c.move.winded, lean: c.alive && !c.mount ? (c.move.lean ?? 0) : 0, stamina: c.move.stamina ?? 1, sprinting: !!c.move.sprint, overdrive: c.alive && c.power.overdrive > 0, frozen: c.ice !== undefined, breath: c.breath, holding: c.hold?.kind, shielded: !!c.shieldUntil, shieldUntil: c.shieldUntil ?? 0 };
}

/** Refill a view made by toView for this tick. */
function fillView(v: CombatantView, c: Combatant, concealed: boolean, sheltered: boolean, hull: CombatantView['hull']): void {
  v.slot = c.slot;
  v.hull = hull;
  v.pos = c.move.pos;
  v.yaw = c.yaw;
  v.pitch = c.pitch;
  v.health = c.health;
  v.armor = c.armor;
  v.alive = c.alive;
  v.stance = stanceOf(c.move);
  v.human = c.kind === 'human';
  v.mounted = !!c.mount;
  v.sheltered = sheltered;
  v.grounded = c.move.grounded;
  v.concealed = concealed;
  v.riding = c.move.zip !== undefined;
  v.climbing = !!c.move.climb;
  v.chute = !!c.move.chute;
  v.size = c.size;
  v.box = hitboxOf(c);
  v.hitScale = c.hitScale;
  v.shielded = !!c.shieldUntil && c.alive;
  v.shieldUntil = c.shieldUntil ?? 0;
  v.overdrive = c.alive && c.power.overdrive > 0;
  v.lean = c.alive && !c.mount ? (c.move.lean ?? 0) : 0;
  v.stamina = c.move.stamina ?? 1;
  v.sprinting = !!c.move.sprint;
  v.frozen = c.ice !== undefined;
  v.breath = c.breath;
}

/** A combatant's hit shapes, taken again when its look changed (players and bots; an NPC's are set at its spawn). */
function hitboxOf(c: Combatant): LookHitbox {
  if (c.kind !== 'npc' && c.hitLook !== c.look) {
    const h = lookHitbox(c.look);
    c.hitbox = h.box;
    c.hitScale = h.scale;
    c.hitLook = c.look;
  }
  return c.hitbox;
}

/** Distance from point p to the segment a-b. */
function segmentDistance(p: Vec3, a: Vec3, b: Vec3, lift = 0): number {
  // Scalar maths (the same numbers as the vector version, no objects: noteCombat calls this for every bot on every shot).
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const py = p.y + lift;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * abx + (py - a.y) * aby + (p.z - a.z) * abz) / len2)) : 0;
  const dx = p.x - (a.x + abx * t);
  const dy = py - (a.y + aby * t);
  const dz = p.z - (a.z + abz * t);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Away players (BotFiller.watch, hold, input): an online player who stops
 * playing is warned, then a bot plays their place until they come back; a
 * player whose connection drops keeps their place for a while, a bot playing
 * it, and their next connection takes it back.
 */
export const AWAY = {
  /** Idle this long (no moving, turning or pressing anything) and a bot plays for you (0: never). */
  afkSeconds: 90,
  /** The warning comes this long before. */
  warnSeconds: 15,
  /** A dropped player's place is kept this long for them to reconnect. */
  holdSeconds: 60,
  /** Away for being idle this long (still connected): removed from the match, freeing the place (0: never). */
  kickMinutes: 10,
} as const;

/** What BotFiller.watch found: players to warn, players a bot now plays for, holds that ran out, idle players to remove. */
export interface AwayChanges {
  warn: number[];
  away: number[];
  released: string[];
  /** Away for being idle past `kickMinutes`: the host removes them (kick), freeing the place. */
  kick: number[];
}

/** A follower in a squad of the host's bot set further than this (m) from its leader goes back to it. */
const SQUAD_STRAY = 14;

/** People in the match: players, and away players whose place a bot keeps for them. */
const isPerson = (c: Combatant) => c.kind === 'human' || !!c.away;

/**
 * Places in the match that are someone's: players, places a bot keeps for an away player (idle, or dropped and held
 * for their reconnect) and spectators. A host's player cap counts these, so a held place is never given to a newcomer
 * (GPT audit BT02); the player it is held for takes it back (`reclaim`), and it is free again once the hold runs out.
 */
export const placesTaken = (m: Pick<Match, 'combatants' | 'spectatorCount'>): number => m.combatants().filter(isPerson).length + m.spectatorCount;

/** Which bot gives way first (lowest first): random bots, then the host's set from its last entry back (the first ones stay longest). */
const setRank = (c: Combatant): number => (c.botSet ? 1_000_000 - c.botSet.index : 0);

/** The general bot names (content/botNames.ts), still exported here for older imports. */
export { BOT_NAMES };

/** Keeps a match at a target player count by adding or removing Player Bots around the humans. */
export class BotFiller {
  /** Random bots' base profiles, dealt per side (profile.ts ProfileDealer: every team the same mix). */
  private readonly dealer: ProfileDealer;
  /** The host's bot set (sim/botSet.ts): its bots come first, in order; null: every bot random. */
  private set: BotSet | null = null;
  /** The set changed mid-match: bots are swapped in and out one at a time (stage), not all at once. */
  private staging = false;
  /** "Only these bots": the sides may be apart with none of the set waiting to even them (Match.evenOut, from stage). */
  private uneven = false;
  /** The host chose the set (a map change carries it on); otherwise it is the map's own (MapDocument.bots), or none. */
  private chosen = false;

  constructor(
    private readonly match: Match,
    private difficulty: BotDifficulty = BOT_DIFFICULTIES.normal,
    /**
     * `takeBack`: a bot takes a leaving player's place where they stood; off (the default), the slot empties and a fresh bot spawns normally.
     * `botSet`: the host's bot set (already validated: validateBotSet); without one, the map's own bots play.
     */
    private readonly opts: { takeBack?: boolean; botSet?: BotSet | null } = {},
  ) {
    this.dealer = new ProfileDealer(match.seed);
    this.chosen = botSetInUse(opts.botSet);
    this.set = this.chosen ? opts.botSet! : mapBotSet(match.map);
    match.nameBot = (look, self) => (this.namesByLook ? this.nameFor(look, self) : self.name);
  }

  /** The set the host chose (null: theirs is none, so the next map's own bots play), for a map change to carry on. */
  get hostSet(): BotSet | null {
    return this.chosen ? this.set : null;
  }

  /** The host's bot set now (null: random bots). */
  get botSet(): BotSet | null {
    return this.set;
  }

  /** Whether a changed set is still being swapped in, or the sides of "only these bots" wait to be evened out (stage). */
  get settling(): boolean {
    return this.staging || this.uneven;
  }

  /** The next random bot's base profile for a bot on `side` (it plays its look's own when it has one). */
  private nextProfile(side: string | null): BotProfile {
    return this.dealer.deal(side);
  }

  /** Whether a random bot is named after its character. */
  private get namesByLook(): boolean {
    return !this.match.dealsLooks && this.match.rules.themedNames !== false;
  }

  /**
   * A random bot's name for what it wears (content/botNames.ts): the look's own name, else its theme's next free
   * name, else a general one. Never a name in use in the match (players, bots, spectators) or the host's set's;
   * `self`: the bot being renamed (its own name is free to keep).
   */
  nameFor(look: string, self?: Combatant): string {
    const used = new Set<string>();
    for (const n of this.match.namesInUse()) used.add(n.toLowerCase());
    if (self) used.delete(self.name.toLowerCase());
    if (this.set) for (const e of this.set.entries) used.add(e.name.toLowerCase());
    // Roulette: every life wears another look, so a name after one ("Biscuit", the cat) soon names the wrong
    // character (the owner aimed at the old man and read "Biscuit"): a general name, kept for the match.
    // So too with random characters in any other mode. Themed names off (rules.themedNames): a general name for every random bot.
    const from = this.namesByLook ? look : undefined;
    // Matches differ in which names come up (the seed); seed 1 (tests, default) takes each list in order.
    return botNameFor(from, (n) => used.has(n.toLowerCase()), (this.match.seed - 1) * 37);
  }

  /**
   * The bot-characters setting changed (Match.setRules({ botCast }) first): random bots wearing a look it no
   * longer allows change into one it does, named for it. Returns how many changed.
   */
  recast(): number {
    return this.match.recastBots((look, self) => this.nameFor(look, self));
  }

  /** A team of the match by order (a set's `team`), or undefined (auto, or no such team). */
  private teamAt(i: number | undefined): string | undefined {
    return i === undefined || this.match.turned ? undefined : this.match.teams?.[i]?.id;
  }

  /**
   * The set's bot `index` by its place among its own side's bots (among those without a side: by the round they come in),
   * which deals its character: both sides get the same mix whatever their size and the list's order (SIDE-MIX, 2026-12-26:
   * by the place in the whole list, sides taking turns gave one all the Berserkers and the other all the Marksmen).
   */
  private placeOnSide(index: number): number {
    const sides = this.match.teams?.length;
    if (!sides) return index;
    const entries = this.set!.entries;
    const side = this.teamAt(entries[index]!.team);
    const before = entries.slice(0, index).filter((e) => this.teamAt(e.team) === side).length;
    return side === undefined ? Math.floor(before / sides) : before;
  }

  /** The set's bots not in the match now, in order. */
  private waiting(): { entry: BotEntry; index: number }[] {
    const set = this.set;
    if (!set) return [];
    const used = new Set<number>();
    for (const c of this.match.combatants()) if (c.kind === 'bot' && c.botSet) used.add(c.botSet.index);
    return set.entries.flatMap((entry, index) => (used.has(index) ? [] : [{ entry, index }]));
  }

  /**
   * The next bot to add: the set's first bot waiting for the team that most needs a player (its own team's
   * first, then one without a team), else a random bot; with "only these bots", null when none fits.
   */
  private pick(): { entry: BotEntry; index: number; team?: string } | 'random' | null {
    const set = this.set;
    if (!set) return 'random';
    const free = this.waiting();
    const m = this.match;
    if (m.teams) {
      const team = m.nextBotTeam()!;
      const own = free.find((x) => this.teamAt(x.entry.team) === team) ?? free.find((x) => this.teamAt(x.entry.team) === undefined);
      if (own) return { ...own, team };
      if (set.fill === 'random') return 'random';
      // Only these bots: another team with room whose own bots wait.
      const other = free.find((x) => {
        const t = this.teamAt(x.entry.team);
        if (!t) return false;
        const r = m.teamRoom(t);
        return r.on < r.size;
      });
      return other ? { ...other, team: this.teamAt(other.entry.team)! } : null;
    }
    const first = free[0];
    return first ?? (set.fill === 'only' ? null : 'random');
  }

  /** Add one bot (the set's next, else a random one). False when none can be added. */
  private addOne(): boolean {
    const p = this.pick();
    if (!p) return false;
    if (p === 'random') {
      return !!this.match.addBot((look) => this.nameFor(look), this.nextProfile(this.match.nextBotTeam()), this.difficulty, true);
    }
    const e = p.entry;
    const profile = CORE_BOT_PROFILES[this.placeOnSide(p.index) % CORE_BOT_PROFILES.length]!;
    const botSet = { index: p.index, ...(e.skill ? { skill: e.skill } : {}), ...(e.style ? { style: e.style } : {}), ...(e.squad ? { squad: e.squad } : {}) };
    return !!this.match.addBot(e.name, profile, this.difficulty, true, { ...(p.team ? { team: p.team } : {}), ...(e.look ? { look: e.look, mapCast: !this.chosen } : {}), botSet });
  }

  /**
   * The host set a new bot set (or none) mid-match. Bots already playing one of its entries keep their place
   * (matched by name, else by position in the list) and take the entry's name, look, skill, style and squad
   * now; bots whose entry is gone play on as random bots. The rest (new entries, team moves, "only these
   * bots") is swapped in one bot at a time by `stage`, so a big change never lands in one frame.
   */
  setBotSet(next: BotSet | null): void {
    const set = botSetInUse(next) ? next : null;
    this.set = set;
    this.chosen = true;
    const bots = this.match.combatants().filter((c) => c.kind === 'bot' && !c.away && c.botSet);
    const claimed = new Map<Combatant, number>();
    const taken = new Set<number>();
    if (set) {
      for (const c of bots) {
        const i = set.entries.findIndex((e, j) => !taken.has(j) && e.name.toLowerCase() === c.name.toLowerCase());
        if (i >= 0) {
          claimed.set(c, i);
          taken.add(i);
        }
      }
      for (const c of bots) {
        const i = c.botSet!.index;
        if (claimed.has(c) || i >= set.entries.length || taken.has(i)) continue;
        claimed.set(c, i);
        taken.add(i);
      }
    }
    for (const c of bots) {
      const i = claimed.get(c);
      if (i === undefined) this.match.dropSetBot(c, this.nameFor(c.look, c), this.difficulty);
      else this.match.updateSetBot(c, i, set!.entries[i]!, this.difficulty);
    }
    this.staging = true;
  }

  /**
   * One step of swapping a changed set in (call a few times a second while `settling`): one bot that no
   * longer fits (a random bot where a set bot waits for its team, a set bot on the wrong team, any random
   * bot under "only these bots") goes, and the fill brings in the next. Returns whether the roster changed.
   */
  stage(fill: number): boolean {
    if (!this.staging) {
      // (Everyone is told of the change of side as of a player's own: Match.teamMoved.)
      this.uneven &&= this.match.evenOut((c, team) => [undefined, team].includes(this.teamAt(this.set?.entries[c.botSet?.index ?? -1]?.team))) !== 'even';
      return false;
    }
    const m = this.match;
    const set = this.set;
    const bots = m.combatants().filter((c) => c.kind === 'bot' && !c.away);
    const waiting = this.waiting();
    const fits = (team: string | null) => waiting.some((x) => {
      const t = this.teamAt(x.entry.team);
      return t === undefined || t === team;
    });
    const stale = bots
      .filter((c) => {
        if (c.botSet) {
          const e = set?.entries[c.botSet.index];
          const t = this.teamAt(e?.team);
          return !e || (t !== undefined && t !== c.faction);
        }
        return !!set && (set.fill === 'only' || fits(c.faction));
      })
      .sort((a, b) => setRank(a) - setRank(b) || b.slot - a.slot)[0];
    if (stale) {
      m.remove(stale.slot);
      this.rebalance(fill);
      return true;
    }
    this.staging = false;
    const before = bots.length;
    this.rebalance(fill);
    return m.combatants().filter((c) => c.kind === 'bot' && !c.away).length !== before;
  }

  /**
   * A player joins: the worst-scoring bot on the team that needs them is removed
   * to make room (Match.takeOverBot) and they spawn normally, or they get a slot
   * of their own when there is no bot (Match.partySide: their side then). Then the
   * fill is kept. `beside`: another player at one screen, who belongs on this side,
   * that of its first player: a bot there makes room first, and with no bot at all
   * they stand there whatever the sides look like.
   */
  join(name: string, look: string | undefined, fill: number, party?: string, keys: readonly string[] = [], beside?: string): Combatant | null {
    // Back in a match they left (Match.leavers): their team, their score and their wait, as for a spectator who joins again.
    const left = this.match.leaver(keys);
    let c = this.match.takeOverBot(name, look, party, left?.team, left, beside);
    if (!c) {
      c = this.match.addHuman(name, look, left?.team ?? beside ?? (party ? this.match.partySide(party) : undefined), left);
      if (c && party) c.party = party;
    }
    this.rebalance(fill);
    return c;
  }

  /** A player leaves: their slot empties and the fill spawns a fresh bot normally (or, with `takeBack`, a bot takes their place where they were). */
  leave(slot: number, fill: number): void {
    const c = this.match.slots[slot];
    // A spectator leaving: only the slot kept for them frees up.
    if (!c) return this.match.remove(slot);
    if (c.away) {
      // Gone for good while away: the bot playing their place stays, as a bot of its own.
      this.release(slot);
      return this.rebalance(fill);
    }
    const all = this.match.combatants();
    const humans = all.filter(isPerson).length - (c.kind === 'human' ? 1 : 0);
    const bots = all.filter((x) => x.kind === 'bot' && !x.away).length;
    const want = Math.max(0, Math.min(fill - humans, MAX_PLAYER_SLOTS - humans - this.match.spectatorCount));
    if (this.opts.takeBack === true && c.kind === 'human' && bots < want) {
      this.match.handToBot(slot, this.nameFor(c.look), this.nextProfile(c.faction), this.difficulty, true);
    } else this.match.remove(slot);
    this.rebalance(fill);
  }

  /**
   * A player chooses to spectate (Match.spectate): their body leaves the match and the fill brings in a bot
   * for the place, as when a player leaves. False when they aren't a player in the match.
   */
  spectate(slot: number, fill: number): boolean {
    if (!this.match.spectate(slot)) return false;
    this.warned.delete(slot);
    this.rebalance(fill);
    return true;
  }

  /** A spectator joins play again (their kept slot and score); a bot gives way to keep the fill, as when a player joins. */
  rejoin(slot: number, fill: number): Combatant | null {
    const c = this.match.joinFromSpectating(slot);
    // (A bot that sits out makes room first, so their side loses nobody; or one that stands, where its place is theirs.)
    if (c) this.rebalance(fill, this.match.placeFrom(c));
    return c;
  }

  private warned = new Set<number>();

  /**
   * A player is away: a bot plays their place for them. `why` afk: idle but
   * connected (they come back by playing: input); dropped: their connection
   * closed, and the place is kept `holdSeconds` for their next connection
   * (reclaim, by `key`: their account, else their browser key). Without a key
   * a dropped player simply leaves.
   */
  hold(slot: number, why: 'afk' | 'dropped', key: string | null, fill: number, holdSeconds: number = AWAY.holdSeconds): boolean {
    const c = this.match.slots[slot];
    // A spectator has no body to keep: their link closing frees their place (GPT audit BT01; it used to stay listed for
    // good). What they had in the match is kept for their next connection (Match.leavers).
    if (!c) {
      if (key) this.match.keepLeaver(key, slot);
      if (this.match.isSpectator(slot)) this.leave(slot, fill);
      return false;
    }
    if (why === 'dropped' && (!key || holdSeconds <= 0)) {
      this.leave(slot, fill);
      return false;
    }
    this.warned.delete(slot);
    const until = why === 'dropped' ? this.match.tick + Math.round(holdSeconds * TICK_RATE) : null;
    if (c.away) {
      // Idle, then the connection dropped too: now held for a reconnect.
      c.away = { ...c.away, why, key: key ?? c.away.key, until };
      return true;
    }
    const profile = this.nextProfile(c.faction);
    return !!this.match.setAway(slot, { name: c.name, key, why, until, since: this.match.tick }, profile, this.difficulty);
  }

  /** A player's inputs: a player away for being idle is back the moment they play. Then the inputs are queued. */
  input(slot: number, inputs: readonly PlayerInput[]): boolean {
    const active = this.match.noteActivity(slot, inputs);
    const c = this.match.slots[slot];
    let back = false;
    if (active && c?.away?.why === 'afk') back = !!this.match.comeBack(slot);
    if (active) this.warned.delete(slot);
    this.match.queueInputs(slot, inputs);
    return back;
  }

  /**
   * Host handoff: fill a fresh match from a checkpoint. Bots come back as bots, `me` (the successor's own
   * player, marked `succ`) as a player, and everyone else as an away player whose place a bot keeps, held
   * for their next connection by their hashed key (reclaim). Returns the successor's own player; null when they were
   * watching (`lf`), to join as whoever did once the match goes on (Match.resume).
   */
  restore(cp: MatchCheckpoint, fill: number, me: { name: string; look?: string }, placed: Map<number, Combatant> = new Map()): Combatant | null {
    const age = checkpointAge(cp);
    // Fort Wars first (`fw`): everyone comes into the phase it is in, armed for it.
    const forts = cp.fw && cp.phase === 'playing' && this.match.mode instanceof FortsMode;
    if (forts) (this.match.mode as FortsMode).restoreFwState(cp.fw!, age);
    let mine: Combatant | null = null;
    const keyless: Combatant[] = [];
    // Whoever is down leaves a character to whoever lives as it (somebody may have come in as it since).
    const alive = new Set(cp.players.filter((p) => p.alive).map((p) => lookBase(p.look)));
    const everyone = new Set(cp.players.map((p) => lookBase(p.look)));
    const lookOf = (p: CheckpointPlayer, i: number): string => (p.alive || this.match.dealsLooks || !alive.has(lookBase(p.look)) ? p.look : (freeLook(this.match.seed, i, 0, everyone, () => true) ?? p.look));
    // People first (their teams as they were), then the bots. `placed`: each checkpoint player's index → their new place.
    // (The living bots before those who are down, whose character one of them may have by now.)
    const late = (p: CheckpointPlayer) => (p.kind === 'human' ? 0 : p.alive ? 1 : 2);
    const order = cp.players.map((p, i) => ({ p, i })).sort((a, b) => late(a.p) - late(b.p));
    for (const { p, i } of order) {
      if (p.kind === 'bot') {
        const profile = this.nextProfile(p.team);
        const c = this.match.addBot(p.name, profile, this.difficulty, true);
        if (!c) continue;
        this.match.restoreLook(c, validLookId(p.look));
        this.match.restoreCombatant(c, p);
        placed.set(i, c);
        continue;
      }
      const self = p.succ === 1 && !mine;
      const c = this.match.addHuman(self ? me.name : p.name, lookOf(p, i), p.team);
      if (!c) continue;
      this.match.restoreCombatant(c, p);
      placed.set(i, c);
      if (self) mine = c;
      // Their place waits for them: whose link was gone already for what was left of that time (nothing: `watch` ends it, as
      // the old host would have), everybody else longer than usual.
      else if (p.key) this.hold(c.slot, 'dropped', p.key, fill, p.hold === undefined ? HANDOFF_HOLD_SECONDS : Math.max(p.hold, 1 / TICK_RATE));
      else keyless.push(c);
    }
    // With no key (a second player at the old host's screen) a bot takes their place over for good, as it stands, once
    // everyone in the record is in the match: it isn't filled up before that, and no two bots get one name.
    for (const c of keyless) this.match.handToBot(c.slot, this.nameFor(c.look), this.nextProfile(c.faction), this.difficulty, true);
    // (Their own pick once everybody has their character back: it may be one of those.)
    if (mine) this.match.pickAnew(mine, me.look);
    this.match.restoreLeavers(cp.lf ?? [], cp.zo?.[0]);
    if (!cp.lf?.some((l) => l.succ)) mine ??= this.match.addHuman(me.name, me.look);
    // Fireteams: the squads and their points as the old host had them (follow-ups).
    this.match.restoreSquads(cp, placed);
    this.rebalance(fill);
    // The mode's own state, for Match.resume to put back once it has reset the mode: Breakthrough's (`bt`), who is out in
    // it (`fp`) by their slots here (whoever has no place in this match is left out).
    const slotOf = (i: number): number[] => {
      const c = placed.get(i);
      return c && this.match.slots[c.slot] === c ? [c.slot] : [];
    };
    this.match.handedMode = cp.bt ? { ...cp.bt, f: (cp.bt.fp ?? []).flatMap(slotOf) } : null;
    this.match.handedState = { ...(cp.zo ? { zo: cp.zo } : {}), ...(cp.kh ? { kh: cp.kh } : {}), ...(cp.ls ? { ls: cp.ls, places: new Map([...placed.keys()].flatMap((i) => slotOf(i).map((slot): [number, number] => [i, slot]))) } : {}), age, ...(forts ? { forts } : {}) };
    this.match.handedRound = cp.rn ?? null;
    return mine;
  }

  /** A new connection takes back the place held for `key` (a dropped player reconnecting), `look` its pick now (Match.pickAnew). Null when none is held. */
  reclaim(key: string, name: string, look?: string): Combatant | null {
    const c = this.match.combatants().find((x) => x.away && x.away.key === key);
    if (!c) return null;
    this.warned.delete(c.slot);
    this.match.pickAnew(c, look);
    return this.match.comeBack(c.slot, name);
  }

  /** Whether this player is away (a bot plays for them). */
  isAway(slot: number): boolean {
    return !!this.match.slots[slot]?.away;
  }

  /**
   * Once a second or so: warn players about to go idle, hand idle players'
   * places to bots (`afkSeconds`; 0: never), and end holds that ran out (the
   * bot stays). `people`: the slots this applies to (online players; never the
   * host's own player in a browser-hosted game).
   */
  watch(fill: number, people: ReadonlySet<number>, afkSeconds: number = AWAY.afkSeconds, kickMinutes: number = AWAY.kickMinutes): AwayChanges {
    const out: AwayChanges = { warn: [], away: [], released: [], kick: [] };
    const m = this.match;
    for (const c of m.combatants()) {
      const away = c.away;
      if (away && away.until !== null && m.tick >= away.until) {
        out.released.push(away.name);
        this.release(c.slot);
      }
    }
    if (out.released.length) this.rebalance(fill);
    // Idle time counts only while the match is being played.
    if (m.phase !== 'playing') {
      m.resetIdle();
      this.warned.clear();
      return out;
    }
    if (afkSeconds <= 0) return out;
    // Away for being idle too long, still connected: the host removes them (someone opening many tabs and leaving them).
    if (kickMinutes > 0) {
      for (const c of m.combatants()) {
        const a = c.away;
        if (a?.why === 'afk' && people.has(c.slot) && a.since !== undefined && m.tick - a.since >= kickMinutes * 60 * TICK_RATE) out.kick.push(c.slot);
      }
      // A spectator has no body for a bot to play: one who sends no camera input at all for as long is removed too.
      for (const slot of m.spectatorSlots()) if (people.has(slot) && m.idleSeconds(slot) >= kickMinutes * 60) out.kick.push(slot);
    }
    for (const c of m.combatants()) {
      if (c.kind !== 'human' || !people.has(c.slot)) continue;
      const idle = m.idleSeconds(c.slot);
      if (idle >= afkSeconds) {
        this.hold(c.slot, 'afk', null, fill);
        out.away.push(c.slot);
      } else if (idle >= afkSeconds - AWAY.warnSeconds && !this.warned.has(c.slot)) {
        this.warned.add(c.slot);
        out.warn.push(c.slot);
      }
    }
    return out;
  }

  /** A held place is no longer kept: the bot playing it stays, under a bot name. */
  private release(slot: number): void {
    const c = this.match.slots[slot];
    if (!c?.away) return;
    if (c.away.key) this.match.keepLeaver(c.away.key, slot);
    delete c.away;
    c.pick = 'auto';
    if (!this.match.dealsLooks) c.ownLook = undefined;
    delete c.party;
    c.name = this.nameFor(c.look, c);
    this.warned.delete(slot);
  }

  /** Bot skill now (the host can change it mid-match: retune). */
  get skill(): BotDifficulty {
    return this.difficulty;
  }

  /** The host changed bot skill (and maybe style): bots in the match and bots added later play that way. */
  retune(difficulty: BotDifficulty, style?: MatchRules['botStyle']): void {
    this.difficulty = difficulty;
    this.match.retuneBots(difficulty, style);
  }

  /**
   * How many places each team has: its size; with more places than the sizes add up to (a dedicated server's BOT_FILL),
   * the rest dealt as newcomers are (Match.playerFaction: each to the team least full for its size). Without that share
   * every rebalance took the bots over the sizes out and put as many new ones back (DED-FILL-CHURN, 2026-12-22).
   */
  private shares(fill: number): Map<string, number> {
    const sizes = this.match.teamTargets();
    const out = new Map(sizes);
    let spare = Math.min(fill, MAX_PLAYER_SLOTS - this.match.spectatorCount);
    for (const n of sizes.values()) spare -= n;
    for (; spare > 0 && out.size; spare--) {
      let best = '';
      let least = Infinity;
      for (const [id, n] of out) {
        const full = n / sizes.get(id)!;
        if (full < least - 1e-9) {
          least = full;
          best = id;
        }
      }
      if (!best) break;
      out.set(best, out.get(best)! + 1);
    }
    return out;
  }

  /**
   * Keep humans + bots at `fill`. Too many: bots go, the worst-scoring first
   * (fewest kills less deaths, as when a player joins), from the team most
   * over its size so the sides stay as set. Too few: bots join and spawn
   * normally on the teams that need them. `first`: bots that sit out go first (`down`), or those with a life (`up`).
   */
  rebalance(fill: number, first?: 'up' | 'down'): void {
    const life = (c: Combatant) => (first && this.match.hasLife(c) !== (first === 'up') ? 1 : 0);
    // Uneven teams resized: a team over its size gives up bots first (worst-scoring first), then the fill tops the others up.
    if (this.match.teams && !this.match.turned) {
      // ("Only these bots" is kept to the sizes as it always was: which team its next bot goes to depends on them.)
      const targets = this.set?.fill === 'only' ? this.match.teamTargets() : this.shares(fill);
      const score = (c: Combatant) => c.kills - c.deaths;
      for (const t of this.match.teams) {
        const on = this.match.combatants().filter((c) => c.faction === t.id);
        const spare = on.filter((c) => c.kind === 'bot' && !c.away).sort((a, b) => life(a) - life(b) || setRank(a) - setRank(b) || score(a) - score(b) || a.kills - b.kills || b.slot - a.slot);
        for (let n = on.length; n > (targets.get(t.id) ?? n) && spare.length; n--) this.match.remove(spare.shift()!.slot);
      }
    }
    const all = this.match.combatants();
    const humans = all.filter(isPerson).length;
    const bots = all.filter((c) => c.kind === 'bot' && !c.away);
    // Spectators aren't in the match (a bot plays in their place) but each keeps a slot.
    const want = Math.max(0, Math.min(fill - humans, MAX_PLAYER_SLOTS - humans - this.match.spectatorCount));
    const targets = this.match.teamTargets();
    for (let i = bots.length; i > want; i--) {
      // In team modes, take bots from the team most over its size so the sides stay as set.
      const live = this.match.combatants();
      // How full the team stays without one of its bots: the team left fullest gives one up (ties: the bigger team).
      // (Where the fallen turn, the turned bots go first, and the last of the living never.)
      const over = (team: string | null) => (this.match.turned ? (team === TURNED_SIDES[1].id ? 1 : 0) : (live.filter((c) => c.faction === team).length - 1) / (team ? (targets.get(team) ?? 1) : 1));
      const score = (c: Combatant) => c.kills - c.deaths;
      const left = live.filter((c) => c.kind === 'bot' && !c.away && !this.match.lastLiving(c)).sort((a, b) => over(b.faction) - over(a.faction) || life(a) - life(b) || setRank(a) - setRank(b) || score(a) - score(b) || a.kills - b.kills || b.slot - a.slot);
      if (!left.length) break;
      this.match.remove(left[0]!.slot);
    }
    // The host's set first, in order (per team in team modes), then random bots (unless the set says only these).
    for (let i = bots.length; i < want; i++) if (!this.addOne()) break;
    this.uneven = this.set?.fill === 'only' && !!this.match.teams;
  }
}

/** What one trigger pull does: the weapon's own fire, or its second trigger. */
interface Trigger {
  id: string;
  kind: WeaponDefinition['kind'];
  damage: number;
  pellets: number;
  spread: number;
  range: number;
  projectile?: ProjectileSpec;
  alt?: true;
  pierce?: number;
  chain?: WeaponDefinition['chain'];
  status?: StatusHit;
  knockback?: number;
  recoil?: WeaponDefinition['recoil'];
  headshot?: number;
  /** Second triggers: their own kick and falloff (AltFire). */
  kick?: KickSpec;
  /** The primary trigger's recoil in the fire mode it was pulled in (sim/fireModes.ts). */
  modeKick?: KickSpec | null;
  /** Dual wielding: the round is one of a pair's (its trade applies), and `off` when the second gun fired it. (Not named `akimbo`: a WeaponDefinition has a field of that name, and tests fire a definition as a trigger.) */
  pair?: AkimboSpec;
  off?: true;
  falloff?: FalloffSpec;
  /** A charge weapon's shot: how full the charge was (0-1; the shot event's `c`). (Not `charge`: a WeaponDefinition's field.) */
  charged?: number;
}

/** A shield held toward a Repulsion blast (Match.coneBlast): the share of the throw that still moves its holder. */
const BRACED_PUSH = 0.4;

/** Leader variant (rules.leaders 'vip'): extra points for downing an enemy team's leader. */
export const LEADER_BOUNTY = 3;

/** Past this many thinking bots, bots think in full on one tick in BOT_THINK_EVERY (Match.botBudget). */
export const BOT_FULL_RATE = 40;
/** Big matches: a full think every this many ticks (20 Hz); steering or coasting in between. */
export const BOT_THINK_EVERY = 3;
/** Match.rewind: ground counts within this far (m) under a remembered place (a lift a hand lower still does). */
const REWIND_GROUND = 0.3;
/** ...and what of the way they moved is still theirs there: stamina and its timers, and the jump key as it was held. */
const REWIND_KEEPS = ['stamina', 'rest', 'winded', 'moveCd', 'jd', 'mh'] as const;
/** Think budget: full thinks a tick past an even share (thinking bots / BOT_THINK_EVERY) before the rest wait a tick. */
const BOT_THINK_SLACK = 6;
/** In those matches, bots this far (m) from every player move at half rate (Match.relaxedMove). */
export const RELAXED_RANGE = 45;
/** Bots this close (m) to a buried tunnel's footprint always make the exact move (Match.relaxedMove). */
const RELAXED_BORE = 2;
const NO_BORES: readonly GroundCut[] = [];
/**
 * Out of the play area (Match.stepOutOfBounds): checked every `every` ticks; a player standing outside is told after
 * `warn` seconds and put back inside after `back` seconds.
 */
export const OUT_OF_BOUNDS = { every: 30, warn: 1, back: 6 } as const;
/** The least gap (m) `c` gets out through by itself: lying down, by its size (a small one under a truck). Bots stay on their feet, and floaters can't lie down. */
const leastGap = (c: Combatant): number => (c.kind === 'human' && stanceFor(locomotionOf(c.look), 2) === 2 ? STANCES[2].height * c.size + GAP_OVER_LYING : GAP_ON_FEET);
/** The highest thing a standing jump takes a body over (m): the jump's top, less a little to clear it. */
const JUMP_CLEARS = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity) - 0.1;
/** Getting out of a vehicle going faster than this (m/s), you're put out behind it (Match.leaveMount). */
const EXIT_BEHIND_SPEED = 3;
/** ...and it can't run you over for this long (ticks) after (it glides on as you step down). */
const EXIT_SAFE_TICKS = 60;

/** Bots this close (m) to a portal's edge always make the exact move (Match.relaxedMove). */
const RELAXED_PORTAL = 6;
/** Held buttons a coasting bot keeps (movement stance); fire, use, jump and the rest are one-shot. */
const COAST_BUTTONS = BUTTON_SPRINT | BUTTON_CROUCH | BUTTON_PRONE;
/**
 * Route searches bots may start in a tick (NavWorld.beginTick; BOT_AI_PLAN.md Phase C item 4): a 96-bot match averages
 * about ten a tick, its spikes (a respawn wave, a flag taken: everyone's goal moves at once) several times that; those
 * over it wait a tick, following the route they have.
 */
const SEARCH_BUDGET = 24;
/** The character `c` chose, whatever it plays just now. */
const ownCharacter = (c: Combatant): string => c.ownLook ?? c.risen ?? c.look;
/** Places all over the map asked for a way out of a room (Match.behindDoors). */
const SHUT_IN_PLACES = 7;
/** Searches a tick for that and for who could get to a place (Match.shutInWith); the rest in the next tick. */
const SHUT_IN_SEARCHES = 16;
/** What was found out about a place holds this long: longer than going through every place of a big map takes. */
const PLACE_KNOWN_TICKS = TICK_RATE * 4;
/**
 * The tick's budget for bots' heavy calls (bot review 2026-12-11, fix 8; NavWorld.beginTick): long route searches (ends
 * over 150 m apart, a few ms each) a tick, and physics calls for vehicle fit checks (a long route's check was thousands,
 * 25-47 ms in one tick for one bot; now about 2 ms a tick at most, spread over the ticks it takes). Counted, not timed,
 * so a match plays the same on every machine.
 */
const LONG_SEARCH_BUDGET = 2;
const FIT_BUDGET = 400;

/** Crouching steadies your aim; lying prone steadies it more. */
const STANCE_SPREAD = [1, 0.7, 0.5] as const;
/** (In sim/gunplay.ts, shared with client prediction.) */
export { NO_SCOPE_SPREAD, SCOPE_UP_ADS };

/** Extra spread from moving and jumping (radians); multi-pellet guns already spray, so they care less. */
function movementSpread(c: Combatant, def: Trigger): number {
  if (def.kind === 'melee') return 0;
  const k = def.pellets > 1 ? 0.35 : 1;
  const run = Math.min(1, c.moveSpeed / PLAYER.runSpeed);
  return (run > 0.25 ? 0.014 * run : 0) * k + (c.move.grounded ? 0 : 0.035 * k);
}

/** Scoped: a third of the spread. Scope weapons fired unscoped: a wide no-scope cone (NPCs aim their own way). */
/** Spread while aiming down the sights of an unscoped gun. */
const ADS_SPREAD = 0.55;

function aimSpread(c: Combatant, def: Trigger, spread: number): number {
  const w = getWeapon(def.id);
  if (def.alt || c.npc) return spread;
  // Aiming down the sights tightens every gun; scopes most of all.
  if (!w.view.zoomFov) return c.prevButtons & BUTTON_ZOOM ? spread * ADS_SPREAD : spread;
  if (c.prevButtons & BUTTON_ZOOM) return spread * 0.35;
  return spread + (w.view.zoomFov < 0.5 ? 0.05 : 0.012);
}

function primaryTrigger(def: WeaponDefinition, firing?: Firing): Trigger {
  return {
    ...(firing && firing.index > 0 ? { modeKick: firing.kick } : {}),
    id: def.id,
    kind: def.kind,
    damage: def.damage,
    pellets: def.pellets,
    spread: def.spread,
    range: def.range,
    ...(def.projectile ? { projectile: def.projectile } : {}),
    ...(def.pierce ? { pierce: def.pierce } : {}),
    ...(def.chain ? { chain: def.chain } : {}),
    ...(def.status ? { status: def.status } : {}),
    ...(def.knockback ? { knockback: def.knockback } : {}),
    ...(def.recoil ? { recoil: def.recoil } : {}),
    ...(def.headshot !== undefined ? { headshot: def.headshot } : {}),
  };
}

/** A charge weapon's shot on release after `held` ticks: its damage scaled, the charge (0-1) carried to the shot event. */
function chargedTrigger(def: WeaponDefinition, firing: Firing, held: number): Trigger {
  const t = primaryTrigger(def, firing);
  t.damage = def.damage * chargeScale(def.charge!, held);
  t.charged = Math.min(1, held / def.charge!.maxTicks);
  if (def.projectile?.emp) t.projectile = chargedEmp(def, held);
  return t;
}

/** A round from one gun of a pair: the weapon's own trigger with the pair's trade; `off`: the second gun's. */
function pairTrigger(def: WeaponDefinition, firing: Firing, akimbo: AkimboSpec, off: boolean): Trigger {
  const t = primaryTrigger(def, firing);
  t.pair = akimbo;
  if (off) t.off = true;
  return t;
}

/** A heat trigger's shot (AltFire ammo `heat`): `cost` hundredths of the bar; full overheats it (as spendRound). */
export function altHeat(w: { heat?: number; overheated?: boolean }, alt: { cost: number }): void {
  w.heat = Math.min(1, (w.heat ?? 0) + alt.cost / 100);
  if (w.heat >= 1) w.overheated = true;
}

/** Use one round (or add heat) for a shot; false when the weapon can't fire. */
/** A combatant's PlayerSnapshot `pu` bits (Phantom isn't one: FX_PHANTOM, which firing clears for a moment). */
function powerBits(c: Pick<Combatant, 'speedTicks' | 'damageTicks' | 'power'>): number {
  const p = c.power;
  return (
    (c.speedTicks > 0 ? POWERUP_SPEED_BIT : 0) |
    (c.damageTicks > 0 ? POWERUP_DAMAGE_BIT : 0) |
    (p.overdrive > 0 ? POWERUP_OVERDRIVE_BIT : 0) |
    (p.rapid > 0 ? POWERUP_RAPID_BIT : 0) |
    (p.vampire > 0 ? POWERUP_VAMPIRE_BIT : 0) |
    (p.regen > 0 ? POWERUP_REGEN_BIT : 0) |
    (p.moon > 0 ? POWERUP_MOON_BIT : 0) |
    (p.bottomless > 0 ? POWERUP_BOTTOMLESS_BIT : 0)
  );
}

function spendRound(w: WeaponState): boolean {
  // Limited mounted ammunition (the Tank's shells): none aboard, no shot; heat (if any) still paces it.
  if (w.shells !== undefined) {
    if (w.shells <= 0 || w.overheated) return false;
    w.shells--;
  }
  const heat = w.def.heat;
  if (heat) {
    if (w.overheated) return false;
    w.heat = (w.heat ?? 0) + heat.perShot;
    if (w.heat >= 1) {
      w.heat = 1;
      w.overheated = true;
    }
    return true;
  }
  if (w.def.magazine > 0) {
    if (w.mag === 0 || w.unchambered) return false;
    w.mag--;
  }
  return true;
}

/** A core weapon by id (undefined for none): the small-splash rule's lookup. */
const weaponById = (id: string): WeaponDefinition | undefined => CORE_WEAPONS[id];

/** Whether a hit came from a melee strike (a melee weapon, a punch or a kick): melee strength counts, not damage dealt. */
function isMeleeWeapon(weapon: string): boolean {
  if (weapon === UNARMED.punch.id || weapon === UNARMED.kick.id) return true;
  return CORE_WEAPONS[weapon]?.kind === 'melee';
}

/** Body-zone damage multiple for a weapon: head, torso, legs or arms (spec §11). */
function zoneScale(gp: Gunplay, zone: HitZone): number {
  return zone === 1 ? gp.head : zone === 2 ? gp.legs : zone === 3 ? gp.arms : 1;
}
/** Movement multiplier from status effects (frozen solid, chilled, slowed) and the mode (carrying a flag). */
function statusSpeed(c: Combatant): number {
  if (c.frozenTicks > 0) return 0;
  return (c.slowTicks > 0 ? 0.55 : 1) * impactSpeed(c.impact) * (1 - 0.6 * c.chill) * (c.modeSpeed ?? 1) * (c.classSpeed ?? 1);
}

/** The least speed into a surface (m/s) a bouncing projectile's knock is heard at (protocol `bounce`). */
export const BOUNCE_SOUND_SPEED = 1.2;
const inZone = (z: Zone, feet: Vec3): boolean => zoneContains(z.kind, z.pos, z.radius, feet);

/** Status bits for snapshots (STATUS_*). */
function statusBits(c: Combatant): number {
  return (c.move.jet ? FX_JET : 0) | (c.move.swim ? FX_SWIM : 0) | (c.burnTicks > 0 ? STATUS_BURN : 0) | (c.poisonTicks > 0 ? STATUS_POISON : 0) | (c.slowTicks > 0 ? STATUS_SLOW : 0) | (c.frozenTicks > 0 ? STATUS_FROZEN : 0) | (c.chill > 0.05 ? STATUS_CHILL : 0);
}

function altTrigger(def: WeaponDefinition, alt: AltFire): Trigger {
  return {
    id: def.id,
    kind: alt.kind,
    damage: alt.damage ?? def.damage,
    pellets: alt.pellets ?? def.pellets,
    spread: alt.spread ?? def.spread,
    range: alt.range ?? def.range,
    ...(alt.projectile ? { projectile: alt.projectile } : {}),
    ...(alt.kick ? { kick: alt.kick } : {}),
    ...(alt.falloff ? { falloff: alt.falloff } : {}),
    ...(alt.headshot !== undefined ? { headshot: alt.headshot } : {}),
    alt: true,
  };
}

/** Two decimals (event positions). */
const round2 = (v: number): number => Math.round(v * 100) / 100;
