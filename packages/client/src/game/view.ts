// Ray's side effect (scene picking, camera.getForwardRay): Babylon's pointer handling can pick on any scene, and
// only the MapMaker imported it before it loaded on demand.
import { BuildTurns } from './buildTurns.ts';
import { isSwing } from './eventClip.ts';
import { currentCap, heldQuality, installDeviceBudget, thisDevice } from './deviceBudget.ts';
import { BreakWallVisuals } from './breakWallVisuals.ts';
import { IndoorFill } from './indoorFill.ts';
import { SkyEnvironment, environmentSize } from './skyEnvironment.ts';
import { weaponsReflectSky } from './weaponFinish.ts';
import { probeRoom, type RoomLook, type RoomShape } from '../audio/roomEcho.ts';
import '@babylonjs/core/Culling/ray';
import type { PerfCounter } from '@babylonjs/core/Misc/perfCounter';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Frustum } from '@babylonjs/core/Maths/math.frustum';
import type { Plane } from '@babylonjs/core/Maths/math.plane';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
// Roulette: team-colour outlines (its Teams variant) and a jackpot's glow (an overlay) on characters.
import '@babylonjs/core/Rendering/outlineRenderer';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { createMountNode, mountGun, mountMuzzle, mountTurret, setMountGlow, wheelsOf } from './mountVisuals.ts';
import { CockpitInterior, type CockpitDrive } from './cockpitInterior.ts';
import { createPictureCamera, createViewCamera, poseCamera } from './cameraPose.ts';
import { canopyHarness, createCanopy, placeCanopy, releaseCanopy, type CanopyHarness } from './canopyVisuals.ts';
import { BackdropVisuals } from '../backdrop.ts';
import { MIX_SIZE, MIX_SIZE_HIGH } from '../outsideGround.ts';
import { BorderVisuals } from '../borderVisuals.ts';
import { FoliageVisuals } from '../foliage.ts';
import { EnvironmentVisuals } from '../environment/environmentVisuals.ts';
import { envBatchedOn } from '../environment/envFlag.ts';
import { grassBendIn, TREAD, treadRadius } from '../environment/grassBend.ts';
import type { ClientMount } from './mountState.ts';
import { showCharges } from './foamPucks.ts';
import { EmpFx, mineOffSeconds, mountOffSeconds } from './empFx.ts';
import { REWIND_ARM_MS, RewindDial, RewindFx, plainDisc, retakeRing } from './rewindMine.ts';
import { putAt } from './atRest.ts';
import { ARSENAL_LOOKS, ZoneVisuals, animateArsenalProjectile, createArc, createArsenalProjectile, createAura, createBeam, layBeam, pointAlong, setAura, warmAuras } from './arsenalVisuals.ts';
import { following, type MuzzleAnchor } from './muzzleAnchor.ts';
import { muzzlePoint } from './muzzlePoint.ts';
import { bodyCapsule } from './bodyCapsule.ts';
import { SpentShots } from './spentShots.ts';
import { SWARM_TUBES, SwarmFx } from './swarmFx.ts';
import { streamPoint, streamStart, type StreamStart } from './streamBlend.ts';
import type { ProjectileSample } from './interpolation.ts';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Mesh as MeshClass } from '@babylonjs/core/Meshes/mesh';
import { CreateLines } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import {
  SHIELD_ZONE,
  armsLookFor,
  blockBoxes,
  propBoxes,
  PLAYER,
  POWERUP_REGEN_BIT,
  angleDelta,
  WEAPONS_BY_SLOT,
  weaponByCode,
  weaponCode,
  getWeapon,
  heldModel,
  CORE_WEAPONS,
  gunplayOf,
  THROWABLES,
  THROWABLE_DEFS,
  throwableModel,
  SMOKE,
  smokeBlocks,
  type SmokeCloud,
  type ThrowableKind,
  type MapDocument,
  type PropEntity,
  type PickupEntity,
  type Vec3,
  type WeaponDefinition,
  type WeaponHold,
  type WorldBox,
  PROJECTILE_VISUALS,
  type ProjectileVisual,
  STREAM_VISUALS,
  type ZoneSnapshot,
  FX_CLOAK,
  FX_PHANTOM,
  FX_PROTECTED,
  FX_JET,
  CHUTE_GLIDER,
  CHUTE_PARACHUTE,
  floatSurface,
  liquidAt,
  mapLiquids,
  type Liquid,
  type LiquidBox,
  type OBox,
  DEFAULT_BLOOD,
  lookBlood,
  NPC_LOOK_PREFIX,
  NPC_ROLE_SPECS,
  npcLookRole,
  type BloodKind,
  EffectsWorld,
  buildMapDecor,
  cachedWallSections,
  type WallSection,
  debrisBurst,
  debrisOverCap,
  vehicleDebris,
  mapTerrainMesh,
  environmentShapes,
  type MapEntity,
  type Movers,
  MOUNT_WRECK_FADE_SECONDS,
  mountDamageState,
  getLook,
  hangDepth,
  ladderAt,
  SWIM_DEPTH,
  mapLadders,
  type Ladder,
  mapZiplines,
  type Zipline,
  suspensionOf,
  hungPropLift,
  propFlushLifts,
  getProp,
  type Stance,
  type MapWeather,
  type SkyDefinition,
  isBreakableProp,
  isAmmoBoxPickup,
  AMMO_BOX_KIT_HAND_SCALE,
  AMMO_BOX_KIT_SCALE,
  AMMO_BOX_MODEL,
  indoorProps,
  underCover,
  lightsOnAt,
  TICK_RATE,
  materialSurface,
  propSurface,
  dodgeTicks,
  thirdPersonNear,
  liveMount,
} from '@tiletrigger/shared';
// The props' contact faces (docs/LOOK.md, "No flicker: props"): with the match code, never in the menu's bundle.
import { PROP_CONTACTS } from '@tiletrigger/shared/propContacts';
import type { InsigniaId } from '@tiletrigger/shared';
import { INSIGNIA_HALF, createInsigniaMesh } from './insigniaMesh.ts';
import { rankGlow } from './rankGlow.ts';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Material } from '@babylonjs/core/Materials/material';
import { BloodVisuals, bloodPreference } from './bloodVisuals.ts';
import { Splats } from './splatDecals.ts';
import { FIRE_LIGHTS_MAX, PatchFires } from './patchFire.ts';
import { FlashLights } from './flashLights.ts';
import { FLASH_LIGHT, maskRoom } from './flashLightPlan.ts';
import { GlowLights } from './glowLights.ts';
import { glowPieces } from './glowLightPlan.ts';
import { BlastMarks, type BlastKind } from './blastMarks.ts';
import { ChemBursts, chemKindOf } from './chemBurst.ts';
import { PosedBody, RAGDOLL_PREWARM, Ragdoll, type DeadBody } from './ragdoll.ts';
import { RAGDOLL_BUDGET, fitBudget, screenShare, tierFor, type RagdollTier } from './ragdollBudget.ts';
import { Atmosphere, SMALL_CASTER_REACH } from './atmosphere.ts';
import { VeilDraws } from './veilDraws.ts';
import { PropBatches, joinsPropBatch, propLoadOrder, sightOf } from './propBatches.ts';
import { kitOneOn } from './kitOne.ts';
import { castAsShot, castSmall } from './shadowFlags.ts';
import { shadowOnly, shadowOnlyEnd, wantsShadowSelf } from './shadowSelf.ts';
import { askAsDrawn } from './askedAsDrawn.ts';
import { ImpactVisuals, VEHICLE_SMOKE } from './impactVisuals.ts';
import { ThrowArc } from './throwArc.ts';
import { createBoomRing, warmBoomRing } from './boomRing.ts';
import { OwnStar, createStarFlash, kickFlash, starFlashOn, warmStarFlash } from './muzzleVisuals.ts';
import { createRocketFlame, plants, stretchAsPlanted, warmRocketFlame } from './stretchedWarm.ts';
import { MuzzleFlashRig, loadMuzzleFlashes, muzzleEffectFor, noMuzzleFlash } from './muzzleFlash.ts';
import { landStyle } from './projectileLand.ts';
import { BLAST_FADE_IN, SAFE_MUZZLE, blastSize, blastStrength, ease, indicator, reduceFlashing } from './reduceFlashing.ts';
import { EyeAdaptation, eyeFor } from './eyeAdaptation.ts';
import { bodyGlowColor, bodyGlowScale, easePhantom, phantomShown } from './powerupGlow.ts';
import { addKick, kickAt, type HitKick } from './hitKick.ts';
import { shakeScale } from './combatPrefs.ts';
import { addShake, shakeLeft } from './cameraShake.ts';
import { SteadyArcs } from './steadyArcs.ts';
import { ScopeGlints } from './scopeGlint.ts';
import { GodotVfx, type VfxHandle } from './godotVfx.ts';
import { LastingFx } from './lastingFx.ts';
import { HeatHaze, exhaustHeat } from './heatHaze.ts';
import { FIRE_FX, ballPlace, straightDown } from './fireFx.ts';
import { groundGrassFor, softOnLow } from '../groundGrass.ts';
import { campusLooks } from '../looks.ts';
import { PropFlames } from './propFlames.ts';
import { isRoundProp, propHoleTargets, strikeProp, type PropHoleTarget } from './propHoles.ts';
import { landed, type OwnRound } from './ownRounds.ts';
import type { HoleRef } from './impactVisuals.ts';
import { ACCENT_RANGE, arcFx, explosionFor, splashSpecOf, farFxSize, gameplayFx, impactStyle, lastingFx, lastingKeys, marksOfFace, mappedEffects, mappedPacks, meleeImpact, roomLook, splashFor, surfaceMap, surfaceOfFace, weaponImpact, type FxRef, type Surface, type SurfaceMap } from './fxMap.ts';
import { blastArt, blockMark, markRow } from './bulletMarks.ts';
import { buildPathMeshes, mergePathMeshes, pathLightLimit } from '../pathMeshes.ts';
import { pathLifts } from '../pathLift.ts';

/** Seconds a physics debris chunk lies around before shrinking away. */
const DEBRIS_LIFE = 6;
/**
 * Debris chunks (blasts', broken props', walls', shields') lying at once at most: the oldest go first. Each is a
 * physics body; their drawing is one instanced box (View.debrisChunk), so the count costs bodies, not draws.
 */
const DEBRIS_MAX = 160;
/** How fast a vehicle's drawn turret and barrel follow their gunner's aim (rad/s; View.turnTurret). */
const TURRET_TURN = 2.5;
import { MapStyler } from '../mapMeshes.ts';
import { breakableApart } from '../levelDrawing.ts';
import { buildRoadMeshes } from '../roadMeshes.ts';
import { FloorsOverWalks } from '../underFloors.ts';
import { ModelLibrary } from '../content/models.ts';
import { disposeTree } from '../content/disposeTree.ts';
import { BLAST_HAZE, blastHazeDepth, type BlastSmoke } from './blastHaze.ts';
import { DROP_LIE_HEIGHT, PICKUP_BOB, PICKUP_HOVER, dropFall, createLootOutline, createPickupVisual, pickupRoom, warmDropRing } from './pickupVisuals.ts';
import { PickupBatch } from './pickupBatch.ts';
import { setGlow } from './glow.ts';
import { setCreatureGlow } from '../content/creatureGlow.ts';
import { nightSky, setLampPanes } from '../content/lampPanes.ts';
import { LOOT_GLOW_RANGE, airGlowLevel, lootGlowKey, lootGlowLevel, lootOutlineAlpha, lootOutlineRadii } from './lootGlow.ts';
import { HEAL_FX_SECONDS, STATUS_FX_RANGE, StatusFx, plainStatus } from './statusFx.ts';
import { POWERUP_AURA, powerupAuraKey } from './powerupAura.ts';
import { LIQUID_LOOKS, ScenarioVisuals } from './scenarioVisuals.ts';
import { createPropNode, propLoaded, spawnStructures } from './propVisuals.ts';
import { nearSpawn, type SpawnGate, type Structure } from './spawnView.ts';
import { CityVisuals } from './cityVisuals.ts';
import { SkyEffects } from './skyEffects.ts';
import { OwnClaws } from './claws.ts';
import { cloudReady, dressNewMaterials } from './cloudShadows.ts';
import { WeatherVisuals } from '../weatherVisuals.ts';
import { DayCycleView, dayCycleChange, type DayCycleParts } from './dayCycleView.ts';

import { LoadOrder, useLoadOrder } from '../content/loadOrder.ts';
import { madeLater } from '../content/retryLoad.ts';
import { bodyDrawable, contextLossCount, contextLossLine, noteBodiesBack, noteContextLost, noteContextRestored, refillThinInstances } from './contextLosses.ts';
import { CharacterLibrary, setCharacterLodCrowd, setInstanceWrap, setCharacterLodZoom, type CharacterInstance } from '../content/characters.ts';
import { freshMaterials, installMaterialWalk } from '../content/freshMaterials.ts';
import { testMode } from '../testMode.ts';
import { configureGovernor, governed, governor, governedDebris, governedShadowCharacters, governedShare } from './frameGovernor.ts';
import { SPLIT_REACH, propLodZoom, setPropLodReach, setPropLodZoom, splitReachOn } from './propLod.ts';
import { CHARACTER_TEXTURE_FAR, CharacterTextures, installCharacterUploads, ktx2ContextLost, ktx2ContextRestored, spreadOtherKtx2, type BodyView } from '../content/characterTextures.ts';
import { uploadSpread, WARM_FAR_ROW, WARMUP_BODIES, warmupList, warmupPlaces } from './charWarmup.ts';
import { readBodies, type BodyReadiness } from './bodyReadiness.ts';
import { nameNewShaders, type ShaderBuilt } from './shaderNames.ts';
import { decodeBeside, lateImages, spreadImageUploads } from './lateUploads.ts';
import { SwarmHeld } from './swarmHeld.ts';
import { carry, cutMagazineAhead, freeMagazine, freeMagazineSoon, magazineOf } from './magazinePart.ts';
import type { ReloadRun } from '@tiletrigger/shared';
import { ReloadMotion, reloadShape, type ReloadPose } from './reloadView.ts';
import { handMarksAhead } from './handProbe.ts';
import { torsoSkinAhead } from './torsoSurface.ts';
import { CharacterAnimator, useClimbPose, useShieldArm3p, type OneShot } from './characterAnimator.ts';
import { CLIMB_PARTS } from './ladderPose.ts';
import { onLadder, type ClimbPlace } from './ladderClips.ts';
import { seatDrawnYaw } from './riderPlacement.ts';
import { ANIM_LOD_FAR, ANIM_LOD_NEAR, CROWD_KEEP, SHOT_OVERLAY_REACH, animStep, animStepByShare, byNumber, crowdStep, hiddenStep, onAimLine, outStep, poseTurns, FIRST_GRIP_TURNS, rankIn, seatsShare, splitAnimOn, ANIM_SHARE_FULL, type AimEye, type SeatEye } from './animLod.ts';
import { BODY_POOL_PER_LOOK, bodyPoolStats, bodyPoolTotal, bodyToDrop } from './bodyPool.ts';
import { POSE_CHECK_EVERY_MS, PoseWatch, poseCheckOn, recordPoseReport, type PoseSample } from './poseCheck.ts';
import { perfOn } from './perfSwitches.ts';
import { isTouchDevice } from '../touchDevice.ts';
import { installViewsProbe, measuredViews, viewFov, viewRects, viewZoom } from './viewsProbe.ts';
import { DEFAULT_MASK, cameraMask, eyeDistance, hideMask, markerMask, nearestEye, nearestFlat2, ownMask, projectInView, seatCountFor, seatShadowCuts, withinSeatCut, type Eyes } from './viewSeats.ts';
import { type ViewBudget, squareWithin, viewBudget } from './viewBudget.ts';
import { GLASS_CHUNK } from './glassVisuals.ts';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import { sliced } from './sliced.ts';
import { FrameSpread } from './frameSpread.ts';
import { ThinBatch, type BatchPiece } from './thinBatch.ts';
import { installAnimationPatches, trackAnimatedTargets } from './animPatches.ts';
import { OneWall } from './oneWall.ts';
import { sameFields } from './sameFields.ts';
import { layFallen, layThing } from './fallenBodies.ts';
import { BodyCull, freezeStaticMaterials, measureBody, neverChangesMaterial, selectLiveCandidates, type BodyExtents } from './meshSelection.ts';
import { armsAlone, fitFirstPersonArms } from './firstPersonArms.ts';
import { edgeAlongY, firstPersonHold, isLongMelee, meleePlacement, swingSeconds } from './meleeView.ts';
import { FirstPersonBodyRig, cutAhead } from './firstPersonBody.ts';
import { setMatchSaturation } from '../skyGradeView.ts';
import { edgeOfPage, edgeOfView, loadFirstPersonMode, loadGraphicsQuality, loadRenderScale, renderRatio, type FirstPersonMode, type GraphicsQuality } from './graphicsSettings.ts';
import { takeOverViewmodel } from './viewmodelSwap.ts';
import { GUN_LENS, gunLens, hasGunLens } from './gunLens.ts';
import { MIRROR_X, PAIR_AWAY_DROP, PairFlashGate, casingSide, easeUp, pairPlace, pairReloadDip, stepPairUp } from './pairView.ts';
import { SHIELD_BASH_SECONDS, SHIELD_WINDOW_MASK, addShieldInside, shieldBash, shieldHold, shieldPlace, shieldTuck } from './shieldView.ts';
import { drawShieldWear, scaleShieldModel, shieldDebrisColour, wearStageOf } from './shieldWear.ts';
import { scaleWeaponModel } from './weaponScale.ts';
import { SHIELD_ARM_3P } from './shieldArm3p.ts';
import { aimPlacement, blendPlacement, sightPicture, type GunPlacement } from './sightPose.ts';
import { CLIP_NAME, attachOptic, standsOnGun, warmOpticBody, warmOpticGlass, type OpticModelLoader } from './opticHousing.ts';
import { ChunkArc, ChunkRays, FAR_CHUNK_PIXELS, chunkPixels, type ChunkView } from './farChunks.ts';
import { eyepieceOf, opticFor, opticsVersion, type CarriedOptic } from './optics.ts';
import { attachPieces, pickedPieces, piecesFor } from './gunPieces.ts';
import { ghostOf, seeThrough, solidOf } from './seeThrough.ts';
import { attachAttachments, attachmentModsFor, pickedAttachmentModels, setBraced, attachmentSig, attachmentsFor, holdWith, muzzleReach } from './attachments.ts';
import { levelMipBias } from '../levelMerge.ts';
import { lightLimit } from '../lightSquares.ts';
import { CreatureLibrary, fitPlayerSkin, type AvatarSpec } from '../content/creatures.ts';
import { BodyHitbox, hitboxForSpec } from './hitboxOverlay.ts';
import { CreatureAnimator } from './creatureAnimator.ts';
import { waitsForBody, type RemotePose } from './interpolation.ts';
import { COUNT, SYS, perfProbe } from './perfProbe.ts';
import { Effect } from '@babylonjs/core/Materials/effect';
import { scrubCompiledEffects } from '../effectScrub.ts';
import { keepSplatsOff, noMarks } from './splatPlace.ts';
import { clearNeverStill, markNeverStill } from './shadowCache.ts';

// A match draws the shield raised and a blade's guard beside a shield in third person (kept out of the menu's load).
useShieldArm3p(SHIELD_ARM_3P);
useClimbPose(CLIMB_PARTS);

/** A small splash's least size (View.splash), and its brightness at most with Reduce flashing on. */
const SPLASH_MIN_SCALE = 0.22;
/** Small splashes, shared projectile looks (`?perfoff=streamfx`: every splash a blast, a mesh and material each, as before). */
const STREAM_FX = perfOn('streamfx');
const SPLASH_CALM_GAIN = 0.5;
/** A seat's camera's view and projection (View.project), reused. */
const PROJECT_SCRATCH = new Matrix();
/** A round's move since its last sample (View.updateProjectiles), reused. */
const MOVED = new Vector3();

/** Light fixtures that are indoors whatever is over them (the day cycle's outdoor lamps are the others, in the open). */
const INDOOR_FIXTURES: ReadonlySet<string> = new Set(['ceiling', 'chandelier', 'candle']);

/** Remote players' pack muzzle flashes: within this range of the camera (m), on at most this many guns. */
const REMOTE_FLASH_RANGE = 45;
/** Electric FX's zap: a bolt 6 m tall (its tubes, stretched to a jump's length) with a burst where it lands. */
const ZAP_LENGTH = 6;
const ZAP_TUBES = ['Zap', 'ZapExtra'] as const;
/** The bolt and the burst at its foot; the ground ring and streaks are left out (an arc lands on a body, not the floor). */
const ZAP_PARTS = ['Zap', 'ZapExtra', 'ZapSphere', 'ZapGlow'] as const;
const MAX_REMOTE_RIGS = 8;
/** Your own pack flash: this much bigger than the weapon's scale, starting this far (m) past the muzzle so the gun doesn't hide it. */
const OWN_FLASH_SCALE = 1.6;
const OWN_FLASH_AHEAD = 0.05;
/**
 * Projectile looks drawn with a throwable's own model (content/throwables.json `view`: the frag, sticky, gas,
 * incendiary, vortex, cluster and smoke grenades), by look: the throwable whose model it is (its model as the match's
 * weapon set shows it: throwableModel). The mine keeps its own drawing (it blinks once armed).
 */
/** The owner's projectile models (weapon replacements batch 4; content/guns.json): the 40 mm round, the swarm's micro rocket, the PG-7V. */
const ROUND_40MM_MODEL = 'guns/round_40mm.glb';
const MICRO_ROCKET_MODEL = 'guns/micro_rocket.glb';
const PG7_ROCKET_MODEL = 'guns/pg7_rocket.glb';
/** The Gravity Inverter's amber (its model's own lights, its burst and the floaters' column: view.floatLift). */
const FLOAT_AMBER = '#ffa62b';
/** An armed Gravity Inverter's lifted clods (all that shows it is armed: owner, 2026-12-27): how many, and their colour. */
const INVERTER_CHUNKS = 22;
const INVERTER_CHUNK = '#5b4733';
const CHUNK_M = new Matrix();
const CHUNK_Q = new Quaternion();
const CHUNK_S = new Vector3();
const CHUNK_P = new Vector3();
/**
 * An armed Gravity Inverter's clods (`armed`: seconds since it armed, `t` the clock): each rises off the ground inside
 * its reach over its first second, eased, then hangs bobbing and turning slowly as it drifts round the mine. Seeded by
 * the round's id, so every view draws the same clods. Smooth motion only: nothing blinks.
 */
function inverterChunks(mesh: Mesh, id: number, armed: number, t: number): void {
  mesh.setEnabled(armed > 0);
  if (armed <= 0) return;
  const reach = THROWABLE_DEFS.inverter.projectile.mine!.triggerRadius;
  const buf = (mesh.metadata as { matrices: Float32Array }).matrices;
  let seed = (id * 2654435761) >>> 0;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < INVERTER_CHUNKS; i++) {
    const a0 = (i / INVERTER_CHUNKS) * Math.PI * 2 + rnd() * 0.5;
    const r = reach * (0.3 + rnd() * 0.6);
    const top = 0.25 + rnd() * 0.75;
    // Mostly grit, a few small stones: sizes skewed small (1-8 cm).
    const size = 0.012 + rnd() ** 2.5 * 0.07;
    const delay = rnd() * 0.5;
    const phase = rnd() * Math.PI * 2;
    const spin = (rnd() - 0.5) * 1.6;
    const up = Math.max(0, Math.min(1, (armed - delay) / 1.1));
    const ease = 1 - (1 - up) ** 3;
    const a = a0 + t * 0.25 * (i % 2 ? 1 : -1) * (0.6 + rnd() * 0.4);
    const y = -0.05 + top * ease + Math.sin(t * 1.6 + phase) * 0.05 * ease;
    CHUNK_P.set(Math.cos(a) * r, y, Math.sin(a) * r);
    CHUNK_S.set(size * (0.8 + rnd() * 0.6), size * (0.5 + rnd() * 0.4), size * (0.8 + rnd() * 0.6));
    Quaternion.RotationYawPitchRollToRef(phase + t * spin, phase * 0.7 + t * spin * 0.6, phase * 0.3, CHUNK_Q);
    Matrix.ComposeToRef(CHUNK_S, CHUNK_Q, CHUNK_P, CHUNK_M);
    CHUNK_M.copyToArray(buf, 16 * i);
  }
  mesh.thinInstanceBufferUpdated('matrix');
}
/** Its burst's stones, off the ground all over its reach: how many, how high the highest goes (m), and the burst's time (ms). */
const BURST_CHUNKS = 36;
const BURST_UP = 1.1;
const BURST_MS = 650;
/** A burst's stones, `f` (0..1) through it: each up and down once, from its own place in the square of `across` m, small by the end. */
function burstChunks(mesh: Mesh, seed: number, across: number, f: number): void {
  const buf = (mesh.metadata as { matrices: Float32Array }).matrices;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < BURST_CHUNKS; i++) {
    const [x, z] = [((i % 6) + rnd()) / 6 - 0.5, (Math.floor(i / 6) + rnd()) / 6 - 0.5];
    const top = BURST_UP * (0.4 + rnd() * 0.6);
    const size = (0.02 + rnd() ** 2 * 0.07) * Math.min(1, (1 - f) * 4);
    const turn = rnd() * Math.PI * 2 + f * 5;
    CHUNK_P.set(x * across, 4 * top * f * (1 - f), z * across);
    CHUNK_S.set(size, size * 0.7, size);
    Quaternion.RotationYawPitchRollToRef(turn, turn * 0.6, 0, CHUNK_Q);
    Matrix.ComposeToRef(CHUNK_S, CHUNK_Q, CHUNK_P, CHUNK_M);
    CHUNK_M.copyToArray(buf, 16 * i);
  }
  mesh.thinInstanceBufferUpdated('matrix');
}
/** How far a lifted body rolls either way (rad, about 8 degrees), and once round in how long (ms). */
const FLOAT_ROLL = 0.14;
const FLOAT_ROLL_MS = 1900;
/**
 * How a lifted body lies in the air, `t` ms into a lift of `ttl`: [forward, sideways] (rad), a slow roll eased in and out.
 * The model alone: the camera, the aim and the shapes shots are tested against stay upright.
 */
export function floatRoll(t: number, ttl: number, slot: number): readonly [number, number] {
  if (t <= 0 || t >= ttl) return [0, 0];
  const k = FLOAT_ROLL * Math.min(1, t / 500, (ttl - t) / 400);
  const a = (t / FLOAT_ROLL_MS) * Math.PI * 2 + slot * 2.4;
  return [Math.sin(a) * k, Math.cos(a) * k];
}
/** How strong a floater's column is drawn (a faint wrap, never bright). */
const FLOAT_COLUMN_ALPHA = 0.06;
const THROWN_KINDS: ReadonlyMap<string, ThrowableKind> = new Map(Object.values(THROWABLE_DEFS).flatMap((t) => (t.view && !t.view.handOnly && t.kind !== 'mine' ? [[t.projectile.visual, t.kind]] : [])));
/** How a throwable lies in your hands while you line up a throw: held like a pistol's grip, the support hand round it. */
const THROW_HOLD: WeaponHold = { style: 'pistol', grip: [0, -0.012, -0.012], support: [-0.03, -0.022, 0], rake: 0 };
/** A Rewind Mine: a disc between the two hands, by its sides, so nothing covers its dial or pokes through the glass; smaller, and leaning to you. */
const DISC_HOLD: WeaponHold = { style: 'pistol', grip: [0.11, -0.03, -0.03], support: [-0.11, -0.03, 0], rake: 0 };
const DISC_HAND_SCALE = 0.62;
const DISC_HAND_LEAN = -0.45;
const throwHoldOf = (kind: ThrowableKind): WeaponHold => (kind === 'rewind' ? DISC_HOLD : THROW_HOLD);
/** Where that hold sits in your view (right, up, forward of the eye): low and a little right, as a pistol is held. */
const THROW_HOLD_AT = [0.14, -0.16, 0.34] as const;

/** How far ahead of a thrown spear's sim point its tip is drawn (m): the head goes a little way into what it hits. */
const SPEAR_TIP_AHEAD = 0.52;
const SLOT_COLORS = ['#e6544a', '#4aa3e6', '#f2c14e', '#5cc77a', '#b276e0', '#f28f3b', '#46c9c0', '#e872b0'];
/** A shield raised and lowered on the second trigger (docs/GUNPLAY_SPEC.md "Shields that block"): how fast, per second. */
const SHIELD_RAISE_RATE = 7;
const SHIELD_LOWER_RATE = 5;

export const slotColor = (slot: number): string => SLOT_COLORS[slot % SLOT_COLORS.length]!;

/** The depth-only disc on an optic's glass (GameView.setOptic), by name: every seat's draws first in the gun's group. */
const OPTIC_MASK = 'opticMask';

/** Default vertical FOV (~77°); an options screen will expose it. */
export const DEFAULT_FOV = 1.35;
/** Where a player's picture starts (m ahead of the camera). */
const NEAR = 0.1;
/**
 * How far aside of its place the eye is drawn from (m). Eyes stand on whole millimetres, starts on whole metres looking exactly
 * along an axis, and the ground's and the walls' corners lie on the same lines: exactly beside the picture, where a software
 * renderer draws a triangle wrongly (docs/LOOK.md, "The sky's shape"). A fraction of a millimetre, and none ever does.
 */
const EYE_ASIDE = { x: 0.0004, z: 0.0002 };

/** What a debris body or an effect moves: a mesh, or a thin instance of a shared batch placed like one (thinBatch.ts). */
type Placed = Pick<Mesh, 'position' | 'scaling' | 'rotationQuaternion' | 'dispose'>;

interface Fx {
  mesh: Mesh | LinesMesh | BatchPiece;
  born: number;
  ttl: number;
  /** Per-frame update with age fraction 0..1. */
  update?: (f: number) => void;
  /** Its material is shared: leave it when the effect ends. */
  shared?: boolean;
}

/** Reduce flashing: a fight's bright moments (armour breaking, a heavy hit, a streak's burst) at this size and brightness. */
const CALM_MOMENT = { scale: 0.8, gain: 0.55 } as const;
/** A spirit's wisp off a hit plays at this share of the pack's strength (blood by character; owner, 2026-11-18: softer). */
const SPIRIT_GAIN = 0.45;

/** Spawn protection's shimmer: the pack's ball at this strength, and the soft blue the body glows (both faint). */
const SHIELD_SHIMMER = 0.32;
const SHIELD_GLOW = new Color3(0.35, 0.7, 1);
/** How much of SHIELD_GLOW the body takes at most (a faint tint, the body still reads). */
const SHIELD_GLOW_PEAK = 0.08;

/** A gun's muzzle and flash on a character (the first gun's are the avatar's own fields). */
interface GunFx {
  muzzle?: { node: TransformNode; local: Vector3 };
  /** At a mounted gun whose barrel is drawn: that barrel's end, in place of the hand gun's (updateMounts). */
  mounted?: { node: TransformNode; local: Vector3 } | null;
  flashUntil?: number;
  /** Whether the star has been drawn since its last shot (starFlashOn: a long frame still draws it once). */
  flashShown?: boolean;
  /** Frames the star has waited for a muzzle since its shot (starFlashOn). */
  flashWait?: number;
  flash?: Mesh;
  flashRig?: MuzzleFlashRig;
}

/** Where a mounted gun's flash light sits, from its barrel's end (m, along the barrel). */
const MOUNT_LIGHT_BACK = new Vector3(0, 0, -0.15);

/** The muzzle a character's shots leave: the mounted gun's they are at, else the gun's in their hand. */
const SWARM_LAUNCHER = 'core.swarm';
const AHEAD = new Vector3(0, 0, 1);
const SWARM_WAY = new Vector3();

const firingMuzzle = (g: GunFx | undefined) => g?.mounted ?? g?.muzzle;

/** The second gun of a pair as a character holds it (Avatar.pair). */
interface AvatarPair extends GunFx {
  /** The weapon code it is a second gun of (its model loads for it). */
  code: number;
  /** How far up it is (0..1), eased over PAIR_UP_3P; and the time of the last step. */
  up: number;
  at: number;
  /** The snapshot still says it is out (going down while false, then gone). */
  on: boolean;
  /** With Reduce flashing on, the pair shares one flash (pairView.ts PairFlashGate). */
  gate: PairFlashGate;
}

/** Seconds another player's second gun takes to come up in their hand (third person; the match's raise is theirs). */
const PAIR_UP_3P = 0.3;

interface Avatar {
  /** Its player's slot (the roster's optic choices are per slot). */
  slot: number;
  /** The optic its gun was built with (optics.ts opticFor: null, none) and the choices' version then (opticsVersion). */
  optic?: string | null;
  opticSeen?: number;
  /** Its gun's attachments (game/attachments.ts), for a bipod's legs. */
  attach?: TransformNode | null;
  /** What it bleeds (its look's `blood`; null: the map's), kept by its body after death. */
  blood?: BloodKind | null;
  /** Spawn protection's glow on the body now (0..1, eased), and the tenth it was last set at. */
  shieldGlow?: number;
  /** Health last frame, and until when (ms) its heal aura shows after a rise (statusFx.ts HEAL_FX_SECONDS). */
  lastHp?: number;
  healUntil?: number;
  shieldStep?: number;
  root: TransformNode;
  /** Capsule shown until the character model loads. */
  placeholder: Mesh;
  mat: StandardMaterial;
  weaponSlot: number;
  weaponNode?: TransformNode;
  /** Which ask for the gun in hand, and for the shield on the arm, is the latest (a file may come long after). */
  weaponAsk?: object;
  shieldAsk?: object;
  /** At a mounted gun whose barrel is drawn: that barrel's end (GunFx.mounted; updateMounts). */
  mounted?: { node: TransformNode; local: Vector3 } | null;
  /** Never holds a weapon (zombies claw). */
  unarmed?: boolean;
  /** Soldiers and players get a character, creature NPCs their own animator. */
  anim?: CharacterAnimator | CreatureAnimator;
  /**
   * Going (retireAvatar, disposeAvatar): set the moment it starts, before its root is disposed frames later. A character
   * still being built for it is disposed when it comes in, never attached: one that came in after the cleanup's
   * animator step was attached to the going avatar and kept its skeleton, clips and scene observer for good (GPT
   * audit AS5). Only this says retired: a body merely hidden, disabled or pooled is still in play.
   */
  retired?: boolean;
  specKey: string;
  /** What `specKey` was written from (compared first: the key is a new text each time). */
  spec: AvatarSpec;
  /**
   * Team-colour marker over a teammate's head (Team Deathmatch): its own disc, or in crowds a plain node where the
   * disc goes, drawn through its colour's thin instances (GameView.drawTags).
   */
  tag?: { node: TransformNode; color: string; ins: InsigniaId | null };
  /** A rank-up's soft halo behind the badge (setRankHalo), while it shows. */
  rankHalo?: Mesh;
  last?: { x: number; y: number; z: number; t: number };
  /** How fast it goes up or down as drawn (m/s), and the ladder it is on (climbOf). */
  vy?: number;
  climb?: ClimbPlace;
  vel: { x: number; z: number };
  /** Status-effect shell (burning, poisoned, frozen…), made on first need. */
  aura?: Mesh;
  jet?: Mesh;
  /** How see-through it is drawn now (Classes: a cloaked Shade; the Phantom power-up); 1 = solid. */
  shown?: number;
  /** Whether a power-up's glow or the spawn shimmer is on the character's meshes now (setGlow on them). */
  charGlow?: boolean;
  /** Phantom's fade, 0 (solid) to 1 (its shimmer). */
  phantom?: number;
  /** Parachute or glider over them, and which. */
  canopy?: { node: TransformNode; kind: number; harness?: CanopyHarness };
  /** The zipline trolley over a rider's head (made on first ride). */
  trolley?: TransformNode;
  /** The body after death (until the next spawn): a ragdoll (full or cheap) or laid down (ragdoll.ts, ragdollBudget.ts). */
  ragdoll?: DeadBody;
  /** A body that died without a ragdoll (a creature) falls to the ground under gravity. */
  fall?: { y: number; vy: number; ground: number };
  wasAlive?: boolean;
  /** When this view first saw it dead (ms, and the scene's frame; its body may start a few frames later: deathsToStart). */
  diedAt?: number;
  diedFrame?: number;
  /** The held weapon and its muzzle in the weapon's own space (for tracers and flashes). */
  muzzle?: { node: TransformNode; local: Vector3 };
  /** Muzzle flash shown until this time. */
  flashUntil?: number;
  /** Whether the star has been drawn since its last shot (starFlashOn). */
  flashShown?: boolean;
  /** Frames the star has waited for a muzzle since its shot (starFlashOn). */
  flashWait?: number;
  flash?: Mesh;
  /** The pack's muzzle flash for their gun (muzzleFlash.ts); `flash` is the plain star used before it loads and for the railgun. */
  flashRig?: MuzzleFlashRig;
  /**
   * Dual wielding (step 4): the pair's second gun in their left hand (PlayerSnapshot.dw; your own from prediction in
   * third person), with its own muzzle and flash; setAvatarPair.
   */
  pair?: AvatarPair;
  /** The shield on their left arm (the shield arm: the shield in hand, or worn beside a blade): its weapon code (setAvatarShield). */
  shieldCode?: number;
  /** How worn that shield is drawn (0 whole, 1 cracked, 2 splintered: shieldWear.ts), and its node once loaded. */
  shieldStage?: number;
  shieldNode?: TransformNode;
  /** How far that shield is raised in front (0..1, eased toward the snapshot's `sb`). */
  shieldRaise?: number;
  /** Climbing out of a hatch or burrow: rises from below the floor from this time. */
  emergeAt?: number;
  /** Team leader's crown (rules.leaders), made on first need. */
  crown?: Mesh;
  /** Crowds: far avatars animate every few frames; the frames counted and the time saved up since. */
  animFrame?: number;
  animDt?: number;
  /** The power-up glow last applied (it is only set again when it changes). */
  glowKey?: string;
  /** Roulette's outline and glow last applied (GameView.auraOf), only set again when it changes. */
  auraKey?: string;
  /** Its character held hidden until its first pose (a crowd come into view is posed over a few frames). */
  awaitingPose?: boolean;
  /** Crowds: left out of drawing while outside the view (see updateAvatars). */
  culled?: boolean;
  /** Your own body while you look through your own eyes: kept loaded, not drawn. */
  hiddenSelf?: boolean;
  /** The last motion asked of it while hidden, this frame's only: played if this very frame draws it again (avatarAction). */
  heldAction?: OneShot;
  /** Its bind pose's size, for the box a camera leaves it out by (meshSelection.ts BodyCull), measured once loaded. */
  cullExt?: BodyExtents;
  /** A wall of the level hid it from every view the picture before (BodyCull.behind): posed less often. */
  behind?: boolean;
  /** Your own hidden body drawn into the shadow map only, animated (shadowSelf.ts; showShadowSelf). */
  shadowSelf?: boolean;
  /** Its hit shapes drawn over it (the Show hitboxes dev setting). */
  hitbox?: BodyHitbox;
  /** The pose check (poseCheck.ts): its body was taken from the body pool; when it was last seen spawn; alive then. */
  fromPool?: boolean;
  spawnedAt?: number;
  alive?: boolean;
  /** The pose check: when its body was put in it (built bodies: when the model came in). */
  bodyAt?: number;
  /** When it first stood (the perf recorder's body readiness: how long its capsule has stood; bodyReadiness.ts). */
  standAt?: number;
  /** After a lost WebGL context came back: its body's maps are still being rebuilt, so its capsule stands in (contextRestored). */
  rebuilding?: boolean;
  /** More than one seat: the layer bit its meshes are on while it is a seat's own character (GameView.maskAvatar). */
  seatMask?: number;
  /** More than one seat: the seat whose own character it is this frame (-1: nobody's here, or dead). */
  ownSeat?: number;
}

/** How long an NPC takes to climb out of a hatch or burrow (ms), and from how deep. */
const EMERGE_MS = 650;
const EMERGE_DEPTH = 1.7;

/** A body left where it fell: stays all match, or sinks away after a while (player setting). */
interface Corpse {
  a: Avatar;
  slot: number;
  born: number;
}

export const BODIES_PREF_KEY = 'cs.bodies';
export type BodiesSetting = 'stay' | 'fade';
export function bodiesPreference(): BodiesSetting {
  try {
    return localStorage.getItem(BODIES_PREF_KEY) === 'fade' ? 'fade' : 'stay';
  } catch {
    return 'stay';
  }
}
/** Bodies kept at once (the oldest goes when another falls). */
const MAX_CORPSES = 32;
/** ...and in a mode where the bodies stay whatever the setting (Zombies: the field fills with them; `View.keepBodies`). */
const MAX_CORPSES_KEPT = 96;
/** Time (ms) a frame may spend starting dead bodies before further fresh deaths wait for the next frame (at least one starts). */
const DEATH_START_MS = 4;
/**
 * A push (a hit, a blast) is used by a death this view saw within this long of it (ms), however many frames later its
 * body starts (a blast's starts are spread over frames: on a slow frame rate the last used to start after the push
 * had gone, and dropped where it stood instead of flying).
 */
const PUSH_KEEP_MS = 1200;
/**
 * Or within this many frames of it: the push comes with the snapshot and the death is drawn a moment later (the view
 * draws a little behind the snapshots), which on a page drawing a frame a second is past PUSH_KEEP_MS.
 */
const PUSH_KEEP_FRAMES = 3;
/** Over-head rank badges (insigniaMesh.ts) are drawn at their size out to this distance (m), then grow with it. */
const INSIGNIA_FULL_SIZE_M = 14;
const INSIGNIA_MAX_GROW = 2.5;
/** An enemy's marker colour (a downward triangle; allies get a diamond). */
const isEnemyTag = (color: string): boolean => color.toLowerCase() === '#ff3b3b';
/** The fog's colour and thickness inside a smoke cloud: a mid grey (not white) through which you see about 2-3 m. */
const SMOKE_FOG = new Color3(0.42, 0.44, 0.46);
const SMOKE_FOG_DENSITY = 0.42;
/** A blast's smoke from inside (blastHaze.ts): a darker, warmer grey than a smoke grenade's (it never brightens a dark scene much). */
const BLAST_FOG = new Color3(0.2, 0.19, 0.18);
/** The way an avatar faces (its yaw; characters face +Z at yaw 0), for its ragdoll to tell front from back. */

const facingOf = (a: Avatar): Vec3 => ({ x: Math.sin(a.root.rotation.y), y: 0, z: Math.cos(a.root.rotation.y) });

/**
 * Characters kept for reuse per look (spec) when their avatar goes (a body that sank away, one past MAX_CORPSES, a player
 * who left): the next avatar of that look (a respawn) takes one at once instead of building a new one (10-25 ms each,
 * just after a frame: a busy match's respawns were most of its hitches' unexplained time). Two a look
 * (BODY_POOL_PER_LOOK) and, in all, bodyPoolTotal (bodyPool.ts): 16, or one for every two players up to 32 in a big
 * match. Past the total the longest-kept body goes: Roulette deals every life another look, so two a look came to
 * some 160 hidden bodies by mid-match, each with its paused clips still on the scene's list of running animations
 * (about 30,000 entries, which every clip start and stop searches: St. Jasper's, 2026-11-10).
 */
/**
 * Time (ms) a frame may spend putting away going characters (View.retireAvatar: back to the body pool, or disposed),
 * after the first step: a crowded match past MAX_CORPSES lost a body with every death, a new round all of them at once.
 */
const RETIRE_MS = 1.5;
/** After a lost context came back: how long the report waits for every character's maps before noting how many are still out. */
const CONTEXT_REBUILD_REPORT_MS = 60000;

/** A slice of the match's loading work spread over frames (sliced.ts): this much at most before a frame is drawn (ms). */
const START_SLICE_MS = 8;
/**
 * A body laid down on a slope (View.lieAlong): where its head and its feet lie from its root (m along the way it faces, a
 * 1.8 m body on its back), the steepest ground it lies along (its normal's y: 40°), and how far (rad) the slope between
 * head and feet may be from the ground's own where it fell (more is a step or an edge).
 */
const LIE_HEAD = -1.2;
const LIE_FEET = 0.35;
const LIE_STEEPEST = Math.cos((40 * Math.PI) / 180);
const LIE_AGREE = 0.2;
/**
 * The sides a body laid down out of view may lie to (View.turnFree; rad from the way it was thrown), in their order, how
 * far from its root nothing may stand there (m, its hands' reach) and how far over the ground that is looked for (m).
 */
const LIE_SIDES = [0, Math.PI / 2, -Math.PI / 2, Math.PI] as const;
const LIE_CLEAR = 1.7;
const LIE_RAY_UP = 0.2;
/** Ragdoll parts parked in the effects world's pool when the map is built (a standard body's, this many times). */
const RAGDOLL_PREWARM_BODIES = 12;
/**
 * Crowds: with more than this many remote characters, characters out of view sleep (no clips, aim or grip), held guns
 * and team markers are GPU instances, low detail comes sooner and far ones cast no shadow. The animation LOD
 * (animLod.ts: rate and detail by distance) applies in every match.
 */
const ANIM_LOD_CROWD = 24;
/** Crowds: characters further than this (m) cast no shadow (a crowd's far shadows are a draw each for a few pixels). */
const CROWD_SHADOW_REACH = 30;
/**
 * Only this many characters cast shadows, the nearest in view (a crowd's shadow pass was a draw or three per
 * character), and anyone nearer than SHADOW_ALWAYS (m) whatever their rank, so nothing changes close by.
 */
export const SHADOW_CHARACTERS = 12;
const SHADOW_ALWAYS = 10;

/** How often (ms between evaluations, 0 every frame) a character in view at `dist` m animates at 60 fps (animLod.ts). */
export function animStepMs(dist: number): number {
  return animStep(dist).ms;
}
/** Characters' maps by distance are looked at every this many frames (characterTextures.ts). */
const CHAR_TEX_EVERY = 4;
/** Crowds: a character is drawn while a sphere this big (m) round its middle touches the view (it covers the gun and most of a shadow). */
const CULL_RADIUS = 2.5;

/** Whether a sphere touches the view frustum (planes from Frustum.GetPlanes). */
function inView(planes: readonly Plane[], x: number, y: number, z: number, r: number): boolean {
  for (const p of planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.d < -r) return false;
  return true;
}
/** Whether a sphere touches any of several views' frustums (split screen: in view is in any seat's view). */
function inAnyView(views: readonly (readonly Plane[])[], x: number, y: number, z: number, r: number): boolean {
  for (const planes of views) if (inView(planes, x, y, z, r)) return true;
  return false;
}
/** "Fade" setting: seconds a body lies there, then seconds it takes to sink away. */
const CORPSE_STAY = 30;
const CORPSE_SINK = 3;

/** Characters face +Z (our yaw 0) after glTF import; fit them to the player height. */
const MODEL_YAW = 0;

function fitCharacter(ch: CharacterInstance): void {
  ch.root.rotation.y = MODEL_YAW;
  const { min, max } = ch.root.getHierarchyBoundingVectors(true);
  const h = max.y - min.y;
  // Keep any size multiplier already on the model (NPC heavies are bigger).
  if (h > 0.5) ch.root.scaling.scaleInPlace((PLAYER.height * ch.root.scaling.y) / h);
}

interface PickupVisual {
  root: TransformNode;
  baseY: number;
  phase: number;
  /** The item drawn (a random pickup's roll, from the snapshot), and the one placed in the map. */
  item: string;
  placed: string;
  /** Its floor glow (lootGlow.ts): the lasting effect it asks for (none for some kinds) and its level now. */
  glowKey: string | null;
  glow: number;
  /** How far the nearest wall is (pickupVisuals.ts pickupRoom): a bigger gun keeps clear of it. */
  room: number;
  /** The dark outline under the glow's ring (lootGlow.ts LOOT_OUTLINE), made the first time the glow shows, and its key. */
  outline?: Mesh;
  outlineKey?: string;
}

/** Where a first-person gun's muzzle, sights and ends are, in its own model (setViewmodel). */
interface ViewmodelSize {
  muzzleX: number;
  muzzleZ: number;
  muzzleY: number;
  sightTop: number;
  stockZ: number;
  tipZ: number;
  rearZ: number;
  edgeY: boolean;
  /** Measured on a stand-in (ModelLibrary.whenRight): measured anew on the right model. */
  standIn: boolean;
}

/** A first-person gun kept for switching back to. */
interface KeptViewmodel extends ViewmodelSize {
  node: TransformNode;
  optic: CarriedOptic | null;
  att?: string;
}

/**
 * One local player's own view (a seat: docs/SPLIT_SCREEN.md): its camera, the gun, arms and shield in its hands, its
 * recoil, shake and haze. GameView keeps one per seat and its "your own" fields read and write the current one's
 * (GameView.useSeat), so the code that draws one player's view draws any seat's.
 */
class SeatView {
  viewmodel: TransformNode | undefined;
  /** Turned (claws.ts): this seat's player has claws where others have their knife. */
  clawed = false;
  readonly claws = new OwnClaws();
  viewWeapon: string | undefined;
  /** Your own character's arms in first person, gripping the viewmodel. */
  fpArms: { look: string; anim: CharacterAnimator | null; root: TransformNode } | undefined;
  /**
   * Dual wielding (pairView.ts; docs/GUNPLAY_SPEC.md "Akimbo / Dual Wield"): the second gun, in the left hand. It
   * and its arm hang under `pairRoot`, the camera's space seen in a mirror, so the gun is the first one mirrored and
   * the arm is the same character's right arm made a left one, holding it by the ordinary grip code. All made on
   * the first pair, never before.
   */
  pairRoot: TransformNode | undefined;
  viewRoot2: TransformNode | undefined;
  /** Second copies of the first-person guns you have paired, by weapon id (null while one loads), and the model each was made from. */
  readonly viewmodels2 = new Map<string, { node: TransformNode | null; path: string }>();
  viewmodel2: TransformNode | undefined;
  /** The weapon the second gun shown is a copy of. */
  pairWeapon: string | undefined;
  /** The second gun's rise: 0 away, 1 up beside the first (pairView.ts stepPairUp). */
  pairUp = 0;
  /** The first gun is held in one hand now (the other has the second gun). */
  pairSolo = false;
  fpArms2: { look: string; anim: CharacterAnimator | null; root: TransformNode } | undefined;
  /**
   * The shield arm (docs/ARSENAL.md, "The shield arm"): a shield worn on your left arm, by itself (the shield in hand:
   * the right hand is free) or beside a one-handed blade. Drawn as the pair's second gun is, under its own mirror of
   * the camera's space with your look's arms made a left arm, at the shield's `viewOffset` there (out to the left, its
   * rim in view, the middle of the screen clear). Made on the first shield, never before.
   */
  shieldRoot: TransformNode | undefined;
  shieldView: TransformNode | undefined;
  shieldModel: { id: string; node: TransformNode | null } | undefined;
  shieldUp = 0;
  /** How far your shield is raised in front (0..1, eased toward the second trigger: shared sim/offhand.ts). */
  shieldRaise = 0;
  /** Your shield's health left (whole percent, your snapshot's `sw`; undefined: whole) and the wear stage drawn on it (-1: not yet). */
  shieldLeft: number | undefined;
  shieldStage = -1;
  /** When your shield's bash started (performance.now(); null: none under way). */
  bashAt: number | null = null;
  /** A shield is worn now: full-body first person keeps the arms meanwhile (updateAvatars). */
  shieldWorn = false;
  fpArms3: { look: string; anim: CharacterAnimator | null; root: TransformNode } | undefined;
  flashRig2: MuzzleFlashRig | undefined;
  flash2: Mesh | undefined;
  kickAmount2 = 0;
  readonly ownStar2 = new OwnStar();
  /** Reduce flashing: a pair's two guns share one flash (pairView.ts). */
  readonly flashGate = new PairFlashGate();
  /** Your own look (setLocalLook): its arms are built when first person needs them. */
  localLook: string | undefined;
  /** First person: your whole character from its eyes, or arms only (Options → Display). */
  fpMode: FirstPersonMode = loadFirstPersonMode();
  /** Full-body first person: your own avatar seen from its eyes, while it is (firstPersonBody.ts). */
  fpBody: { a: Avatar; rig: FirstPersonBodyRig; vel: { x: number; z: number }; last?: { x: number; z: number; t: number } } | undefined;
  /** The camera is your own eyes this frame (not a vehicle's view, the kill cam or a spectator's): set by the session. */
  firstPersonEye = false;
  /** The gun is hidden this frame (scoped, third person, dead): the full body is too. */
  viewHidden = true;
  /** The held gun's own lens this frame (gunLens.ts): how much larger it is drawn about the view axis. */
  gunLensNow = 1;
  /** The second gun of a pair under its own lens (gunLens.ts), inside the mirror. */
  pairLens: TransformNode | undefined;
  /** The depth-only disc on an optic's glass (the gun's rendering group draws it first). */
  opticMask: Mesh | null = null;
  /** How far the eye is onto the optic (0..1; opticView.ts). */
  opticBlend = 0;
  /** The camera before any shake (the full body stands under the steady eye). */
  readonly steadyEye = { pos: new Vector3(), yaw: 0, pitch: 0 };
  viewLoad = 0;
  /** First-person guns built so far, by weapon ID, with their measurements (see setViewmodel). */
  readonly viewmodels = new Map<string, KeptViewmodel>();
  /** The optic the shown first-person gun carries (your loadout's pick: optics.ts opticFor). */
  viewOptic: CarriedOptic | null = null;
  /** The optic choices' version the kept first-person guns were checked at (refreshOptics). */
  viewOpticsSeen = -1;
  /** First-person holds of long melee weapons (meleeView.ts firstPersonHold), one object per weapon and length, so a re-grip is a no-op. */
  readonly fpHolds = new Map<string, WeaponHold>();
  /** Your own long melee swing in first person: when it started (ms; meleeView.ts), null: none. */
  swingAt: number | null = null;
  /** Front of the loaded viewmodel along its forward axis, for the muzzle flash. */
  muzzleZ = 0.2;
  /** Barrel height of the loaded viewmodel (the same estimate as remote guns: the bounds include the grip). */
  muzzleY = 0.02;
  muzzleX = 0;
  kickAmount = 0;
  /** The last kick was a melee weapon's barrel going off (a gun's recoil, heavier), not a swing. */
  kickShot = false;
  /** The Swarm Launcher's shove and lights (swarmHeld.ts). */
  readonly swarmHeld = new SwarmHeld();
  bobPhase = 0;
  /** This player's one gun through its reload as drawn (reloadView.ts), and the gun it is drawn on. */
  readonly reloadMotion = new ReloadMotion();
  reloadOn: TransformNode | undefined;
  /** Weapon bob strength (0..1), eased so starting or stopping doesn't pop the gun. */
  bobAmount = 0;
  readonly ownStar = new OwnStar();
  localCanopy: { node: TransformNode; kind: number } | undefined;
  /** Your own slot (from updateAvatars): your first-person parachute wears its colours, as others see it. */
  canopySlot = 0;
  localTrolley: TransformNode | undefined;
  /** How far into a liquid's haze the view is (0 dry, 1 under), eased with flashing reduced. */
  underHaze = 0;
  underAt = 0;
  underLook: { color: Color3; density: number } | null = null;
  underLiquid: Liquid | null = null;
  dryFog: { mode: number; color: Color3; density: number } | null = null;
  /** Show the held weapon in first person (undefined hides it, e.g. while dead or scoped). */
  /** Viewmodel's top (where a sight sits) and rear, in its own space: placing it for aiming down the sights. */
  sightTop = 0.1;
  stockZ = -0.3;
  /** Where the shown viewmodel sits at full aim (sightPose.ts), worked out when first needed after it is shown. */
  aimAt: GunPlacement | null = null;
  /** How much larger the shown gun is drawn at full aim (sightPose.ts sightPicture: a glass, a long gun's iron sights), worked out with `aimAt`. */
  aimPicture = 1;
  /** The shown gun's sight-window clip (opticHousing.ts CLIP_NAME), found with `aimAt`. */
  aimClip: AbstractMesh | null = null;
  /** Which copy of each kept first-person gun is drawn (tests): the model path. */
  readonly viewmodelPaths = new Map<string, string>();
  /** Your own throwable in your hands while you line up a throw (setThrowHold). */
  throwHold: { kind: ThrowableKind; path: string; node: TransformNode | null } | null = null;
  /** Each throwable's model in your hands, made once and kept (hidden) like the guns you have held. */
  readonly throwModels = new Map<string, Promise<TransformNode | null>>();
  throwRoot: TransformNode | null = null;
  /** Your own quick melee in first person: since when (ms), and a punch or a kick. */
  strikeMotion: { kind: 'punch' | 'kick'; t0: number } | null = null;
  /** Your boot, seen for a kick (made on first need). */
  boot: Mesh | undefined;
  /** How much the view magnifies now (1 unzoomed), as given to setCharacterLodZoom. */
  lodZoom = 1;
  hitKickState: HitKick | null = null;
  // Camera shake: kicks add up (to 1) and settle over SHAKE_MS (cameraShake.ts).
  shakeAmount = 0;
  shakeAt = 0;
  /** The vehicle you are looking out of in the cockpit view (its inner faces are culled), or null. */
  cockpit: number | null = null;
  /** The ridden vehicle's in-house cockpit (content/cockpits.ts), drawn only in your cockpit view. */
  cockpitInteriorRef: CockpitInterior | null = null;
  /** How deep in smoke your eye is, eased (0 clear, 1 thick): the fog follows it, so it never jumps. */
  smokeFog = 0;
  /** The haze is a blast's (BLAST_FOG), not a smoke grenade's. */
  smokeBlast = 0;
  smokeFogAt = 0;
  smokeDryFog: { mode: number; color: Color3; density: number } | null = null;
  /** The sky as it was before smoke faded it (updateSmokeFog), and how bright it was then. */
  smokeSky: { mat: StandardMaterial; level: number; glow: Color3 } | null = null;
  /** This seat's haze over the scene's own fog while it is drawn (under water, in smoke), with more than one seat (GameView.putFog). */
  fog: { mode: number; color: Color3; density: number } | null = null;
  /** How far this seat's view fades the sky into its smoke (0: not), with more than one seat. */
  skyFade: { grey: number; color: Color3 } | null = null;
  /** The vehicle whose cockpit this seat looks out of this frame (GameView.updateMounts). */
  cockpitNow: { m: ClientMount; node: TransformNode } | null = null;
  /**
   * The turret this seat's player guns, as their own view alone draws it, with more than one seat (GameView.updateMounts,
   * beforeSeatDrawn): its gun's turn (`rel`) and place (`x`, `z`) about where they stand, and whether it is left out
   * (`hide`: they are ducked behind it). Every other view has it on its tripod, aimed as the match has it (`world`).
   */
  ownTurret: { node: TransformNode; gun: TransformNode | null; rel: number; x: number; z: number; hide: boolean; world: number; shown: boolean } | null = null;
  /** Gone (GameView.setSeats took it away): work that loads for it is thrown away when it comes in. */
  gone = false;
  /** The guide for its held throw (throwArc.ts), once it has aimed one. */
  throwArc: ThrowArc | undefined;

  constructor(
    readonly index: number,
    readonly camera: FreeCamera,
    readonly opticRoot: TransformNode,
    readonly viewRoot: TransformNode,
    readonly flash: Mesh,
    readonly flashRig: MuzzleFlashRig,
  ) {}
}

/** The EMP's code: whoever holds one has its ring before its muzzle (empFx.ts). */
const EMP_CODE = weaponCode(getWeapon('core.emp'));

/** Every view's eye and line of sight (animLod.ts onAimLine), written over in every picture (GameView.lookAlong). */
const aimEyes: AimEye[] = [];

/** First-person match scene: map, viewmodel, remote avatars, pickups, projectiles and effects. */
export class GameView {
  readonly scene: Scene;
  /** The seats (local players' views), at least one; `seat` is the one the "your own" members act on now (useSeat). */
  private seats: SeatView[] = [];
  private seat!: SeatView;
  // The current seat's own state under the names it has always had here (SeatView).
  get camera(): SeatView['camera'] {
    return this.seat.camera;
  }
  private get viewRoot(): SeatView['viewRoot'] {
    return this.seat.viewRoot;
  }
  private get opticRoot(): SeatView['opticRoot'] {
    return this.seat.opticRoot;
  }
  private get viewmodel(): SeatView['viewmodel'] {
    return this.seat.viewmodel;
  }
  private set viewmodel(v: SeatView['viewmodel']) {
    this.seat.viewmodel = v;
  }
  private get viewWeapon(): SeatView['viewWeapon'] {
    return this.seat.viewWeapon;
  }
  private set viewWeapon(v: SeatView['viewWeapon']) {
    this.seat.viewWeapon = v;
  }
  private get fpArms(): SeatView['fpArms'] {
    return this.seat.fpArms;
  }
  private set fpArms(v: SeatView['fpArms']) {
    this.seat.fpArms = v;
  }
  private get pairRoot(): SeatView['pairRoot'] {
    return this.seat.pairRoot;
  }
  private set pairRoot(v: SeatView['pairRoot']) {
    this.seat.pairRoot = v;
  }
  private get viewRoot2(): SeatView['viewRoot2'] {
    return this.seat.viewRoot2;
  }
  private set viewRoot2(v: SeatView['viewRoot2']) {
    this.seat.viewRoot2 = v;
  }
  private get viewmodels2(): SeatView['viewmodels2'] {
    return this.seat.viewmodels2;
  }
  private get viewmodel2(): SeatView['viewmodel2'] {
    return this.seat.viewmodel2;
  }
  private set viewmodel2(v: SeatView['viewmodel2']) {
    this.seat.viewmodel2 = v;
  }
  private get pairWeapon(): SeatView['pairWeapon'] {
    return this.seat.pairWeapon;
  }
  private set pairWeapon(v: SeatView['pairWeapon']) {
    this.seat.pairWeapon = v;
  }
  private get pairUp(): SeatView['pairUp'] {
    return this.seat.pairUp;
  }
  private set pairUp(v: SeatView['pairUp']) {
    this.seat.pairUp = v;
  }
  private get pairSolo(): SeatView['pairSolo'] {
    return this.seat.pairSolo;
  }
  private set pairSolo(v: SeatView['pairSolo']) {
    this.seat.pairSolo = v;
  }
  private get fpArms2(): SeatView['fpArms2'] {
    return this.seat.fpArms2;
  }
  private set fpArms2(v: SeatView['fpArms2']) {
    this.seat.fpArms2 = v;
  }
  private get shieldRoot(): SeatView['shieldRoot'] {
    return this.seat.shieldRoot;
  }
  private set shieldRoot(v: SeatView['shieldRoot']) {
    this.seat.shieldRoot = v;
  }
  private get shieldView(): SeatView['shieldView'] {
    return this.seat.shieldView;
  }
  private set shieldView(v: SeatView['shieldView']) {
    this.seat.shieldView = v;
  }
  private get shieldModel(): SeatView['shieldModel'] {
    return this.seat.shieldModel;
  }
  private set shieldModel(v: SeatView['shieldModel']) {
    this.seat.shieldModel = v;
  }
  private get shieldUp(): SeatView['shieldUp'] {
    return this.seat.shieldUp;
  }
  private set shieldUp(v: SeatView['shieldUp']) {
    this.seat.shieldUp = v;
  }
  private get shieldRaise(): SeatView['shieldRaise'] {
    return this.seat.shieldRaise;
  }
  private set shieldRaise(v: SeatView['shieldRaise']) {
    this.seat.shieldRaise = v;
  }
  private get shieldLeft(): SeatView['shieldLeft'] {
    return this.seat.shieldLeft;
  }
  private set shieldLeft(v: SeatView['shieldLeft']) {
    this.seat.shieldLeft = v;
  }
  private get shieldStage(): SeatView['shieldStage'] {
    return this.seat.shieldStage;
  }
  private set shieldStage(v: SeatView['shieldStage']) {
    this.seat.shieldStage = v;
  }
  private get bashAt(): SeatView['bashAt'] {
    return this.seat.bashAt;
  }
  private set bashAt(v: SeatView['bashAt']) {
    this.seat.bashAt = v;
  }
  private get shieldWorn(): SeatView['shieldWorn'] {
    return this.seat.shieldWorn;
  }
  private set shieldWorn(v: SeatView['shieldWorn']) {
    this.seat.shieldWorn = v;
  }
  private get fpArms3(): SeatView['fpArms3'] {
    return this.seat.fpArms3;
  }
  private set fpArms3(v: SeatView['fpArms3']) {
    this.seat.fpArms3 = v;
  }
  private get flashRig2(): SeatView['flashRig2'] {
    return this.seat.flashRig2;
  }
  private set flashRig2(v: SeatView['flashRig2']) {
    this.seat.flashRig2 = v;
  }
  private get flash2(): SeatView['flash2'] {
    return this.seat.flash2;
  }
  private set flash2(v: SeatView['flash2']) {
    this.seat.flash2 = v;
  }
  private get kickAmount2(): SeatView['kickAmount2'] {
    return this.seat.kickAmount2;
  }
  private set kickAmount2(v: SeatView['kickAmount2']) {
    this.seat.kickAmount2 = v;
  }
  private get ownStar2(): OwnStar {
    return this.seat.ownStar2;
  }
  private get flashGate(): SeatView['flashGate'] {
    return this.seat.flashGate;
  }
  private get localLook(): SeatView['localLook'] {
    return this.seat.localLook;
  }
  private set localLook(v: SeatView['localLook']) {
    this.seat.localLook = v;
  }
  private get fpMode(): SeatView['fpMode'] {
    return this.seat.fpMode;
  }
  private set fpMode(v: SeatView['fpMode']) {
    this.seat.fpMode = v;
  }
  private get fpBody(): SeatView['fpBody'] {
    return this.seat.fpBody;
  }
  private set fpBody(v: SeatView['fpBody']) {
    this.seat.fpBody = v;
  }
  get firstPersonEye(): SeatView['firstPersonEye'] {
    return this.seat.firstPersonEye;
  }
  set firstPersonEye(v: SeatView['firstPersonEye']) {
    this.seat.firstPersonEye = v;
  }
  private get viewHidden(): SeatView['viewHidden'] {
    return this.seat.viewHidden;
  }
  private set viewHidden(v: SeatView['viewHidden']) {
    this.seat.viewHidden = v;
  }
  private get gunLensNow(): SeatView['gunLensNow'] {
    return this.seat.gunLensNow;
  }
  private set gunLensNow(v: SeatView['gunLensNow']) {
    this.seat.gunLensNow = v;
  }
  private get pairLens(): SeatView['pairLens'] {
    return this.seat.pairLens;
  }
  private set pairLens(v: SeatView['pairLens']) {
    this.seat.pairLens = v;
  }
  private get opticMask(): SeatView['opticMask'] {
    return this.seat.opticMask;
  }
  private set opticMask(v: SeatView['opticMask']) {
    this.seat.opticMask = v;
  }
  private get opticBlend(): SeatView['opticBlend'] {
    return this.seat.opticBlend;
  }
  private set opticBlend(v: SeatView['opticBlend']) {
    this.seat.opticBlend = v;
  }
  private get steadyEye(): SeatView['steadyEye'] {
    return this.seat.steadyEye;
  }
  private get viewLoad(): SeatView['viewLoad'] {
    return this.seat.viewLoad;
  }
  private set viewLoad(v: SeatView['viewLoad']) {
    this.seat.viewLoad = v;
  }
  private get viewmodels(): SeatView['viewmodels'] {
    return this.seat.viewmodels;
  }
  private get viewOptic(): SeatView['viewOptic'] {
    return this.seat.viewOptic;
  }
  private set viewOptic(v: SeatView['viewOptic']) {
    this.seat.viewOptic = v;
  }
  private get viewOpticsSeen(): SeatView['viewOpticsSeen'] {
    return this.seat.viewOpticsSeen;
  }
  private set viewOpticsSeen(v: SeatView['viewOpticsSeen']) {
    this.seat.viewOpticsSeen = v;
  }
  private get fpHolds(): SeatView['fpHolds'] {
    return this.seat.fpHolds;
  }
  private get swingAt(): SeatView['swingAt'] {
    return this.seat.swingAt;
  }
  private set swingAt(v: SeatView['swingAt']) {
    this.seat.swingAt = v;
  }
  private get muzzleZ(): SeatView['muzzleZ'] {
    return this.seat.muzzleZ;
  }
  private set muzzleZ(v: SeatView['muzzleZ']) {
    this.seat.muzzleZ = v;
  }
  private get muzzleY(): SeatView['muzzleY'] {
    return this.seat.muzzleY;
  }
  private set muzzleY(v: SeatView['muzzleY']) {
    this.seat.muzzleY = v;
  }
  private get muzzleX(): SeatView['muzzleX'] {
    return this.seat.muzzleX;
  }
  private set muzzleX(v: SeatView['muzzleX']) {
    this.seat.muzzleX = v;
  }
  private get kickAmount(): SeatView['kickAmount'] {
    return this.seat.kickAmount;
  }
  private set kickAmount(v: SeatView['kickAmount']) {
    this.seat.kickAmount = v;
  }
  private get kickShot(): SeatView['kickShot'] {
    return this.seat.kickShot;
  }
  private set kickShot(v: SeatView['kickShot']) {
    this.seat.kickShot = v;
  }
  private get bobPhase(): SeatView['bobPhase'] {
    return this.seat.bobPhase;
  }
  private set bobPhase(v: SeatView['bobPhase']) {
    this.seat.bobPhase = v;
  }
  private get bobAmount(): SeatView['bobAmount'] {
    return this.seat.bobAmount;
  }
  private set bobAmount(v: SeatView['bobAmount']) {
    this.seat.bobAmount = v;
  }
  private get flash(): SeatView['flash'] {
    return this.seat.flash;
  }
  private get ownStar(): OwnStar {
    return this.seat.ownStar;
  }
  private get flashRig(): SeatView['flashRig'] {
    return this.seat.flashRig;
  }
  private get localCanopy(): SeatView['localCanopy'] {
    return this.seat.localCanopy;
  }
  private set localCanopy(v: SeatView['localCanopy']) {
    this.seat.localCanopy = v;
  }
  private get canopySlot(): SeatView['canopySlot'] {
    return this.seat.canopySlot;
  }
  private set canopySlot(v: SeatView['canopySlot']) {
    this.seat.canopySlot = v;
  }
  private get localTrolley(): SeatView['localTrolley'] {
    return this.seat.localTrolley;
  }
  private set localTrolley(v: SeatView['localTrolley']) {
    this.seat.localTrolley = v;
  }
  private get underHaze(): SeatView['underHaze'] {
    return this.seat.underHaze;
  }
  private set underHaze(v: SeatView['underHaze']) {
    this.seat.underHaze = v;
  }
  private get underAt(): SeatView['underAt'] {
    return this.seat.underAt;
  }
  private set underAt(v: SeatView['underAt']) {
    this.seat.underAt = v;
  }
  private get underLook(): SeatView['underLook'] {
    return this.seat.underLook;
  }
  private set underLook(v: SeatView['underLook']) {
    this.seat.underLook = v;
  }
  private get underLiquid(): SeatView['underLiquid'] {
    return this.seat.underLiquid;
  }
  private set underLiquid(v: SeatView['underLiquid']) {
    this.seat.underLiquid = v;
  }
  private get dryFog(): SeatView['dryFog'] {
    return this.seat.dryFog;
  }
  private set dryFog(v: SeatView['dryFog']) {
    this.seat.dryFog = v;
  }
  private get sightTop(): SeatView['sightTop'] {
    return this.seat.sightTop;
  }
  private set sightTop(v: SeatView['sightTop']) {
    this.seat.sightTop = v;
  }
  private get stockZ(): SeatView['stockZ'] {
    return this.seat.stockZ;
  }
  private set stockZ(v: SeatView['stockZ']) {
    this.seat.stockZ = v;
  }
  private get aimAt(): SeatView['aimAt'] {
    return this.seat.aimAt;
  }
  private set aimAt(v: SeatView['aimAt']) {
    this.seat.aimAt = v;
  }
  private get aimPicture(): SeatView['aimPicture'] {
    return this.seat.aimPicture;
  }
  private set aimPicture(v: SeatView['aimPicture']) {
    this.seat.aimPicture = v;
  }
  private get aimClip(): SeatView['aimClip'] {
    return this.seat.aimClip;
  }
  private set aimClip(v: SeatView['aimClip']) {
    this.seat.aimClip = v;
  }
  get viewmodelPaths(): SeatView['viewmodelPaths'] {
    return this.seat.viewmodelPaths;
  }
  private get throwHold(): SeatView['throwHold'] {
    return this.seat.throwHold;
  }
  private set throwHold(v: SeatView['throwHold']) {
    this.seat.throwHold = v;
  }
  private get throwModels(): SeatView['throwModels'] {
    return this.seat.throwModels;
  }
  private get throwRoot(): SeatView['throwRoot'] {
    return this.seat.throwRoot;
  }
  private set throwRoot(v: SeatView['throwRoot']) {
    this.seat.throwRoot = v;
  }
  private get strikeMotion(): SeatView['strikeMotion'] {
    return this.seat.strikeMotion;
  }
  private set strikeMotion(v: SeatView['strikeMotion']) {
    this.seat.strikeMotion = v;
  }
  private get boot(): SeatView['boot'] {
    return this.seat.boot;
  }
  private set boot(v: SeatView['boot']) {
    this.seat.boot = v;
  }
  private get lodZoom(): SeatView['lodZoom'] {
    return this.seat.lodZoom;
  }
  private set lodZoom(v: SeatView['lodZoom']) {
    this.seat.lodZoom = v;
  }
  private get hitKickState(): SeatView['hitKickState'] {
    return this.seat.hitKickState;
  }
  private set hitKickState(v: SeatView['hitKickState']) {
    this.seat.hitKickState = v;
  }
  private get shakeAmount(): SeatView['shakeAmount'] {
    return this.seat.shakeAmount;
  }
  private set shakeAmount(v: SeatView['shakeAmount']) {
    this.seat.shakeAmount = v;
  }
  private get shakeAt(): SeatView['shakeAt'] {
    return this.seat.shakeAt;
  }
  private set shakeAt(v: SeatView['shakeAt']) {
    this.seat.shakeAt = v;
  }
  private get cockpit(): SeatView['cockpit'] {
    return this.seat.cockpit;
  }
  private set cockpit(v: SeatView['cockpit']) {
    this.seat.cockpit = v;
  }
  private get cockpitInteriorRef(): SeatView['cockpitInteriorRef'] {
    return this.seat.cockpitInteriorRef;
  }
  private set cockpitInteriorRef(v: SeatView['cockpitInteriorRef']) {
    this.seat.cockpitInteriorRef = v;
  }
  private get smokeFog(): SeatView['smokeFog'] {
    return this.seat.smokeFog;
  }
  private set smokeFog(v: SeatView['smokeFog']) {
    this.seat.smokeFog = v;
  }
  private get smokeBlast(): SeatView['smokeBlast'] {
    return this.seat.smokeBlast;
  }
  private set smokeBlast(v: SeatView['smokeBlast']) {
    this.seat.smokeBlast = v;
  }
  private get smokeFogAt(): SeatView['smokeFogAt'] {
    return this.seat.smokeFogAt;
  }
  private set smokeFogAt(v: SeatView['smokeFogAt']) {
    this.seat.smokeFogAt = v;
  }
  private get smokeDryFog(): SeatView['smokeDryFog'] {
    return this.seat.smokeDryFog;
  }
  private set smokeDryFog(v: SeatView['smokeDryFog']) {
    this.seat.smokeDryFog = v;
  }
  private get smokeSky(): SeatView['smokeSky'] {
    return this.seat.smokeSky;
  }
  private set smokeSky(v: SeatView['smokeSky']) {
    this.seat.smokeSky = v;
  }
  /** Draw every body's hit shapes over it (Options → Display → Show hitboxes, a dev and test setting). */
  showHitboxes = false;
  readonly models: ModelLibrary;
  /** City facades and building/street tile models. */
  readonly city: CityVisuals;
  private readonly skyEffects: SkyEffects;
  /** The match's weather (map format v34; weatherVisuals.ts): set by the session once it knows the rules (setWeather). */
  readonly weather: WeatherVisuals;
  /** The sky the map was built under and the low ground its fog banks lie on (for setWeather). */
  private weatherSky: SkyDefinition | null = null;
  private weatherGround = 0;
  readonly scenario: ScenarioVisuals;
  readonly characters: CharacterLibrary;
  /** Characters' maps by distance (content/characterTextures.ts); null with `?perfoff=chartex`. */
  private readonly charTextures: CharacterTextures | null;
  readonly creatures: CreatureLibrary;
  /** Which downloads go first while a match loads: the characters' (content/loadOrder.ts). */
  readonly loadOrder = new LoadOrder();
  private leave: () => void = () => {};
  /**
   * Ends as the match is left (dispose). Every wait of the match's loading takes it beside its own cap: a race that
   * nothing has settled yet is held by its timer, and holds the view or the session that waits for it, so a match left
   * while it loaded stayed in memory for up to 28 s (LOADING-WAIT-HOLDS).
   */
  readonly left = new Promise<void>((r) => (this.leave = r));
  private readonly avatars = new Map<number, Avatar>();
  /** More remote players than ANIM_LOD_CROWD (the last updateAvatars): big-match savings apply. */
  private crowd = false;
  /** Players dying by their clip, not handed over as bodies (updateAvatars), for `placeFallen`. */
  private readonly fallingDead: Avatar[] = [];
  /** The bodies each camera may leave out this frame (meshSelection.ts BodyCull; `?perfoff=bodycull`: none). */
  private bodyCull: BodyCull | undefined;
  /** The level's walls, any of which may hide a body from a camera (oneWall.ts; `?perfoff=bodywalls`). */
  private walls: OneWall | null = null;
  /** The most remote players and NPCs seen at once this match (the body pool's size: bodyPool.ts). */
  private mostPoses = 0;
  /** updateAvatars calls so far: the animation LOD's frame count (animLod.ts). */
  private avatarFrame = 0;
  /** The living characters in view this frame, as squared distances, nearest first (updateAvatars). */
  private readonly nearInView: number[] = [];
  /** Split screen: the characters in view this frame, for each seat's own shadow casters (seatShadowCuts). */
  private readonly nearPoints: { x: number; z: number }[] = [];
  private readonly seatCuts: number[] = [];
  private readonly cutScratch: number[] = [];
  /** What each view draws with this many views (viewBudget.ts; docs/SPLIT_SCREEN.md section 8); set by laySeats. */
  budget: ViewBudget = viewBudget(1);
  private readonly pickups = new Map<string, PickupVisual>();
  /** The pickups whose thing the match deals (matchPreload.ts dealtPickups; set before buildMap): drawn once the host has said what they hold. */
  pickupsDealt: ReadonlySet<string> = new Set();
  /** The pickups' shapes and models as thin instances (pickupBatch.ts; `?perfoff=pickupbatch`: GPU instances, as before). */
  private pickupBatch: PickupBatch | null = null;
  /** When pickups were last updated (ms; their glows ease by the time since). */
  private pickupsAt = 0;
  /** Weapons the fallen dropped (snapshot `dw`), by drop ID: drawn lying where they fell. */
  private readonly drops = new Map<number, { root: TransformNode; item: string; /** Height drawn (ground under it, or falling to it). */ y: number; vy: number; /** When it landed (ms), for its floating glow's fade (lootGlow.ts airGlowLevel); undefined while it falls. */ landed?: number; /** The last look at the drops that had it (`dropsSeen`). */ seen: number }>();
  /** When updateDrops last ran (ms). */
  private dropsAt = 0;
  private dropsSeen = 0;
  /** `at`: where the host has it (sampled); `stream`: a stream's piece, drawn from its shooter's muzzle (streamBlend.ts). */
  private readonly spentShots = new SpentShots();
  private readonly projectiles = new Map<number, { node: TransformNode; look: number; born: number; spark?: number; at: Vector3; stream?: StreamStart; movedAt?: number; /** It last went straight down (fireFx.ts straightDown). */ falls?: boolean; /** A mine an EMP switched off: when its arming begins anew. */ armFrom?: number; /** A Rewind Mine's dial, and its hand's step last drawn. */ dial?: RewindDial; step?: number }>();
  /** Placed props by entity index (breakable ones disappear when broken). */
  private readonly props = new Map<number, TransformNode>();
  /** Breakable props a round can hole (propHoles.ts): their roots and collision boxes in the roots' frames. */
  private propHoleTargets: PropHoleTarget[] = [];
  private effects: Fx[] = [];
  /** Binbun's hit and explosion effects (godotVfx.ts), once their packs are in. */
  private readonly vfx: GodotVfx;
  /** Lightning with flashing reduced: a steady beam per source instead of crackling bolts (steadyArcs.ts). */
  readonly steadyArcs: SteadyArcs;
  /** Sniper glints: what you see of a sniper scope aimed your way (scopeGlint.ts). */
  readonly glints: ScopeGlints;
  /** Pack effects that last while something burns or glows (fires, flares), the nearest drawn first. */
  private readonly lasting: LastingFx;
  /** Pack auras round other characters with a status (statusFx.ts). */
  private readonly statusFx: StatusFx;
  /** Fire props' open flames (content/props.json `flame`), drawn with Flame FX near the camera. */
  private propFlames: PropFlames;
  /** Each placement's surface (stone, metal, wood …) for where rounds land (fxMap.ts), made with the map. */
  private surfaces: SurfaceMap | null = null;
  private sunLight?: DirectionalLight;
  private zoneVisuals!: ZoneVisuals;
  private readonly foliage: FoliageVisuals;
  /** The environment renderer (environment/environmentVisuals.ts; off with ?env=0): made with the first map that has species. */
  environment: EnvironmentVisuals | null = null;
  /** The effects warmed before the start (a lean range's: fxMap.ts rangeEffects); null: every one the map can play. */
  effectsWanted: ReturnType<typeof mappedEffects> | null = null;
  /** The weapon in your hands as drawn (its ID), or null. */
  get heldWeapon(): string | null {
    return this.viewWeapon ?? null;
  }
  /** Pictures of the shield arm (the sight sheet's way of trying a place): a place and turn over the shield's own. */
  shieldTune?: { offset?: [number, number, number]; turn?: { yaw?: number; pitch?: number; roll?: number } };
  /** Your own flashes drawn and left out so far, by gun (tests). */
  readonly ownFlashes = { right: 0, left: 0, skipped: 0 };

  /**
   * Looking through the held gun's optic (opticView.ts): `squash` across the view axis for the gun (the camera's
   * field of view is the session's), `blend` how far the eye is onto it; null or blend 0: the plain sights.
   */
  setOptic(o: { squash: number; blend: number } | null): void {
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : undefined;
    // The model's own tube, or a 2x optic built on the gun's top (optics.ts eyepieceOf).
    const optic = def ? eyepieceOf(def, this.viewOptic) : undefined;
    const on = !!o && o.blend > 0 && !!optic;
    this.opticBlend = on ? o!.blend : 0;
    // Off the optic the gun's own sight picture sets the scale (updateViewmodel).
    // (The gun's own lens is all but gone by the time an eyepiece takes the eye: what is left carries on smoothly.)
    if (on) this.opticRoot.scaling.set(o!.squash * this.gunLensNow, o!.squash * this.gunLensNow, 1);
    if (on && optic && !this.opticMask) {
      const mask = CreateDisc(OPTIC_MASK, { radius: 1, tessellation: 48, sideOrientation: MeshClass.DOUBLESIDE }, this.scene);
      const mat = new StandardMaterial('opticMaskMat', this.scene);
      mat.disableColorWrite = true;
      mat.disableLighting = true;
      mask.material = mat;
      mask.renderingGroupId = 1;
      mask.isPickable = false;
      mask.parent = this.viewRoot;
      this.opticMask = mask;
    }
    if (this.opticMask) {
      this.opticMask.setEnabled(on && !this.viewHidden);
      if (on && optic) {
        this.opticMask.position.set(optic.eye[0], optic.eye[1], optic.eye[2]);
        this.opticMask.scaling.setAll(optic.radius);
      }
    }
  }
  /** Smoke clouds from your own shots so far (tests). */
  readonly smokeClouds = { local: 0, remote: 0 };
  /** Remote players' flash rigs alive (at most MAX_REMOTE_RIGS). */
  private remoteRigs = 0;
  /** The ambient light (its colour tints the effects). Shots no longer brighten it: that lit every wall on the map, indoors and out. */
  private hemi?: HemisphericLight;
  /** Shadows, tone mapping and post effects (Options → Graphics). */
  readonly atmosphere: Atmosphere;
  private readonly brass: StandardMaterial;
  /** The map's structures in view of a spawn, as built (buildMap), for the start gate (spawnView.ts). */
  structures: Structure[] = [];
  /** The start gate's wait for the structures round your spawn (session.prepareMatch; tests and tools read it). */
  spawnGate: SpawnGate | null = null;
  /** The map's static props, batched (buildMap; null with `?perfoff=propbatch`). */
  propBatches: PropBatches | null = null;
  /** The level's draw merge in progress (buildMap), and its outcome: draws before and after (null: not merged). */
  private levelMerge: Promise<{ before: number; after: number; merged: string[] } | null> | null = null;
  /** Level meshes before and after the merge, and the per-style meshes merged (by name; tests). */
  levelDraws: { before: number; after: number; merged: string[] } | null = null;

  constructor(engine: AbstractEngine) {
    // Cheaper clip stops and node disposals with thousands of animations running (animPatches.ts).
    installAnimationPatches();
    // A material's dirty mark walks only the meshes it is drawn on, not the whole scene (content/freshMaterials.ts).
    installMaterialWalk();
    this.scene = new Scene(engine);
    this.watchPageWidth(engine);
    // While a match loads, each mesh is asked for the shader play draws it with (askedAsDrawn.ts; `?perfoff=askdrawn`).
    if (perfOn('askdrawn')) {
      const dress = () => {
        dressNewMaterials(this.scene);
        this.atmosphere?.sortNew();
      };
      askAsDrawn(this.scene, { dress, batched: this.pickupsToBe, stretched: this.gunsToAim });
    }
    // iPads, iPhones and small-memory browsers: the 1024 texture tier and a GPU memory budget (deviceBudget.ts).
    installDeviceBudget(engine);
    trackAnimatedTargets(this.scene);
    // The meshes switched on, once a frame, for Babylon's two walks over every mesh (meshSelection.ts).
    if (perfOn('meshsel')) {
      // (And each camera leaves out the bodies outside its own view: BodyCull.)
      if (perfOn('bodycull')) this.bodyCull = new BodyCull();
      selectLiveCandidates(this.scene, perfOn('parkedsel'), this.bodyCull, () => this.walls);
      // The level's and the props' materials frozen once settled (they never change in a match).
      freezeStaticMaterials(this.scene, neverChangesMaterial);
    }
    this.scene.clearColor = new Color4(0.52, 0.62, 0.72, 1);
    this.scene.skipPointerMovePicking = true;
    this.seat = this.makeSeat(0);
    this.seats = [this.seat];
    // `?views=N`: the measuring switch for split screen (viewsProbe.ts); nothing without it (and only with one seat).
    installViewsProbe(this.scene, this.camera, measuredViews(), () => this.seats.length === 1);
    this.models = new ModelLibrary(this.scene);
    this.city = new CityVisuals(this.models);
    this.scenario = new ScenarioVisuals(this.scene);
    this.scenario.models = this.models;
    this.zoneVisuals = new ZoneVisuals(this.scene);
    this.characters = new CharacterLibrary(this.scene, { atlas: true });
    // A body's fresh materials skip Babylon's scene-wide dirty walk (content/freshMaterials.ts; `?perfoff=freshmats`).
    setInstanceWrap(freshMaterials);
    // The frame governor starts each match at nothing cut (frameGovernor.ts; `?govern=`, `?perfoff=govern`).
    configureGovernor(typeof location === 'undefined' ? '' : location.search, !!testMode() || (typeof navigator !== 'undefined' && navigator.webdriver === true));
    // Characters' maps at 1024 but your own body's and the near ones' (characterTextures.ts; `?perfoff=chartex`: all at full size).
    this.charTextures = perfOn('chartex') ? new CharacterTextures(this.scene, () => {
      const cap = currentCap();
      return cap === null || cap > CHARACTER_TEXTURE_FAR;
    }) : null;
    // Characters' maps over 1024 lose their sharpest level before the transcoder, and in play a map that still comes in
    // goes to the card a map a frame (game/charWarmup.ts; `?perfoff=charwarm`).
    if (perfOn('charwarm')) {
      installCharacterUploads();
      this.scene.onBeforeRenderObservable.add(() => uploadSpread.frame());
      // Every other picture that reaches the card in play (a gun's maps whose file came after the start gate's cap)
      // goes a few milliseconds' worth a frame, behind characters' maps, two more a frame once a second late
      // (game/lateUploads.ts; `?perfoff=latemaps`). (After the spreader's own turn each frame.)
      if (perfOn('latemaps') && spreadImageUploads(this.scene.getEngine(), lateImages)) {
        this.scene.onBeforeRenderObservable.add(() => lateImages.frame());
        if (perfOn('picbeside')) decodeBeside(uploadSpread);
        // KTX2 maps that aren't a character's (none ship yet) wait in the same queue (content/ktx2Uploads.ts).
        spreadOtherKtx2(lateImages);
      }
    }
    // Figures (map entities: a character standing in a pose) come from the same library as everyone else.
    this.scenario.characters = this.characters;
    // Characters are built one a frame (game/buildTurns.ts).
    const turns = (this.turns = new BuildTurns(performance.now(), () => {
      if (perfProbe.on) perfProbe.n[COUNT.built]!++;
    }));
    this.characters.turn = (alive) => turns.turn(alive);
    this.scene.onBeforeRenderObservable.add(() => turns.frame());
    this.creatures = new CreatureLibrary(this.scene);
    // The characters' files download first, the other models behind them while a match loads (session.prepareMatch).
    this.characters.order = this.creatures.order = this.models.order = this.loadOrder;
    useLoadOrder(this.scene, this.loadOrder);
    this.foliage = new FoliageVisuals(this.scene, this.models);
    // Each camera's own draws and active meshes while the performance probe is on (perfCounts; the match recording):
    // the first camera's draws include the shadow maps drawn inside it. Two counter reads a camera, only when on.
    this.scene.onBeforeCameraRenderObservable.add(() => {
      if (perfProbe.on) this.camDrawsAt = this.drawCounter?.current ?? 0;
    });
    this.scene.onAfterCameraRenderObservable.add(() => {
      if (!perfProbe.on || this.camCounts.length >= 4) return;
      this.camCounts.push({ draws: (this.drawCounter?.current ?? 0) - this.camDrawsAt, meshes: this.scene.getActiveMeshes().length });
    });
    // The scene's animation clock starts with the first frame, whatever is still loading (GPT audit A01): Babylon's
    // animate() leaves every clip unplayed until its clock has started, and starts it only once no load is pending, so
    // the characters of a match that began while guns and props still streamed in stood in their bind pose (the T-pose)
    // for seconds, counted as posed and shown (the owner's 20 pose-check reports: fresh, first-life bodies).
    this.scene.onBeforeAnimationsObservable.add(() => {
      if (!(this.scene as unknown as { _animationTimeLast?: number })._animationTimeLast) this.scene.resetLastAnimationTimeFrame();
    });
    this.splats = new Splats(this.scene, () => this.physics);
    this.splats.layerMask = this.camera.layerMask;
    this.zoneVisuals.splats = this.splats;
    this.fires = new PatchFires(this.scene, this.splats);
    this.fires.lightHost = () => this.scenario.lightContainer;
    this.flashLights = new FlashLights(this.scene);
    this.flashLights.host = () => this.scenario.lightContainer;
    this.flashLights.room = () => maskRoom(this.scenario.lightMask, FIRE_LIGHTS_MAX);
    // Glowing surfaces' steady lamps (glowLights.ts): the mask's room beyond the fire's and the flash lamps' largest pool.
    this.glowLights = new GlowLights(this.scene);
    this.glowLights.host = () => this.scenario.lightContainer;
    this.glowLights.room = () => maskRoom(this.scenario.lightMask, FIRE_LIGHTS_MAX + FLASH_LIGHT.pool.high);
    this.zoneVisuals.fires = this.fires;
    this.blastMarks = new BlastMarks({
      raycast: (from, dir, max) => this.physics?.raycast(from, dir, max) ?? null,
      surface: (at) => {
        const s = this.surfaceUnder({ x: at.x, y: at.y + 0.2, z: at.z });
        if (!s) return null;
        const st = impactStyle(s);
        return { chip: st.chip, dust: st.dust, glass: st.surface === 'glass' };
      },
      scorch: (at, normal, size, from, when, within, on) => this.splats.land('scorch', at, normal, size, { from, wall: false, within, art: on && blastArt(marksOfFace({ ...on.face, point: at }, { x: 0, y: -1, z: 0 }, this.surfaces), normal, on.kind), optional: when === 'optional', later: when === 'later' && perfOn('scorchlater') }),
      burn: (key, splat, middle, radius, from, seconds) => this.fires.start(key, { splat, middle, radius, from, left: seconds, timed: true }),
      drift: (key, o) => this.fires.drift(key, o),
      debris: (at, color, size, count, speed) => this.debris(at, color, size, count, speed),
      puff: (at, color, size) => this.impacts.puff(at, color, size, 1.4, 0.5),
      grass: (x, z, reach, strength) => this.environment?.materials.blast(x, z, reach, strength),
      oilNear: (at, reach) => this.zoneVisuals.oilNear(at, reach),
      room: () => this.splats.room,
    });
    this.blood = new BloodVisuals(this.scene, () => this.physics, this.splats);
    this.chemBurst = new ChemBursts({
      raycast: (from, dir, max) => this.physics?.raycast(from, dir, max) ?? null,
      splat: (look, at, normal, size, from, optional) => this.splats.land(look, at, normal, size, { from, wall: false, optional }),
      fling: (at, color, look, n, speed, speck, rnd) => this.blood.fling(at, color, look, n, speed, speck, rnd),
      gas: (key, o) => this.fires.drift(key, { kind: 'ring', at: o.at, radius: o.radius, seconds: o.seconds, count: o.count, size: o.size, life: [o.seconds, o.seconds], alpha: o.alpha, color: o.color, speed: o.speed }),
    });
    this.impacts = new ImpactVisuals(this.scene, () => this.physics, loadGraphicsQuality() === 'low');
    this.rewinds = new RewindFx(this.scene);
    this.empFx = new EmpFx(this.scene);
    if (perfOn('swarmlook')) this.swarmFx = new SwarmFx(this.scene);
    // A lost WebGL context (a GPU reset, or out of video memory) and its return (contextRestored).
    // (The KTX2 maps alive at the loss are the ones its restore brings back: content/characterTextures.ts.)
    const lost = engine.onContextLostObservable.add(() => {
      ktx2ContextLost(engine);
      noteContextLost();
    });
    const back = engine.onContextRestoredObservable.add(() => {
      ktx2ContextRestored(engine);
      this.contextRestored();
    });
    this.scene.onDisposeObservable.addOnce(() => {
      engine.onContextLostObservable.remove(lost);
      engine.onContextRestoredObservable.remove(back);
    });
    this.scenario.onBlockReset = (body) => this.impacts.clearHolesOn(body);
    this.throwArc.warm();
    this.blood.enabled = bloodPreference();
    this.blood.onFx = (key, at) => this.bloodFx(key, at);

    const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), this.scene);
    hemi.intensity = 0.8;
    hemi.groundColor = new Color3(0.35, 0.33, 0.3);
    this.hemi = hemi;
    const sun = new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), this.scene);
    this.sunLight = sun;
    sun.intensity = 0.6;

    // Splats aren't laid on what you hold.
    this.splats.exclude = [this.viewRoot];
    // The optic's depth-only disc goes first in the gun's rendering group, so the tube behind the glass never draws.
    this.scene.setRenderingOrder(1, (a, b) => {
      // (And a shield window's depth-only copy: shieldView.ts addShieldInside.)
      const ma = a.getMesh().name === OPTIC_MASK || a.getMesh().name === CLIP_NAME || a.getMesh().name === SHIELD_WINDOW_MASK;
      const mb = b.getMesh().name === OPTIC_MASK || b.getMesh().name === CLIP_NAME || b.getMesh().name === SHIELD_WINDOW_MASK;
      return ma === mb ? RenderingGroup.PainterSortCompare(a, b) : ma ? -1 : 1;
    });
    this.atmosphere = new Atmosphere(this.scene, this.camera, sun, this.viewRoot);
    this.atmosphere.shadowDraw = (cam, before) => this.shadowPose(cam, before);
    this.skyEffects = new SkyEffects(this.scene, this.camera, this.atmosphere.quality);
    // Metal and glossy surfaces reflect the sky (skyEnvironment.ts; Medium and High): set before any material compiles.
    const envSize = perfOn('skyenv') ? environmentSize(this.atmosphere.quality, currentCap()) : 0;
    if (envSize > 0) {
      this.skyEnvironment = new SkyEnvironment(
        this.scene,
        envSize,
        () => this.backdropVisuals?.skyBoxes() ?? [],
        () => this.roofOver(this.camera.globalPosition),
        reduceFlashing,
      );
      weaponsReflectSky(this.scene);
    }
    // Rain and snow fade out under a roof: a ray up from the camera against the level's shapes.
    this.weather = new WeatherVisuals(this.scene, this.atmosphere.quality, (at) => !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40));
    void loadMuzzleFlashes();
    installFlashHold();
    this.vfx = new GodotVfx(this.scene);
    this.steadyArcs = new SteadyArcs(this.scene);
    this.glints = new ScopeGlints(this.scene);
    // Effects on a gun's muzzle are placed once every gun is, just before the frame is drawn (followMuzzles).
    this.scene.onBeforeRenderObservable.add(() => this.followMuzzles(performance.now()));
    // Low graphics plays fewer pack effects at once and thins the lasting ones (fires, charge balls).
    this.vfx.quality = this.atmosphere.quality;
    this.lasting = new LastingFx(this.vfx);
    this.statusFx = new StatusFx(this.lasting);
    // Low graphics keeps the fire props' own flames: its few lasting places go to the fires that matter.
    this.propFlames = new PropFlames(this.lasting, this.atmosphere.quality !== 'low');
    this.zoneVisuals.lasting = this.lasting;
    this.zoneVisuals.floor = (x, y, z) => {
      const hit = this.physics?.raycast({ x, y: y + 0.3, z }, { x: 0, y: -1, z: 0 }, 12);
      return hit ? y + 0.3 - hit.dist : null;
    };
    // Heat haze over fires, blasts and exhausts (heatHaze.ts; Medium and High).
    if (this.atmosphere.quality !== 'low' && perfOn('heathaze')) {
      this.heatHaze = new HeatHaze(this.scene, this.atmosphere.quality, (from, dir, max) => this.physics?.raycast(from, dir, max) ?? null, reduceFlashing);
      this.heatHaze.watchFires(this.fires);
      this.heatHaze.watchLasting(this.lasting);
    }
    this.scenario.lasting = this.lasting;
    void GodotVfx.preload(...mappedPacks());
    this.brass = new StandardMaterial('brassMat', this.scene);
    this.brass.diffuseColor = new Color3(0.78, 0.6, 0.22);
    this.brass.specularColor = new Color3(0.9, 0.8, 0.5);
    instrumentRender(this.scene);
    // Shader programs stay built once made (prewarm's samples go, the programs stay for the real thing).
    Effect.PersistentMode = true;
  }

  /**
   * A seat's camera and the nodes its gun hangs from (seat 0's keep the names they always had). Its star flash rides
   * on the gun in camera space and already faces you: billboarding it made it trail the muzzle by a frame whenever you
   * moved.
   */
  private makeSeat(i: number): SeatView {
    const tag = i ? String(i + 1) : '';
    const camera = createViewCamera(`camera${tag}`, this.scene);
    // Not too near: the depth buffer has to stretch to the distant scenery (4 km).
    camera.minZ = NEAR;
    // Far enough for the backdrop's distant scenery.
    camera.maxZ = 4000;
    camera.fov = DEFAULT_FOV;
    camera.inputs.clear();
    // The gun hangs under a node that squashes it across the view axis while looking through an optic (opticView.ts).
    const opticRoot = new TransformNode(`opticRoot${tag}`, this.scene);
    opticRoot.parent = camera;
    const viewRoot = keepSplatsOff(new TransformNode(`viewRoot${tag}`, this.scene));
    viewRoot.parent = opticRoot;
    const flash = createStarFlash(this.scene, `muzzleFlash${tag}`, 0.32);
    flash.renderingGroupId = 1;
    flash.billboardMode = MeshClass.BILLBOARDMODE_NONE;
    if (i) {
      // (Seat 0's star keeps the place it always had until its first flash puts it on the gun: updateViewmodel.)
      flash.parent = viewRoot;
      flash.setEnabled(false);
    }
    const flashRig = new MuzzleFlashRig(this.scene, `muzzleFlashRig${tag}`, { renderingGroupId: 1 });
    flashRig.root.parent = viewRoot;
    return new SeatView(i, camera, opticRoot, viewRoot, flash, flashRig);
  }

  /** How many local views are drawn (1 to 4). */
  get seatCount(): number {
    return this.seats.length;
  }

  /**
   * How many local views (1 to 4; docs/SPLIT_SCREEN.md, section 2). 1 is the game as it always was: one camera over
   * the whole canvas, nothing masked, nothing more worked out. More: a camera a seat, laid out top and bottom (two) or
   * in quarters (three and four), each drawing its own gun and arms and every other seat's character. `keep`: a player
   * left in the middle of the match (atmosphere.ts setCameras).
   */
  setSeats(n: number, keep = false): void {
    const want = seatCountFor(n);
    if (want === this.seats.length) {
      if (want === 1 && !keep) this.atmosphere.oneViewAgain();
      return;
    }
    // (A seat that goes stops setting its own; the frame sets them again.)
    this.bodyBack.clear();
    // (A flag's ring too: whoever still stands in one has it again next frame, in their view of the new number.)
    for (const slot of this.retaking) this.retakeRing(slot, null);
    // Each seat's haze is kept per view from here (or on the scene again): start from the scene's own fog.
    for (const seat of this.seats) this.withSeat(seat, () => this.dryFogNow());
    if (want < this.seats.length) {
      // The post effects leave a camera before it goes: disposed with them still on it, it took the passes every view
      // shares with it (High came back to one view with the picture's colour gone).
      const staying = this.seats.slice(0, want).map((seat) => seat.camera);
      this.atmosphere.setCameras(staying, keep);
      this.skyEffects.setCameras(staying);
    }
    while (this.seats.length > want) this.dropSeat(this.seats.pop()!);
    while (this.seats.length < want) {
      const seat = this.makeSeat(this.seats.length);
      this.seats.push(seat);
    }
    if (this.seat.gone) this.seat = this.seats[0]!;
    while (this.seatSlots.length < want) this.seatSlots.push(-1);
    this.seatSlots.length = want;
    this.laySeats(keep);
  }

  /**
   * From now until the next call the "your own" members act on seat `i`: its camera (setCamera, cameraPosition,
   * project), the gun, arms, pair and shield in its hands, its recoil, shake and hit kick, its cockpit, canopy and
   * trolley. The session calls it before each seat's part of a frame, and with 0 before the world's updates and at
   * the end of the frame.
   */
  useSeat(i: number): void {
    this.seat = this.seats[i] ?? this.seats[0]!;
  }

  /** The seat the "your own" members act on now. */
  get seatIndex(): number {
    return this.seat.index;
  }

  /** Each seat's player slot (-1: none), from setSeatSlots and updateAvatars (seat 0's). */
  private seatSlots: number[] = [-1];

  /**
   * Each seat's player slot, by seat (-1: none yet, or its character is drawn for everyone: third person, the chase
   * view). A seat's own character is not drawn in its own view and is drawn, as anyone's is, in the others'.
   * updateAvatars' `localSlot` is seat 0's and wins over what is given here for it.
   */
  setSeatSlots(slots: readonly number[]): void {
    for (let i = 0; i < this.seats.length; i++) this.seatSlots[i] = slots[i] ?? -1;
  }

  /** The seat whose own character `slot` is (-1: nobody's here). */
  /**
   * Whose optic and attachment picks the seat drawing now holds in first person: none for the page's own player (theirs,
   * opticPrefs.ts), a split-screen seat's slot (theirs from the roster: optics.ts picksFor).
   */
  private get pickSlot(): number | undefined {
    const i = this.seat.index;
    return i && (this.seatSlots[i] ?? -1) >= 0 ? this.seatSlots[i] : undefined;
  }

  /** Whose fighter each view plays or watches, by seat (-1: nobody's): the session's (session.ts fightersSeen). Such a view leaves that fighter's marker out: close behind them it would fill the middle. */
  fightersSeen: (() => readonly number[]) | null = null;

  private seatOfSlot(slot: number): number {
    return slot < 0 ? -1 : this.seatSlots.indexOf(slot);
  }

  /** `fn` with seat `seat` as the current one, then back to the one it was. */
  private withSeat<T>(seat: SeatView, fn: () => T): T {
    const was = this.seat;
    this.seat = seat;
    try {
      return fn();
    } finally {
      this.seat = was;
    }
  }

  /** `fn` for later (a model coming in), run then with the seat that is current now. */
  private forSeat<A extends unknown[], R>(fn: (...a: A) => R): (...a: A) => R {
    const seat = this.seat;
    return (...a: A) => this.withSeat(seat, () => fn(...a));
  }

  /** The seats' cameras' places, as the world's work reads them with more than one seat (kept from call to call). */
  private readonly eyePoints: Vector3[] = [];
  private eyesNow(): readonly Vector3[] {
    const eyes = this.eyePoints;
    eyes.length = this.seats.length;
    for (let i = 0; i < eyes.length; i++) eyes[i] = this.seats[i]!.camera.globalPosition;
    return eyes;
  }

  /** The places fires, lasting effects and lamps are measured from: the camera's, or with more seats every seat's. */
  private worldEyes(): Eyes {
    return this.seats.length === 1 ? this.camera.globalPosition : this.eyesNow();
  }

  /**
   * The eye the world's work measures from for something at `at`: the camera being drawn (one seat: as ever), with
   * more seats the nearest seat's, so a thing near any player is treated as near.
   */
  private worldEye(at?: { x: number; y: number; z: number }): Vector3 | undefined {
    if (this.seats.length === 1) return this.scene.activeCamera?.globalPosition;
    return this.nearEye(at);
  }

  /** The same from the game's own camera (not a photo camera): one seat's, or the nearest seat's to `at`. */
  private nearEye(at?: { x: number; y: number; z: number }): Vector3 {
    if (this.seats.length === 1 || !at) return this.seats[0]!.camera.globalPosition;
    const eyes = this.eyesNow();
    return eyes[nearestEye(eyes, at.x, at.y, at.z)]!;
  }

  /**
   * The perf recorder's body readiness (bodyReadiness.ts), read once a second while it records and not otherwise: the
   * characters standing as a capsule, those in any seat's view, the oldest one's age and the uploads waiting.
   */
  bodyReadiness(): BodyReadiness {
    const planes = this.worldPlanes();
    return readBodies(
      this.avatars.values(),
      performance.now(),
      (a) => {
        // (The capsule's centre as last drawn: the node's own cached position, nothing made.)
        const at = a.placeholder.getAbsolutePosition();
        return inAnyView(planes, at.x, at.y, at.z, PLAYER.height / 2);
      },
      uploadSpread.pending,
    );
  }

  /**
   * The perf recorder's shader programs built since it last looked (shaderNames.ts), named and marked in `seen`; read
   * once a second while it records. Who draws with one is looked for only for a new program.
   */
  newShaders(seen: Set<string>, t: number): ShaderBuilt[] {
    const fx = (this.scene.getEngine() as unknown as { _compiledEffects?: Record<string, unknown> })._compiledEffects;
    if (!fx) return [];
    const scene = this.scene;
    return nameNewShaders(Object.keys(fx), seen, t, (key) => {
      const e = fx[key];
      const users: string[] = [];
      for (const m of scene.meshes) {
        for (const sm of m.subMeshes ?? []) {
          const wrappers = (sm as unknown as { _drawWrappers?: ({ effect?: unknown } | undefined)[] })._drawWrappers ?? [];
          if (wrappers.some((w) => w?.effect === e)) {
            users.push(`${m.name}|${sm.getMaterial()?.name ?? '-'}`);
            break;
          }
        }
        if (users.length >= 2) return users;
      }
      for (const mt of scene.materials) {
        if ((mt as unknown as { _drawWrapper?: { effect?: unknown } })._drawWrapper?.effect === e) users.push(`material ${mt.name}`);
        if (users.length >= 2) break;
      }
      return users;
    });
  }

  /** The frustums of the cameras the world is drawn for (worldCameras), one each. */
  private worldPlanes(): Plane[][] {
    return this.worldCameras().map((cam) => Frustum.GetPlanes(cam.getTransformationMatrix()));
  }

  /** The cameras the world is drawn for: the one being drawn with one seat, every seat's with more. */
  private worldCameras(): readonly Camera[] {
    if (this.seats.length === 1) return this.scene.activeCamera ? [this.scene.activeCamera] : [];
    return this.seats.map((seat) => seat.camera);
  }

  private sideBySide = false;
  /** Two views side by side, or one above the other (twoLayout.ts): from the next frame. Other counts have one layout. */
  setSideBySide(on: boolean): void {
    this.sideBySide = on;
    const rects = viewRects(this.seats.length, on);
    this.seats.forEach((seat, i) => (seat.camera.viewport = rects[i]!));
  }

  /** Lay the seats' views out on the canvas and tell everything made for one camera about the others. */
  private laySeats(keep = false): void {
    const n = this.seats.length;
    const rects = viewRects(n, this.sideBySide);
    const cameras = this.seats.map((seat) => seat.camera);
    this.seats.forEach((seat, i) => {
      seat.camera.viewport = rects[i]!;
      seat.camera.layerMask = cameraMask(i, n);
    });
    if (n > 1) this.scene.activeCameras = cameras;
    // (One seat: no list, or the measuring switch's: viewsProbe.ts.)
    else this.scene.activeCameras = measuredViews() > 1 ? viewRects(measuredViews()).map(() => cameras[0]!) : [];
    this.scene.activeCamera = cameras[0]!;
    this.splats.exclude = this.seats.map((seat) => seat.viewRoot);
    // The view budget (viewBudget.ts): what each view gives up with this many (`?perfoff=viewbudget`: nothing).
    this.budget = viewBudget(n, perfOn('viewbudget'));
    this.atmosphere.setBudget(this.budget);
    this.atmosphere.setCameras(cameras, keep);
    this.skyEffects.setCameras(cameras);
    this.scenario.liquids.setCameras(cameras);
    this.vfx.share = this.budget.effects;
    this.vfx.eyes = n > 1 ? () => this.eyesNow() : null;
    // A split match starts the frame governor a little up (frameGovernor.ts startAt; one seat: unchanged).
    governor.startAt(n);
    // Props' levels and plants' range while split (propLod.ts): the view budget's share, 75 % with two views and half
    // with three or four (`?perfoff=viewbudget`: SPLIT_REACH, 75 %, whatever the views; `?perfoff=splitreach`: as one view).
    const reach = n <= 1 || !splitReachOn() ? 1 : perfOn('viewbudget') ? this.budget.propReach : SPLIT_REACH;
    setPropLodReach(reach);
    this.foliage.setReach(reach);
    // Heat haze is a pass over one view: off while the screen is split (docs/SPLIT_SCREEN.md, section 8).
    if (this.heatHaze) this.heatHaze.hold = n > 1;
    if (n > 1 && !this.seatHook) {
      // Each view under its own haze (under water, in smoke) and nothing else's: the scene's fog is put back after it.
      const before = this.scene.onBeforeCameraRenderObservable.add((cam) => this.beforeSeatDrawn(cam));
      // Its picture's darkened edge round the view, not the page (from the draw itself: what is drawn to a texture for
      // the view before it, a mirror say, is a whole picture of its own).
      const drawn = this.scene.onBeforeDrawPhaseObservable.add(() => {
        const cam = this.scene.activeCamera;
        const engine = this.scene.getEngine();
        if (cam && this.seats.some((s) => s.camera === cam)) edgeOfView(this.scene.imageProcessingConfiguration, cam.viewport, engine.getRenderWidth(), engine.getRenderHeight());
      });
      const after = this.scene.onAfterCameraRenderObservable.add((cam) => {
        edgeOfPage(this.scene.imageProcessingConfiguration);
        this.afterSeatDrawn(cam);
      });
      this.seatHook = () => {
        this.scene.onBeforeCameraRenderObservable.remove(before);
        this.scene.onBeforeDrawPhaseObservable.remove(drawn);
        this.scene.onAfterCameraRenderObservable.remove(after);
      };
    } else if (n === 1 && this.seatHook) {
      this.seatHook();
      this.seatHook = null;
      // One view again: everything back on the masks it had.
      for (const m of this.seat.camera.getChildMeshes(false)) if (m.layerMask !== 0) m.layerMask = DEFAULT_MASK;
      for (const root of this.ownRoots(this.seat)) for (const m of root.getChildMeshes(false)) if (m.layerMask !== 0) m.layerMask = DEFAULT_MASK;
      for (const a of this.avatars.values()) this.maskAvatar(a, -1);
      // (And all the glass.)
      for (const c of this.glassChunks) c.mesh.isVisible = true;
    }
  }

  /** The per-view hooks while there is more than one seat (laySeats): their removal. */
  private seatHook: (() => void) | null = null;
  /**
   * Split screen, this frame: a local player drawn for themselves in third person (at their prediction), by slot, with
   * the seat whose own view that is and the way back from their prediction to the match's delayed copy of them (where
   * the screen's other players' rounds are judged: lag compensation by view tick). The other seats' views draw them
   * there (`beforeSeatDrawn`), their own at their prediction (SP01, docs/SPLIT_SCREEN.md).
   */
  private bodyBack = new Map<number, { seat: number; dx: number; dy: number; dz: number }>();
  /** The shifts `beforeSeatDrawn` made for the view being drawn, undone by `afterSeatDrawn`. */
  private bodyShifted: { root: TransformNode; dx: number; dy: number; dz: number }[] = [];

  /**
   * Split screen: where the other views draw the local player `slot`, whose own view (seat `seat`) has them at their
   * prediction this frame: `judged` is the match's delayed copy, `drawn` where their character is posed. Null clears it
   * (first person, seated, dead, one view). Drawing only: nothing about where rounds are judged changes.
   */
  setBodyBack(slot: number, seat: number, judged: { x: number; y: number; z: number } | null, drawn?: { x: number; y: number; z: number }): void {
    if (!judged || !drawn || this.seats.length < 2) return void this.bodyBack.delete(slot);
    this.bodyBack.set(slot, { seat, dx: judged.x - drawn.x, dy: judged.y - drawn.y, dz: judged.z - drawn.z });
  }
  /**
   * Moves back, for seat `index`'s view, every other seat's player it should see at the match's delayed copy
   * (setBodyBack). `matrices`: their world matrices worked out again at once, for a shadow map (its draw uses them as
   * they are; a view's draw works them out itself).
   */
  private shiftBodies(index: number, matrices: boolean): void {
    for (const [slot, b] of this.bodyBack) {
      if (b.seat === index) continue;
      const a = this.avatars.get(slot);
      if (!a) continue;
      a.root.position.addInPlaceFromFloats(b.dx, b.dy, b.dz);
      this.bodyShifted.push({ root: a.root, dx: b.dx, dy: b.dy, dz: b.dz });
      if (matrices) placeNow(a.root);
    }
  }

  /** Undoes shiftBodies. */
  private unshiftBodies(matrices: boolean): void {
    for (const s of this.bodyShifted) {
      s.root.position.addInPlaceFromFloats(-s.dx, -s.dy, -s.dz);
      if (matrices) placeNow(s.root);
    }
    this.bodyShifted.length = 0;
  }

  /**
   * A shadow map about to be drawn (`before`) or drawn (Atmosphere.shadowDraw). High's seats each have cascades of
   * their own, following their camera (null: the first seat's); their maps pose a third-person player as that view
   * does, so their shadow stays under the body drawn there. A map shared by the views (Medium) keeps each player where
   * their own view has them.
   */
  private shadowPose(cam: Camera | null, before: boolean): void {
    if (!before) return this.unshiftBodies(true);
    if (this.seats.length < 2 || !this.bodyBack.size) return;
    const i = cam ? this.seats.findIndex((s) => s.camera === cam) : this.atmosphere.seatCascadeCount > 0 ? 0 : -1;
    if (i >= 0) this.shiftBodies(i, true);
  }

  /** The scene's own fog and sky while a seat's haze is over them for its draw (beforeSeatDrawn). */
  private fogHeld: { mode: number; color: Color3; density: number } | null = null;
  private skyHeld: { mat: StandardMaterial; level: number; glow: Color3 } | null = null;

  /**
   * The glass's chunks (glassVisuals.ts: a mesh a tint and 32 m square, `metadata.glassChunk` "tint|cx|cz"), with their
   * squares' corners; found again when the scene's meshes change in number (a map built, glass made).
   */
  private glassChunks: { mesh: AbstractMesh; x0: number; z0: number }[] = [];
  private glassSeen = -1;

  /**
   * Each view draws the glass within the budget's `glassReach` of its camera (viewBudget.ts; owner, 2026-12-15, "go with
   * glass only for the far-chunk distance"): a chunk whose square is wholly past it is left out of that view. Far
   * windows are see-through glass already: what goes is their tint and a glint. Infinity (one view): all drawn.
   */
  private glassForView(cam: Camera): void {
    if (this.glassSeen !== this.scene.meshes.length) {
      this.glassSeen = this.scene.meshes.length;
      this.glassChunks = [];
      for (const mesh of this.scene.meshes) {
        const key = (mesh.metadata as { glassChunk?: string } | null)?.glassChunk;
        if (!key) continue;
        const [, cx, cz] = key.split('|');
        this.glassChunks.push({ mesh, x0: Number(cx) * GLASS_CHUNK, z0: Number(cz) * GLASS_CHUNK });
      }
    }
    const reach = this.budget.glassReach;
    const p = cam.globalPosition;
    for (const c of this.glassChunks) c.mesh.isVisible = squareWithin(c.x0, c.z0, GLASS_CHUNK, p.x, p.z, reach);
  }

  /**
   * How far under a roof the first player is (0 the open, 1 covered): the weather's rain and wind and the ambience are
   * heard by them alone (docs/SPLIT_SCREEN.md, "Still the first player's alone"), each view's fall fades by its own.
   */
  listenerShelter(): number {
    return this.weather.shelterOf(this.seats[0]?.camera);
  }

  private beforeSeatDrawn(cam: Camera): void {
    const seat = this.seats.find((s) => s.camera === cam);
    if (!seat) return;
    // Another seat's player in third person: drawn here where the match judges this view's rounds against them (the
    // delayed copy), not a step ahead at their prediction, where their own view has them.
    this.shiftBodies(seat.index, false);
    this.glassForView(cam);
    // Its own eye's exposure (the first seat's: this.eye).
    (seat.index === 0 ? this.eye : this.seatEyes[seat.index - 1])?.wear();
    // What rides with the camera (rain, snow, fog banks, the clouds) round this one.
    this.weather.placeForView();
    // Their own turret as their own view has it: in front of them like a held gun, or left out (ducked behind it).
    const t = seat.ownTurret;
    if (t) {
      if (t.gun) {
        t.gun.rotation.y = t.rel;
        t.gun.position.set(t.x, 0, t.z);
      }
      if (t.hide) t.node.setEnabled(false);
    }
    const fog = seat.fog;
    if (fog) {
      this.fogHeld = { mode: this.scene.fogMode, color: this.scene.fogColor, density: this.scene.fogDensity };
      this.scene.fogMode = fog.mode;
      this.scene.fogColor = fog.color;
      this.scene.fogDensity = fog.density;
    }
    const fade = seat.skyFade;
    const sky = fade ? this.scene.getMaterialByName('backdrop_skyMat') : null;
    if (fade && sky instanceof StandardMaterial && sky.reflectionTexture) {
      this.skyHeld = { mat: sky, level: sky.reflectionTexture.level, glow: sky.emissiveColor };
      sky.reflectionTexture.level = this.skyHeld.level * (1 - fade.grey);
      sky.emissiveColor = Color3.Lerp(this.skyHeld.glow, fade.color, fade.grey);
    }
  }

  private afterSeatDrawn(cam: Camera): void {
    // (Third-person players moved back for this view: at their prediction again for the next.)
    this.unshiftBodies(false);
    const seat = this.seats.find((s) => s.camera === cam);
    if (!seat) return;
    // (Their own turret: back on its tripod for the views after this one.)
    const t = seat.ownTurret;
    if (t) {
      if (t.gun) {
        t.gun.rotation.y = t.world;
        t.gun.position.set(0, 0, 0);
      }
      if (t.hide) t.node.setEnabled(t.shown);
    }
    const fog = this.fogHeld;
    if (fog) {
      this.fogHeld = null;
      this.scene.fogMode = fog.mode;
      this.scene.fogColor = fog.color;
      this.scene.fogDensity = fog.density;
    }
    const sky = this.skyHeld;
    if (sky) {
      this.skyHeld = null;
      if (sky.mat.reflectionTexture) sky.mat.reflectionTexture.level = sky.level;
      sky.mat.emissiveColor = sky.glow;
    }
  }

  /** What a seat's own view alone draws that does not hang from its camera: its canopy, trolley and cockpit interior. */
  private ownRoots(seat: SeatView): TransformNode[] {
    const out: TransformNode[] = [];
    if (seat.localCanopy) out.push(seat.localCanopy.node);
    if (seat.localTrolley) out.push(seat.localTrolley);
    const cockpit = seat.cockpitInteriorRef?.root;
    if (cockpit) out.push(cockpit);
    return out;
  }

  /**
   * More than one seat, every frame before it is drawn: each seat's own things on its own layer bit (viewSeats.ts
   * ownMask), so only its camera draws them. Every frame, as models come into a seat's hands when they have loaded
   * (a gun, its sharper copy, an optic's scope, the arms); a mesh on mask 0 (drawn by no camera) is left there.
   */
  private maskSeats(): void {
    for (const seat of this.seats) {
      const mask = ownMask(seat.index);
      for (const m of seat.camera.getChildMeshes(false)) if (m.layerMask !== mask && m.layerMask !== 0) m.layerMask = mask;
      for (const root of this.ownRoots(seat)) for (const m of root.getChildMeshes(false)) if (m.layerMask !== mask && m.layerMask !== 0) m.layerMask = mask;
    }
    for (const a of this.avatars.values()) if ((a.ownSeat ?? -1) >= 0 || a.seatMask !== undefined) this.maskAvatar(a, a.ownSeat ?? -1);
  }

  /**
   * A character on the layer bit that keeps it out of seat `seat`'s own view and in every other (viewSeats.ts
   * hideMask), or back on its meshes' own masks (-1): its body, the gun and shield in its hands, its
   * canopy. Every frame it is a seat's: what comes into its hands later is masked before it is drawn.
   */
  private maskAvatar(a: Avatar, seat: number): void {
    if (seat < 0 && a.seatMask === undefined) return;
    const mask = seat < 0 ? 0 : hideMask(seat);
    const was = a.seatMask ?? 0;
    a.seatMask = seat < 0 ? undefined : mask;
    const each = (m: AbstractMesh) => {
      // (Its marker has its own: maskTag.)
      if (m.layerMask === 0 || m === a.tag?.node || m === a.rankHalo) return;
      if (seat < 0) {
        if (m.layerMask === was) m.layerMask = DEFAULT_MASK;
      } else if (m.layerMask !== mask) m.layerMask = mask;
    };
    for (const m of a.root.getChildMeshes(false)) each(m);
    if (a.canopy) for (const m of a.canopy.node.getChildMeshes(false)) each(m);
    for (const m of [a.flash, a.pair?.flash]) if (m) each(m);
    for (const rig of [a.flashRig, a.pair?.flashRig]) if (rig) for (const m of rig.root.getChildMeshes(false)) each(m);
  }

  /** A seat goes (setSeats): what it held leaves the scene and the card. */
  private dropSeat(seat: SeatView): void {
    this.withSeat(seat, () => {
      if (this.fpBody) this.dropFpBody();
      for (const id of [...seat.viewmodels.keys()]) this.dropViewmodel(id);
      for (const arms of [seat.fpArms, seat.fpArms2, seat.fpArms3]) arms?.anim?.dispose();
      if (seat.localCanopy) releaseCanopy(this.scene, seat.localCanopy.node, seat.localCanopy.kind);
      seat.localTrolley?.dispose();
      seat.cockpitInteriorRef?.update(null, null, null);
      seat.flashRig.dispose();
      seat.flashRig2?.dispose();
      seat.swarmHeld.dispose();
      seat.claws.dispose();
      seat.throwArc?.dispose();
      // (The star flashes' own materials: a mesh leaves its material behind. Their picture is everybody's and stays.)
      for (const flash of [seat.flash, seat.flash2]) flash?.material?.dispose(false, false);
      // (Its gun, arms, shield and flashes hang from its camera and go with it.)
      seat.camera.dispose();
      seat.gone = true;
    });
  }

  /** A free camera made the active one, for map screenshots (tools/content/capture-map-shots.mjs). */
  photoCamera(): FreeCamera {
    const cam = createPictureCamera('photo', this.camera, this.scene);
    // The view model's overlay camera (and any pipeline) render through activeCameras when set.
    this.scene.activeCameras = [cam];
    this.scene.activeCamera = cam;
    return cam;
  }

  /** `views`: the views the match will have (the couch's seats): three or four draw the terrain at Low's step (viewBudget.ts). */
  buildMap(doc: MapDocument, boxes: readonly WorldBox[], views = 1): void {
    this.ziplines = mapZiplines(doc.entities);
    this.ladders = mapLadders(doc.entities);
    this.seatsHere = doc.entities.some((e) => e.kind === 'mount');
    this.mountsHere = doc.entities.flatMap((e) => (e.kind === 'mount' ? [liveMount(e.model)] : []));
    const styler = new MapStyler(this.scene);
    // A terrain finer than 2 m is drawn at half its resolution on Low graphics (phones), and with three or four views
    // (the view budget); it collides at full.
    styler.terrainDrawStep = loadGraphicsQuality() === 'low' ? 2 : viewBudget(views, perfOn('viewbudget')).terrainStep;
    // Soft paint borders are a second, see-through layer over the border cells: not on Low.
    // (On Low too on the campus's lawn, with little painted on it: groundGrass.ts.)
    const softLawn = groundGrassFor(doc);
    styler.softLawn = this.foliage.softLawn = softLawn;
    const looks = campusLooks(doc, loadGraphicsQuality());
    styler.richSurfaces = looks.joints;
    styler.bakedShade = looks.shade;
    styler.terrainBlend = loadGraphicsQuality() !== 'low' || (softLawn && softOnLow(doc.terrain!));
    // Breakable walls (shared sim/breakWalls.ts) are drawn apart, so they can go (breakWallVisuals.ts).
    const walls = cachedWallSections(doc, boxes);
    styler.build(doc, boxes, 'map', breakableApart(walls));
    this.walls = this.bodyCull && perfOn('bodywalls') ? new OneWall(styler.wallFaces()) : null;
    this.breakWalls?.dispose();
    this.breakWalls = null;
    if (walls.length) {
      this.breakWalls = new BreakWallVisuals(this.scene, styler);
      this.breakWalls.build(doc, [...boxes, ...buildMapDecor(doc)].filter((b) => b.breakWall === undefined));
    }
    // The level's per-style meshes merged across styles over array textures (levelMerge.ts; WebGL2): the loading gate
    // (prewarm) waits for it, so its shader is built before play.
    const engine = this.scene.getEngine() as { isWebGPU?: boolean; webGLVersion?: number };
    if (perfOn('levelmerge') && !engine.isWebGPU && (engine.webGLVersion ?? 1) >= 2) {
      // Phones show a small drawing magnified: their level textures a touch softer, so speckled floors don't twinkle.
      this.levelMerge = styler.merge('map', levelMipBias(window.devicePixelRatio || 1, renderRatio(loadRenderScale()))).catch((e: unknown) => {
        console.warn('level merge skipped:', e);
        return null;
      });
      void this.levelMerge.then((r) => (this.levelDraws = r));
    }
    // Roads and paths (MapMaker's roads, streets and trails), on the ground as played (loadMap laid them in), up to the
    // floors they run in under.
    const floors = doc.paths?.length ? new FloorsOverWalks(boxes) : undefined;
    buildRoadMeshes(this.scene, doc, styler, 'road', { floors });
    mergePathMeshes(buildPathMeshes(this.scene, doc, doc.terrain, styler, 'path', undefined, floors, undefined, softLawn), pathLightLimit(loadGraphicsQuality()));
    this.impacts.drawnOver = pathLifts(doc.paths, doc.terrain, floors);
    this.scenario.rivers(doc, doc.terrain);
    // The match's day cycle (setDayCycle, before the build): the sky, its city and the border are built at the clock's
    // start time, ready to move (dayCycleView.ts).
    const cycle = this.dayCycleSetup;
    const lookDoc = cycle ? { ...doc, timeOfDay: cycle.start } : doc;
    this.dayCycle?.dispose();
    this.dayCycle = null;
    this.eye?.dispose();
    this.eye = null;
    this.seatEyes = [];
    // The trees outside cast through static batches, in the first view's map on High (docs/perf/2026-12-22-forest-shadows).
    const outsideSets = (name: 'forestshadows' | 'beltshadows') => ({ shadowSets: perfOn('smallcasters') && perfOn(name) && loadGraphicsQuality() === 'high' ? ('first' as const) : false, ...(perfOn('onewood') ? { wood: () => this.wood() } : {}) });
    const backdropVisuals = new BackdropVisuals(this.scene, styler, this.models, this.atmosphere.quality === 'high' ? MIX_SIZE_HIGH : MIX_SIZE, outsideSets('beltshadows'));
    backdropVisuals.cycling = !!cycle;
    this.backdropVisuals = backdropVisuals;
    const backdrop = backdropVisuals.build(lookDoc, boxes);
    if (backdropVisuals.sky) this.skyEffects.apply(lookDoc, backdrop, backdropVisuals.sky, !!cycle);
    this.weatherSky = backdropVisuals.sky;
    // Fog banks lie on the low ground: the lowest fifth of the terrain, or the ground floor (as the ground mist).
    const t = doc.terrain;
    this.weatherGround = t ? t.baseY + [...t.heights].sort((a, b) => a - b)[Math.floor(t.heights.length * 0.2)]! / 100 : 0;
    this.border?.dispose();
    this.border = new BorderVisuals(this.scene, styler, this.models, outsideSets('forestshadows'));
    this.border.cycling = !!cycle;
    this.border.update(lookDoc, boxes, backdropVisuals);
    this.city.setMap(doc);
    this.liquids = mapLiquids(doc.entities, doc.terrain, doc.paths);
    this.surfaces = surfaceMap(doc);
    this.roomLook = roomLook(this.surfaces, this.liquids);
    this.physics?.free();
    // A new map: the last one's splats go with it.
    this.fires.clear();
    this.flashLights.clear();
    this.splats.clear();
    this.blastMarks?.clear();
    try {
      this.physics = new EffectsWorld(boxes, mapTerrainMesh(doc), environmentShapes(doc), { spares: perfOn('sparebodies'), walkOnce: perfOn('worldwalk') });
      for (const w of walls) this.physics.addWallRemains(w.k, w.remains);
      // A blast that kills ten takes its ragdolls from the pool rather than allocating them mid-fight.
      this.physics.prewarm(RAGDOLL_PREWARM, RAGDOLL_PREWARM_BODIES);
    } catch {
      this.physics = null;
    }
    const blood = doc.blood ?? DEFAULT_BLOOD;
    this.blood.setLook(blood.color, blood.amount);
    this.scenario.surface = (m, t) => styler.surfaceMaterial(doc, m, t);
    // Water bakes its depth (clear shallows, foam on the shore) from the level under it.
    this.scenario.liquids.levelBoxes = boxes;
    this.foliage.land = softLawn && perfOn('grasspast') ? (x, z) => backdropVisuals.landAt(x, z) : null;
    void this.foliage.grow(doc.terrain, boxes, doc.metadata.id, this.liquids.filter((l) => l.liquid === 'water' || l.liquid === 'swamp'), doc.paths ?? []);
    // (A placed Ammo Box is a crate now, drawn from the snapshot: game/ammoBoxState.ts.)
    {
      // Weapon pickups are drawn bigger, short of the nearest wall (pickupVisuals.ts pickupRoom): the map's own boxes,
      // its blocks and props.
      const pickups = doc.entities.filter((e): e is PickupEntity => e.kind === 'pickup' && !isAmmoBoxPickup(e));
      const solid = pickups.length ? [...boxes, ...blockBoxes(doc), ...propBoxes(doc)] : [];
      this.pickupBatch?.dispose();
      this.pickupBatch = pickups.length && perfOn('pickupbatch') ? new PickupBatch(this.scene) : null;
      for (const e of pickups) this.addPickup(e, pickupRoom(e.position, solid));
    }
    // Props riding movers (a locomotive, a mine cart) move, so their matrices stay live.
    const carried = new Set(doc.entities.flatMap((e) => (e.kind === 'mover' ? (e.props ?? []) : [])));
    // Environment species (`env.*`) with the environment renderer (on unless ?env=0): chunked thin instances, not a node each.
    // (A log given health breaks: it is drawn as an ordinary prop node below, as ?env=0 draws every species, so breakProp can switch it off.)
    const env = envBatchedOn() ? doc.entities.filter((e): e is PropEntity => e.kind === 'prop' && !carried.has(e.id) && EnvironmentVisuals.draws(e) && !isBreakableProp(e)) : [];
    if (env.length) {
      void this.wood().setPlacements(env, doc.terrain);
    }
    const drawnAsEnv = new Set(env.map((e) => e.id));
    // Props flush on other props (a box on a crate, rail lengths laid end over end) are drawn a hair apart: no flicker.
    const flush = propFlushLifts(doc, PROP_CONTACTS, boxes);
    // Static props as thin instances per model, material and square (propBatches.ts), not a node of instances each.
    // A batch reads a prop's matrix once its model is in (never in this loop), so the hung and flush lifts below are in it.
    this.propBatches?.dispose();
    // With `propmerge` (docs/PERF_PROPS_2026-11-23.md) still props are merged per square and material, those that can break
    // too while they stand (`?perfoff=breakmerge`: in batches of their own, as before). Our own furniture's surfaces share a
    // material there (kitOne.ts; `?perfoff=kitone` on Low, `kitgrain` on Medium and High: a mesh a surface, as before).
    const merge = perfOn('propmerge');
    const breakMerged = perfOn('breakmerge');
    // With `propfade` a copy changing its level of detail dithers from one look to the other (game/propFade.ts).
    this.propBatches = perfOn('propbatch') ? new PropBatches(this.scene, (path) => this.models.staticSources(path), SMALL_CASTER_REACH, perfOn('smallcasters') && loadGraphicsQuality() !== 'low', merge, false, perfOn('propfade'), { mergeBreakable: breakMerged, kitOne: kitOneOn(loadGraphicsQuality(), this.scene.getEngine() as { isWebGPU?: boolean; webGLVersion?: number }), lightLimit: lightLimit(loadGraphicsQuality()) }) : null;
    const batches = this.propBatches;
    // Only models with enough copies on the map (PROP_BATCH_MIN) are batched.
    const copies = new Map<string, number>();
    const modelKey = (e: PropEntity) => `${e.model}|${e.variant ?? ''}`;
    for (const e of doc.entities) if (e.kind === 'prop' && !drawnAsEnv.has(e.id) && !carried.has(e.id)) copies.set(modelKey(e), (copies.get(modelKey(e)) ?? 0) + 1);
    // Props under a roof or the floor above cast no sun shadow (shared map/indoors.ts): the roof's shadow covers them.
    const indoor = perfOn('indoorshadow') ? indoorProps(doc, boxes) : () => false;
    // A prop that can break (the placement's own health, the catalogue's, or the map's destruction) is one of the batches'
    // copies while intact, out of the drawing once broken (setPropShown); `?perfoff=breakbatch`: its own node, as before.
    const breakBatched = perfOn('breakbatch');
    // Nearest the spawns first (QUEUE point 5: models in well before the view reaches them): a model's file is asked for
    // by its first copy, and the download order is the order asked, so on a slow line what the players see first comes
    // first, and what the loading gate's cap leaves still loading is far away.
    const spawns = doc.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
    // The structures in view of a spawn are asked for first of all models, and the start gate waits for those round
    // yours (spawnView.ts; `?perfoff=spawngate`).
    const viewed = this.askSpawnStructures(doc);
    this.structures = [];
    for (const i of perfOn('propfade') ? propLoadOrder(doc.entities, spawns) : doc.entities.keys()) {
      const e = doc.entities[i]!;
      if (e.kind !== 'prop' || drawnAsEnv.has(e.id)) continue;
      const breakable = isBreakableProp(e, !!doc.metadata.destruction);
      const n = copies.get(modelKey(e)) ?? 0;
      // A model with fewer copies goes to the batches only to be merged (they hand it back to GPU instances otherwise).
      const batch = batches && joinsPropBatch(n, breakable, !!getProp(e.model)?.breakable, breakBatched, merge, breakMerged) ? batches : null;
      const node = createPropNode(this.scene, this.models, e, `prop_${e.id}`, !carried.has(e.id), true, doc.terrain, batch, !carried.has(e.id) && indoor(e), breakable, n, this.propFlames.enabled);
      // A chandelier (and other hung props) is drawn with its top against the ceiling over it.
      if (!carried.has(e.id)) node.position.y += hungPropLift(boxes, e);
      const lift = flush.get(e.id);
      if (lift) node.position.addInPlaceFromFloats(lift[0], lift[1], lift[2]);
      this.props.set(i, node);
      if (viewed?.ids.has(e.id)) this.structures.push({ position: e.position, ready: propLoaded(node) });
      const flame = getProp(e.model)?.flame;
      if (flame) this.propFlames.add(e.id, node, flame, e.scale, carried.has(e.id));
    }
    // Breakable props are the scenario's, not the effects world's: a round stopping on one is found by its boxes, and
    // its hole goes on the prop (propHoles.ts).
    {
      const index = new Map(doc.entities.map((e, i) => [e.id, i]));
      const model = new Map(doc.entities.map((e) => [e.id, e.kind === 'prop' ? e.model : '']));
      this.propHoleTargets = propHoleTargets(
        propBoxes(doc, true),
        (id) => {
          const i = index.get(id);
          return i === undefined ? undefined : this.props.get(i);
        },
        (id) => (model.get(id) ? propSurface(model.get(id)!) : null),
        (id) => isRoundProp(model.get(id) ?? ''),
        (id) => markRow(this.surfaces?.known.get(id)),
      );
    }
    // Day cycle: the lights with no roof or floor over them are outdoor lamps, lit from dusk to dawn.
    // (A ceiling fixture, a chandelier or a candle is indoors whatever is over it.)
    this.scenario.outdoorLamp = cycle ? ((covered) => (e: { position: readonly [number, number, number]; fixture?: string }) => !INDOOR_FIXTURES.has(e.fixture ?? 'ceiling') && !covered(e.position))(underCover(doc, boxes)) : null;
    this.scenario.build(doc.entities, doc);
    // Glowing surfaces light what's round them (glowLights.ts): the map's glowing pieces, read from its data once.
    {
      const moving = new Set(doc.entities.flatMap((e) => (e.kind === 'mover' ? e.blocks : [])));
      let pieces = glowPieces(doc.entities, (l) => LIQUID_LOOKS[l as keyof typeof LIQUID_LOOKS], null, moving);
      if (pieces.length) pieces = glowPieces(doc.entities, (l) => LIQUID_LOOKS[l as keyof typeof LIQUID_LOOKS], underCover(doc, boxes), moving);
      this.glowLights.setPieces(pieces);
      this.glowLights.setNight(1);
      // A map with glowing pieces and no lamps gets the lamps' container too, or its glow lights nothing.
      if (pieces.length) this.scenario.lightContainerForGlow();
    }
    // The cycle's parts, kept whether or not it runs: the host can turn a cycle on or change it for the next match on
    // this same map (changeDayCycle), with no new build.
    const border = this.border;
    this.cycleParts = {
      scene: this.scene,
      setTime: (look, sun) => {
        const sky = backdropVisuals.setTime(lookDoc, look, sun);
        this.weatherSky = sky;
        return sky;
      },
      relight: (sky) => {
        this.skyEffects.retime(sky, true);
        this.weather.relight(sky);
      },
      sunTurned: () => this.atmosphere.sunTurned(),
      holdShadows: (on) => this.atmosphere.holdShadowLight(on),
      // Low has no shadows: its light keeps the 5 s steps (the cheapest); Medium and High move it every frame.
      smooth: this.atmosphere.quality !== 'low',
      setGlow: (k) => {
        backdropVisuals.setNightGlow(k);
        border?.setNightGlow(k);
        this.scenario.setDayLamps(k);
        this.glowLights.setNight(k);
        setLampPanes(this.scene, k);
      },
      calm: () => reduceFlashing(),
    };
    this.cycleDoc = doc;
    // (A sky that stands still: the street lamps' glass is lit under a night or dusk one, as the backdrop's windows are.)
    if (cycle) this.dayCycle = new DayCycleView(this.cycleParts, cycle.start, cycle.minutes, doc);
    else setLampPanes(this.scene, nightSky(this.weatherSky) ? 1 : 0);
    this.entrances = doc.entities.filter((e): e is Extract<MapEntity, { kind: 'encounter' }> => e.kind === 'encounter' && (e.entrance ?? 'none') !== 'none');
    // The match's own guns (its spawn guns, the weapon set's, what its pickups hold and may roll) load with it
    // (session.prepareMatch), so first switches and pickups don't hitch; any other one loads when first seen. This
    // used to load every gun's model besides on desktops: about 41 MB of GLBs parsed and their maps uploaded in every
    // match, most never drawn, and the weapon replacements' textured models (in place of kit ones) made it more.
    // (With the attachments you picked, game/attachments.ts, so they are on your guns as you draw them. One whose file
    // didn't come is asked for again later: retryLoad.ts.)
    for (const m of [ROUND_40MM_MODEL, MICRO_ROCKET_MODEL, PG7_ROCKET_MODEL, ...pickedAttachmentModels()]) void madeLater(() => this.models.load(m), () => !this.scene.isDisposed);
    // And the effects: each one's meshes and shaders were made by its first shot or blast in a fight (a stall each).
    void loadMuzzleFlashes().then(() => {
      if (this.scene.isDisposed) return;
      const ids = new Set(WEAPONS_BY_SLOT.map((w) => muzzleEffectFor(w)?.id).filter((id): id is string => !!id));
      MuzzleFlashRig.warm(this.scene, [...ids]);
    });
    this.blood.warm();
    this.splats.warm();
    this.fires.warm();
    this.impacts.warm();
    this.rewinds.warm();
    this.empFx.warm();
    void GodotVfx.preload(...mappedPacks()).then(() => {
      if (this.scene.isDisposed) return;
      // Every effect content/vfx.json's map can play (impacts, explosions, moments of play, lightning, lasting ones),
      // a few a frame (`?perfoff=startslices`: all at once): in one go they were 350 ms of the welcome's task, MapMaker's
      // Test start's longest freeze (docs/PERF_MAPMAKER_TRACE_2026-11-15.md fix 5).
      const fx = this.effectsWanted ?? mappedEffects();
      if (!perfOn('startslices')) for (const r of fx) this.vfx.warm(r.pack, r.effect);
      else void sliced(fx, (r) => this.vfx.warm(r.pack, r.effect), START_SLICE_MS, () => this.scene.isDisposed);
    });
  }

  private spawnAsked: { doc: MapDocument; ids: Set<string> } | null = null;

  /**
   * The map's structures in view of a spawn (props bigger than clutter near one; not the plants the environment draws,
   * nor props riding movers), their files asked for first of all models: the session asks at the welcome, before the
   * match's guns, and buildMap again (the same list). `?perfoff=spawngate`: none (spawnView.ts).
   */
  askSpawnStructures(doc: MapDocument): { ids: Set<string> } | null {
    if (!perfOn('spawngate')) return null;
    if (this.spawnAsked?.doc === doc) return this.spawnAsked;
    const spawns = doc.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
    const carried = new Set(doc.entities.flatMap((e) => (e.kind === 'mover' ? (e.props ?? []) : [])));
    const env = envBatchedOn();
    const props = doc.entities.filter((e): e is PropEntity => e.kind === 'prop' && !carried.has(e.id) && !(env && EnvironmentVisuals.draws(e) && !isBreakableProp(e)));
    const { ids, files } = spawnStructures(props, (p) => nearSpawn(p, spawns));
    for (const f of files) void this.models.load(f, 'spawn').catch(() => undefined);
    this.spawnAsked = { doc, ids };
    return this.spawnAsked;
  }

  /** Guns warmed out of sight in play (a lean range's racks): as held in the world and as yours, a few frames, then freed. */
  private async prewarmGuns(guns: readonly string[]): Promise<number> {
    const stage = new TransformNode('prewarm_later', this.scene);
    stage.position.set(0, -10000, 0);
    const copies = await Promise.all(
      guns.flatMap((path, i) => [
        ...[true, false].map((instanced, k) => (instanced ? this.models.instantiateWhole(path, `prewarm_later_${i}_${k}`) : this.models.instantiate(path, `prewarm_later_${i}_${k}`)).then((n) => ((n.parent = stage), n), () => undefined)),
        this.models.instantiate(path, `prewarm_later_${i}_view`).then(
          (n) => {
            n.parent = this.viewRoot;
            n.position.set(0, -10000, 0);
            for (const m of n.getChildMeshes()) m.renderingGroupId = 1;
            return n;
          },
          () => undefined,
        ),
      ]).concat(this.warmPieces(guns, stage)),
    );
    if (this.scene.isDisposed) return 0;
    for (const c of copies) for (const m of c?.getChildMeshes() ?? []) m.alwaysSelectAsActiveMesh = true;
    await this.afterFrames(3, 2000);
    if (!this.scene.isDisposed) await Promise.race([this.scene.whenReadyAsync(), this.left, new Promise((r) => setTimeout(r, 8000))]);
    for (const c of copies) c?.dispose();
    stage.dispose();
    return this.scene.isDisposed ? 0 : this.shaderCount();
  }

  /** Each gun the match can hold, copied onto the warm-up's stage in every way play draws it (prewarm). */
  private warmGuns(guns: readonly string[], stage: TransformNode, spot: (n: TransformNode, i: number, row: number) => void, yours?: ReadonlySet<string>): Promise<TransformNode | undefined>[] {
    return guns.flatMap((path, i) => [
      ...[true, false].map((instanced, k) =>
        // As a crowd's hands and the pickups hold them (merged instances), and as a copy of its own.
        (instanced ? this.models.instantiateWhole(path, `prewarm_gun_${i}_${k}`) : this.models.instantiate(path, `prewarm_gun_${i}_${k}`)).then(
          (node) => {
            if (stage.isDisposed()) return void node.dispose();
            node.parent = stage;
            spot(node, i * 2 + k, 4.5);
            node.position.y = 1.2;
            return node;
          },
          () => undefined,
        ),
      ),
      // And as your own first-person gun: under the view root, drawn over the world and catching no shadows (another
      // program than a copy in the world; the first gun of a kind in your hands built its own mid-match).
      this.models.instantiate(path, `prewarm_gun_${i}_view`).then(
        (node) => {
          if (stage.isDisposed()) return void node.dispose();
          node.parent = this.viewRoot;
          node.position.set(0, -10000, 0);
          for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
          // The guns you start with: their magazines cut now, not when each is first drawn (magazinePart.ts keeps the cut).
          if (yours?.has(path)) for (const w of WEAPONS_BY_SLOT) if (w.view.model === path) freeMagazine(node, w.id);
          return node;
        },
        () => undefined,
      ),
      // A shield you can plant, once more as it stands planted: stretched, another program (stretchedWarm.ts).
      ...(plants(path)
        ? [
            this.models.instantiate(path, `prewarm_gun_${i}_planted`).then(
              (node) => {
                if (stage.isDisposed()) return void node.dispose();
                node.parent = stage;
                spot(node, i * 2, 4.5);
                node.position.y = 1.2;
                stretchAsPlanted(node);
                return node;
              },
              () => undefined,
            ),
          ]
        : []),
    ]);
  }

  /**
   * The guns somebody has pieces picked for (gunPieces.ts: a finish is a shader of its own), copied onto the warm-up's
   * stage with them: yours as you hold it, everyone's as others see it. Once more besides the plain copies: a gun is
   * plain in anybody else's hands. None while nobody has any.
   */
  private warmPieces(guns: readonly string[], stage: TransformNode, spot?: (n: TransformNode, i: number, row: number) => void): Promise<TransformNode | undefined>[] {
    return pickedPieces(WEAPONS_BY_SLOT.filter((w) => guns.includes(w.view.model)), (slot) => this.seatOfSlot(slot) >= 0).flatMap(({ def, pieces, mine }, n) => [false, ...(mine ? [true] : [])].map(async (own) => {
      const i = guns.indexOf(def.view.model);
      const node = await this.models.instantiate(def.view.model, `prewarm_gun_${i}_pieces${own ? '_view' : ''}`).catch(() => undefined);
      if (!node || stage.isDisposed()) return void node?.dispose();
      node.parent = own ? this.viewRoot : stage;
      if (own) {
        node.position.set(0, -10000, 0);
        for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      } else {
        spot?.(node, n, 6);
        node.position.y = 1.2;
        this.models.attachHeldLod(def.view.model, node);
      }
      await attachPieces(node, def.id, own, pieces, own ? this.opticModels : (path) => this.heldPieceModel(path)).catch(() => undefined);
      return node.isDisposed() ? undefined : node;
    }));
  }

  /** Whether this map has anything to sit in (buildMap): a seat shows your arms alone. */
  private seatsHere = false;
  /** The vehicles and guns on this map (buildMap), by id: the warm-up makes their cockpits. */
  private mountsHere: string[] = [];

  /** Whether first person shows this look's arms alone from the start of a match (firstPersonArms.ts armsAlone). */
  private armsFromStart(look: string): boolean {
    const role = npcLookRole(look);
    return armsAlone(this.fpMode, { body: getLook(look).whole?.body !== false, creature: !!role && !!NPC_ROLE_SPECS[role].creature });
  }

  /** Whether a match can show this look's arms alone: from the start, or in a vehicle's seat or behind a shield (their gun files: `guns`). */
  private armsMayShow(look: string, guns: readonly string[]): boolean {
    return this.armsFromStart(look) || this.seatsHere || WEAPONS_BY_SLOT.some((w) => w.guard && guns.includes(w.view.model));
  }

  /**
   * Your own arms on the warm-up's stage, where the match can show them alone. Not left for play: the first ones made are
   * dyed on the page, pixel by pixel (some 150 ms in one frame), and may need a shader of their own.
   */
  private async warmArms(look: string | undefined, guns: readonly string[], stage: TransformNode): Promise<CharacterInstance | undefined> {
    return look && this.armsMayShow(look, guns) ? this.armsOn(look, stage) : undefined;
  }

  /** A look's arms under `stage` as first person draws them: over the world and in nobody's shadow (buildFpArms). */
  private async armsOn(look: string, stage: TransformNode): Promise<CharacterInstance | undefined> {
    const ch = await this.characters.create({ look: armsLookFor(look), armsOnly: true }, 'prewarm_arms').catch(() => undefined);
    if (!ch) return undefined;
    if (stage.isDisposed()) return void ch.dispose();
    ch.root.parent = stage;
    for (const m of ch.meshes) {
      m.renderingGroupId = 1;
      m.receiveShadows = false;
    }
    return ch;
  }

  /**
   * The loading gate's shader warm-up (session.prepareMatch waits for it): a character of each look in the
   * match is built out of sight, every effect the map can play plays once out of sight, and the scene waits
   * until every shader they and the map need (shadow-map ones too) is built. Effect.PersistentMode (set in the
   * constructor) keeps those programs when the samples go, so the first sight of a model or an effect mid-match
   * doesn't stall on a shader build. Resolves with how many shader programs were built by then.
   */
  async prewarm(specs: readonly AvatarSpec[], guns: readonly string[] = [], veiled: () => boolean = () => false, filesIn: () => void = () => {}, o: { gunsOnly?: boolean; own?: string; yours?: ReadonlySet<string> } = {}): Promise<number> {
    const t0 = performance.now();
    // (`gunsOnly`: more guns after the start, out of sight: a lean range's racks, session.prepareMatch.)
    if (o.gunsOnly) return this.prewarmGuns(guns);
    // The merged level first (its textures load in a moment; its shader is then built with everyone else's).
    if (this.levelMerge) await Promise.race([this.levelMerge, this.left, new Promise((r) => setTimeout(r, 15000))]);
    if (this.scene.isDisposed) return 0;
    // And the prop batches: their models in, their meshes made (the next frame), so their shaders are built below.
    if (this.propBatches) {
      await Promise.race([this.propBatches.settled(), this.left, new Promise((r) => setTimeout(r, 15000))]);
      if (this.scene.isDisposed) return 0;
      // From here a copy whose model comes in late dithers in instead of popping in (propBatches.ts `live`).
      this.propBatches.live = true;
      await this.afterFrames(2, 1500);
    }
    // Left while it waited: what it made from here on would belong to a scene already gone, and stay on the graphics card.
    if (this.scene.isDisposed) return 0;
    const ready = () => (this.scene.isDisposed ? Promise.resolve() : Promise.race([this.scene.whenReadyAsync(), this.left, new Promise((r) => setTimeout(r, 8000))]));
    // Water's splash rings and drops (made on the first splash) draw a copy out of sight meanwhile.
    this.scenario.liquids.fx.warm(4000);
    // Then a character of each look and every gun the match can hold (a crowd's GPU instance and a plain copy: the
    // view model, a small match's held gun). While the loading screen is up they stand in front of the camera, so
    // every pass that will draw them in play draws them now (the main pass and its pre-pass outputs, the shadow
    // cascades, water's depth), each variant built: out of sight only the materials' own checks ran, and the first
    // gun or body seen in a shadow or in the depth map built its programs mid-match (round 3 of docs/PERF_96.md).
    // Once the game shows (a slow machine finishes this in the background) they are parked out of sight.
    // Their files load from the start, while the effects warm (round 4 of docs/PERF_96.md: on a first visit the
    // characters' downloads came after the effects' shaders, so the gate's cap passed before they were in, and the
    // spawn wave's looks built their shaders in the first seconds of play: 52 programs on the owner's M1).
    const stage = new TransformNode('prewarm', this.scene);
    stage.position.set(0, -10000, 0);
    const place = this.scene.onBeforeRenderObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (!cam || !veiled()) return void stage.position.set(0, -10000, 0);
      const f = cam.getDirection(Vector3.Forward());
      const flat = Math.hypot(f.x, f.z) || 1;
      const c = cam.globalPosition;
      stage.position.set(c.x + (f.x / flat) * 7, c.y - 1.6, c.z + (f.z / flat) * 7);
      stage.rotation.y = Math.atan2(f.x, f.z) + Math.PI;
    });
    const spot = (n: TransformNode, i: number, row: number) => n.position.set(((i % 8) - 3.5) * 0.9, 0, row + Math.floor(i / 8) * 1.2);
    const gunCopies = [...this.warmGuns(guns, stage, spot, o.yours), ...this.warmPieces(guns, stage, spot)];
    const ownArms = this.warmArms(o.own, guns, stage);
    // The outline of a burning fighter and the ice round a frozen one (arsenalVisuals.ts).
    const endAuras = warmAuras(this.scene, stage);
    // A shot's tracer (a line: its own shader, first built by the first tracer drawn in view).
    const tracer = CreateLines('prewarm_tracer', { points: [new Vector3(0, 1, 0), new Vector3(0, 1.5, 3)] }, this.scene);
    tracer.color = Color3.White();
    tracer.isPickable = false;
    tracer.parent = stage;
    // A parachute and a glider (fabric, and rigging lines in their own colours: made on the first jump), kept for the
    // first ones in play.
    const canopies = [CHUTE_PARACHUTE, CHUTE_GLIDER].map((kind, i) => {
      const node = createCanopy(this.scene, `prewarm_canopy_${kind}`, kind);
      node.parent = stage;
      node.position.set((i - 0.5) * 6, 0, 9);
      return { node, kind };
    });
    // One body of each kind of surface first (their shaders), your own look among them, 32 in all (game/charWarmup.ts:
    // a match of more looks than that still builds every program); every look's maps are on the card by then either way
    // (CharacterLibrary.texturesIn). `?perfoff=charwarm`: the first 32 looks, as they come.
    // A fight's own pieces as play draws them (bullet holes, splats, a smoke cloud, an arc beam, a sight's glass, a crack in a pane, the still water's mirror, a sniper's glint): their
    // warm hooks built other variants or none, and the first shots of a match built these (docs/perf/2026-12-18-r03-
    // shaders-after-gate.md; e2e warmvariants). Each draws nothing to see (zero-size instances, near-zero visibility,
    // under the loading screen) until `ready` below has built them.
    const warmDraws = [this.cockpitInterior.warmDraw(this.mountsHere, stage), this.impacts.warmDraw(), this.splats.warmDraw(stage), this.zoneVisuals.warmDraw(), this.steadyArcs.warmDraw(stage), this.rewinds.warmDraw(stage), this.empFx.warmDraw(stage), ...(this.swarmFx ? [this.swarmFx.warmDraw()] : []), warmOpticGlass(this.scene, stage), this.warmBatches(stage), this.skyEffects.warmDraw(), this.scenario.glass.warmDraw(), this.scenario.liquids.warmDraw(), this.glints.warmDraw(stage)];
    const warmOn = perfOn('charwarm');
    const chosen = Promise.resolve(warmOn ? warmupList(specs, (s) => this.characters.surfaceKind(s), WARMUP_BODIES, (s) => !!o.own && s.look === o.own) : specs.slice(0, WARMUP_BODIES));
    const making = chosen.then((chosenList) => {
      // (With the warm-up's choice, each kind of surface has a body near and one past the distance where bodies draw
      // their low-detail meshes, so those meshes' programs are built too: the first body to walk that far built them
      // mid-fight. game/charWarmup.ts warmupPlaces.)
      const places = warmOn ? warmupPlaces(chosenList, (s) => this.characters.surfaceKind(s)) : chosenList.map((spec) => ({ spec, far: false }));
      const list = places.map((p) => p.spec);
      return Promise.all(
        places.map(({ spec, far }, i) =>
          this.characters.create(spec, `prewarm_${i}`).then(
            (ch) => {
              if (stage.isDisposed()) return void ch.dispose();
              ch.root.parent = stage;
              spot(ch.root, i, far ? -WARM_FAR_ROW : 0);
              for (const g of ch.clips.values()) g.stop();
              return ch;
            },
            () => undefined,
          ),
        ),
      ).then((made) => ({ list, made, places }));
    });
    // The effects meanwhile (they don't wait for the characters' files), ended as soon as their shaders are built.
    let effects = 0;
    try {
      await GodotVfx.preload(...mappedPacks());
      const ends: (() => void)[] = [];
      // Each effect plays out of sight for a few frames (its particles spawn: their pieces draw then); started a few a
      // frame, as in buildMap.
      const start = (r: { pack: string; effect: string }) => {
        const end = this.vfx.warm(r.pack, r.effect, true);
        if (end) ends.push(end);
      };
      const fx = this.effectsWanted ?? mappedEffects();
      if (perfOn('startslices')) await sliced(fx, start, START_SLICE_MS, () => this.scene.isDisposed);
      else for (const r of fx) start(r);
      effects = ends.length;
      await this.afterFrames(4, 2500);
      await ready();
      for (const end of ends) end();
    } catch {
      // Effects that didn't load stay as they were (their first play builds them).
    }
    if (this.scene.isDisposed) return 0;
    const [{ list: warmed, made, places }, held, arms] = await Promise.all([making, Promise.all(gunCopies), ownArms]);
    // Your own body wears its sharp maps (characterTextures.ts) from its first frame: made now, with the warm-up's
    // shaders, not in the first frames of play. (Only your own: a body near you sharpens as it comes near, a map a frame.)
    const ownBody = warmOn && o.own ? made[warmed.findIndex((s) => s.look === o.own)] : undefined;
    if (ownBody && this.fpMode === 'body') cutAhead(this.scene, ownBody, this.seats.length);
    const sharpOwn = ownBody && this.charTextures ? this.charTextures.prepare(ownBody.meshes) : Promise.resolve(0);
    // Roulette: outlined and glowing too, so the first outline or jackpot in play builds nothing.
    if (this.auraWarm)
      for (const [i, ch] of made.entries()) {
        if (!ch || i > 3) continue;
        for (const m of ch.root.getChildMeshes()) {
          m.renderOutline = i % 2 === 0;
          m.renderOverlay = i % 2 === 1 || i === 2;
        }
      }
    // Each gun as the pickup it becomes when somebody drops it, one of a batch (pickupBatch.ts): asked for that shader too
    // (the first molotov on the ground built three).
    for (const g of held) for (const m of g?.getChildMeshes() ?? []) if (m instanceof InstancedMesh) this.pickupsToBe.add(m.sourceMesh);
    // And as your own gun, which the gun's lens stretches at the hip and not at full aim (gunLens.ts), for both; the
    // sight it carries too. (The lens follows the gun in your hands: none yet in a match that starts in the plane.)
    const lensed = WEAPONS_BY_SLOT.filter((w) => hasGunLens(w) && guns.includes(w.view.model));
    for (const g of held) if (g?.parent === this.viewRoot) for (const m of g.getChildMeshes<Mesh>()) this.gunsToAim.set(m, lensed.some((w) => g.name.startsWith(`prewarm_gun_${guns.indexOf(w.view.model)}_`)));
    const sight = lensed.some((w) => standsOnGun(opticFor(w, this.pickSlot))) ? warmOpticBody(this.scene, this.viewRoot) : null;
    if (sight) this.gunsToAim.set(sight, true);
    // Everything it draws is in: what is left is building shaders (the gate gives that a time of its own).
    filesIn();
    if (this.scene.isDisposed) return 0;
    // A blast's mark on the ground under you, laid and taken away: the first one in a fight finds its search ready
    // (splatDecals.ts, SPLAT-SEARCH).
    const eye = this.camera.globalPosition;
    const down = this.physics?.raycast(eye, { x: 0, y: -1, z: 0 }, 60);
    if (down) this.splats.rehearse({ x: eye.x, y: eye.y - down.dist, z: eye.z });
    // Drawn every frame wherever the stage is: in front of the camera while the loading screen is up, and far below
    // the map (out of sight) once the game shows, so their main-pass programs are built either way (a slow machine or
    // a first visit still downloading finishes this after the start; parked, they were never drawn and the first gun
    // in your hands built its own mid-match).
    for (const m of [...stage.getChildMeshes(), ...held.flatMap((g) => g?.getChildMeshes() ?? [])]) m.alwaysSelectAsActiveMesh = true;
    // The level, the props and the trees came in one after another, each burst with shadow squares of its own: one set.
    this.atmosphere.joinStatic();
    // Three frames: the atmosphere sorts new meshes into the shadow map a frame later (their shaders differ). Capped
    // at 2 s even once the game shows: drawing the whole stage (and the effects above) out of sight for as long as a
    // slow machine's frames took made its first seconds of play stall (CI's hosted match dropped a friend's page).
    await this.afterFrames(3, 2000);
    await Promise.all([ready(), Promise.race([sharpOwn, this.left, new Promise((r) => setTimeout(r, 8000))])]);
    for (const end of warmDraws) end();
    place.remove();
    for (const c of canopies) {
      c.node.parent = null;
      for (const m of c.node.getChildMeshes()) m.alwaysSelectAsActiveMesh = false;
      releaseCanopy(this.scene, c.node, c.kind);
    }
    this.pickupsToBe.clear();
    this.gunsToAim.clear();
    sight?.dispose();
    endAuras();
    for (const ch of [...made, arms]) ch?.dispose();
    for (const g of held) g?.dispose();
    stage.dispose();
    // Each kind of surface's rows (tests: e2e warmvariants checks every body in the match has its kind near and far).
    const rows: Record<string, string[]> = {};
    places.forEach(({ spec, far }, i) => {
      if (!made[i]) return;
      const k = this.characters.surfaceKind(spec);
      const r = (rows[k] ??= []);
      if (!r.includes(far ? 'far' : 'near')) r.push(far ? 'far' : 'near');
    });
    this.prewarmed = { ms: Math.round(performance.now() - t0), shaders: this.shaderCount(), characters: made.filter(Boolean).length, effects, guns: held.filter(Boolean).length, rows };
    return this.prewarmed.shaders;
  }

  /** The guns' shared meshes while the warm-up runs: asked for the shader of a pickup's batch too (askedAsDrawn.ts). */
  private readonly pickupsToBe = new Set<Mesh>();
  /** The copies of them held as your own: asked as at the hip and as at full aim (true: the gun's lens is for it). */
  private readonly gunsToAim = new Map<Mesh, boolean>();

  /** What the loading gate's warm-up did (tests and perf96): how long it took, shader programs by then, samples. */
  prewarmed: { ms: number; shaders: number; characters: number; effects: number; guns: number; rows: Record<string, string[]> } | null = null;

  /** After `n` rendered frames (or `ms` at most: a hidden tab renders none). */
  private afterFrames(n: number, ms: number): Promise<void> {
    return new Promise((done) => {
      let left = n;
      this.framesWanted++;
      const end = () => {
        this.framesWanted--;
        this.scene.onAfterRenderObservable.remove(obs);
        clearTimeout(timer);
        done();
      };
      const obs = this.scene.onAfterRenderObservable.add(() => void (--left <= 0 && end()));
      const timer = setTimeout(end, ms);
    });
  }

  /** Cliffs, city blocks, fence, forest or shore along the boundary (built with the map). */
  border: BorderVisuals | null = null;
  /** Client-only physics for ragdolls, debris and blood (built with the map). */
  private physics: EffectsWorld | null = null;
  readonly blood: BloodVisuals;
  /** Wrapped splats (blood, oil, goo, scorch), laid over what they land on (splatDecals.ts). */
  readonly splats: Splats;
  /** Burning patches' fires (patchFire.ts): their flames, smoke, embers and light. */
  fires!: PatchFires;
  /** Heat haze over fires, blasts and exhausts (Medium and High; heatHaze.ts). */
  heatHaze: HeatHaze | null = null;
  /** Short-lived lamps for shots and blasts (flashLights.ts; docs/LOOK.md, "Light from shots and blasts"). */
  flashLights!: FlashLights;
  /** Steady lamps for glowing surfaces (glowLights.ts; docs/LOOK.md, "Light from glowing surfaces"). */
  glowLights!: GlowLights;
  /** How hard each recently hit player was pushed (shots and blasts), for the ragdoll's throw. */
  private readonly pushes = new Map<number, { v: Vec3; t: number; f: number }>();
  private lastFrame = performance.now();
  /** `scale`: a chunk's own size (an instance of the unit debris box), which its shrinking away multiplies. */
  private debrisBodies: { mesh: Placed; body?: ReturnType<EffectsWorld['addBody']>; /** No body: a far chunk's arc (farChunks.ts). */ arc?: ChunkArc; born: number; shared?: boolean; scale?: number; life?: number; /** Drawn where it fell asleep. */ placed?: boolean }[] = [];
  /** The unit box every debris chunk is an instance of (one draw a pass however many lie about), white: each chunk's colour is its own. */
  /** Debris chunks: thin instances of one unit box, coloured each (debrisChunk). */
  private debrisBatch: ThinBatch | null = null;
  readonly impacts: ImpactVisuals;
  /** Squads that come in through a vent, hatch, burrow or breach (their NPCs get an entrance). */
  private entrances: Extract<MapEntity, { kind: 'encounter' }>[] = [];
  /** The guide for a held throw of the seat drawing now (made on its first throw; the first player's with the view). */
  get throwArc(): ThrowArc {
    return (this.seat.throwArc ??= new ThrowArc(this.scene, this.seat.index));
  }
  private corpses: Corpse[] = [];
  /** Players whose body is lying as a corpse and who haven't respawned yet. */
  private readonly lyingDead = new Set<number>();
  bodies: BodiesSetting = bodiesPreference();
  /** Bodies stay where they fall whatever the Bodies setting, and more of them (owner, 2026-11-11: Zombies' dead remain). The session sets it by mode. */
  keepBodies = false;

  /** Remember a push on a player (from a hit or a blast) so their ragdoll flies the right way if it kills them. */
  pushPlayer(slot: number, v: Vec3, max = 3.5): void {
    const now = performance.now();
    const old = this.pushes.get(slot);
    const keep = old && now - old.t < 250 ? old.v : { x: 0, y: 0, z: 0 };
    // Bursts stack, but bodies drop and slump rather than fly: cap the total (blasts allow more).
    const sum = { x: keep.x + v.x, y: keep.y + v.y, z: keep.z + v.z };
    const flat = Math.hypot(sum.x, sum.z);
    const k = flat > max ? max / flat : 1;
    this.pushes.set(slot, { v: { x: sum.x * k, y: Math.min(sum.y, max * 0.9), z: sum.z * k }, t: now, f: this.scene.getFrameId() });
    const anim = this.avatars.get(slot)?.anim;
    if (anim instanceof CreatureAnimator) anim.flinch();
  }

  /**
   * A round or blow landed on a player: their body flinches at the part hit
   * (head, torso, legs), harder for heavier hits, and a heavy hit plays the
   * hit reaction on the upper body (characterAnimator flinch).
   */
  flinchPlayer(slot: number, dir: Vec3, zone: number, strength: number): void {
    const a = this.avatars.get(slot);
    const anim = a?.anim;
    if (!a || !(anim instanceof CharacterAnimator)) return;
    const k = Math.min(1, strength / 2);
    anim.flinch(zone, dir, 0.45 + 0.55 * k, reduceFlashing());
    // The hit clip over the flinch only where it shows (as remote shots' recoil, SHOT_OVERLAY_REACH).
    const eye = this.worldEye(a.root.position);
    const near = !eye || Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) <= SHOT_OVERLAY_REACH;
    // Heavy hits (stopping power 0.6 and up: the Battle Rifle, revolvers, shotguns, snipers) play the hit clip.
    if (strength >= 1.3 && near) anim.trigger(zone === 1 ? 'hit_head' : 'hit');
  }

  /** The low-health warning's grey (lowHealth.ts): colour taken off the world's (`delta` ≤ 0), beside the sky's own part (skyGradeView.ts). */
  setGradeSaturation(delta: number): void {
    setMatchSaturation(this.scene, delta, !!this.dayCycle?.smooth);
  }

  cameraPosition(): Vec3 {
    const p = this.camera.position;
    return { x: p.x, y: p.y, z: p.z };
  }

  /**
   * A blast throws anyone near it, so the ones it kills fly up and away from
   * it with its force (shaped like the game's own throw, sim/impact.ts
   * blastThrow: out, and up harder from below).
   */
  blast(at: Vec3, radius: number): void {
    // Bigger blasts throw harder (a frag about 12 m/s at its heart, a big bomb 16).
    const force = Math.min(16, 6 + radius * 1.4);
    for (const [slot, a] of this.avatars) {
      const d = { x: a.root.position.x - at.x, y: a.root.position.y + 1 - at.y, z: a.root.position.z - at.z };
      const dist = Math.hypot(d.x, d.y, d.z);
      if (dist > radius * 1.5) continue;
      const speed = force * (1 - 0.6 * (dist / (radius * 1.5)));
      const flat = Math.hypot(d.x, d.z) || 1;
      const out = speed * 0.85;
      const up = speed * Math.max(0.5, 0.9 + 0.35 * (d.y / Math.max(0.3, dist)));
      this.pushPlayer(slot, { x: (d.x / flat) * out, y: up, z: (d.z / flat) * out }, force);
    }
  }

  /** Repulsion waves seen (tests, pictures, the flicker check). */
  forceWaves = 0;

  /**
   * The Repulsion Cannon's wave (the `wave` event): a shimmer of bent air rolling out along its cone (heatHaze.ts, wave
   * mode; Medium and High), dull dust kicked up where the cone runs over the floor, the grass bowed away, and anyone in
   * it (alive, so a kill flies the right way, or a body already down) shoved along it. Nothing bright: the wave is only
   * distortion and dust, so Reduce flashing needs nothing more of it.
   */
  forceWave(from: Vec3, dir: Vec3, range: number, angle = 40): void {
    this.forceWaves++;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    this.heatHaze?.wave(from, d, range, angle);
    const cos = Math.cos((angle / 2) * (Math.PI / 180));
    const inCone = (p: Vec3): number => {
      const v = { x: p.x - from.x, y: p.y - from.y, z: p.z - from.z };
      const dist = Math.hypot(v.x, v.y, v.z);
      if (dist > range || dist < 0.01) return 0;
      if ((v.x * d.x + v.y * d.y + v.z * d.z) / dist < cos) return 0;
      // Full strength up to 2 m, a third at its end (as the sim's coneBlast).
      return dist <= 2 ? 1 : 1 - (2 / 3) * ((dist - 2) / Math.max(0.1, range - 2));
    };
    const push = (k: number) => ({ x: d.x * 9 * k, y: 4 * k + d.y * 9 * k, z: d.z * 9 * k });
    for (const [slot, a] of this.avatars) {
      const k = inCone({ x: a.root.position.x, y: a.root.position.y + 1, z: a.root.position.z });
      if (k > 0) this.pushPlayer(slot, push(k), 9);
    }
    for (const m of this.movingRagdolls()) {
      const k = inCone({ x: m.a.root.position.x, y: m.a.root.position.y + 0.3, z: m.a.root.position.z });
      if (k > 0) m.body.shove(push(k));
    }
    // Dust off the floor where the cone meets it, rolling on along it (a fan of the blasts' own low dust: patchFire.ts
    // drift 'fan'), and the grass bowed as it passes.
    const flat = Math.hypot(d.x, d.z);
    if (flat < 0.2) return;
    const fwd = { x: d.x / flat, z: d.z / flat };
    const start = { x: from.x + fwd.x * 1.2, y: from.y, z: from.z + fwd.z * 1.2 };
    const down = this.physics?.raycast({ x: start.x, y: start.y + 0.3, z: start.z }, { x: 0, y: -1, z: 0 }, 3);
    if (!down) return;
    const ground = { x: start.x, y: start.y + 0.3 - down.dist, z: start.z };
    const s = this.surfaceUnder({ x: ground.x, y: ground.y + 0.2, z: ground.z });
    const dust = (s ? impactStyle(s).dust : null) ?? '#8a7f70';
    this.fires.drift(`wave${this.forceWaves}`, { kind: 'fan', at: ground, radius: 0.4, dir: fwd, angle, seconds: 1.1, count: 12, size: [0.6, 1.7], life: [1.1, 1.1], alpha: 0.38, color: dust, speed: range * 0.9 });
    for (let r = 2; r <= range; r += 2) this.environment?.materials.blast(from.x + d.x * r, from.z + d.z * r, 1 + r * 0.3, 0.6);
  }

  /** The Rewind Mine's moments (rewindMine.ts), and what hears its hand step (the session's sounds). */
  readonly rewinds: RewindFx;
  /** The Swarm Launcher's flames and trails (swarmFx.ts; `?perfoff=swarmlook`: none, its rockets as they were). */
  readonly swarmFx: SwarmFx | null = null;
  /** What an EMP draws: its burst, the ring at its muzzle, the halos over what it has switched off (empFx.ts). */
  readonly empFx: EmpFx;
  onRewindTick: ((at: Vec3, first: boolean) => void) | null = null;

  /** A Rewind Mine said how it ended (its `rewind` event): drawn there, and the mine itself gone from this frame on. */
  rewindWent(at: Vec3, trips: readonly { slot: number; from: Vec3; to: Vec3 }[], none: number, pop: boolean): void {
    // (Whoever went back has no shape of themselves near their own eyes; the other views have all three.)
    const own = (slot: number): { own?: number } => {
      const seat = this.seatOfSlot(slot);
      return seat < 0 ? {} : { own: this.seats.length > 1 ? hideMask(seat) : 0 };
    };
    this.rewinds.went(at, trips.map((t) => ({ from: t.from, to: t.to, ...own(t.slot) })), none, pop);
    for (const p of this.projectiles.values()) if (p.dial && Vector3.DistanceSquared(p.at, new Vector3(at.x, at.y, at.z)) < 0.09) p.node.setEnabled(false);
  }

  private readonly retakeRings = new Map<number, Mesh>();
  /** The ring seat `slot` must step out of before the flag at `at` can be theirs again (null: none); only their view has it. */
  retakeRing(slot: number, at: Vec3 | null, radius = 0): void {
    const was = this.retakeRings.get(slot);
    if (!at) {
      was?.dispose();
      this.retakeRings.delete(slot);
      return;
    }
    const ring = was ?? retakeRing(this.scene, radius, this.seats.length > 1 ? ownMask(Math.max(0, this.seatOfSlot(slot))) : DEFAULT_MASK);
    ring.position.set(at.x, at.y, at.z);
    this.retakeRings.set(slot, ring);
  }
  /** Slots with such a ring now (tests). */
  get retaking(): number[] {
    return [...this.retakeRings.keys()];
  }

  /** Gravity Inverters drawn going off (the flicker check's `inverter` moment counts them). */
  floatLifts = 0;
  /** Who a Gravity Inverter has in the air, by slot: since when and for how long (ms), for their roll (floatRoll). */
  private readonly floating = new Map<number, { born: number; ttl: number }>();

  /** Rolls a lifted body about its middle, a metre up, so the feet swing and it stays where it is. */
  private rollFloating(a: Avatar, slot: number, yaw: number, now: number): void {
    const f = this.floating.get(slot);
    if (!f) return;
    if (!a.alive) return void this.floating.delete(slot);
    const [x, z] = floatRoll(now - f.born, f.ttl, slot);
    a.root.rotation.x = x;
    a.root.rotation.z = z;
    if (now - f.born >= f.ttl) return void this.floating.delete(slot);
    // Where the roll takes the point a metre up its spine, taken back out of its place.
    const side = -Math.sin(z);
    const fore = Math.cos(z) * Math.sin(x);
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    a.root.position.addInPlaceFromFloats(-(side * c + fore * s), 1 - Math.cos(z) * Math.cos(x), -(fore * c - side * s));
  }

  /**
   * A Gravity Inverter went off at `at` (its `float` event): a soft amber square spreads over the ground from it to the
   * edge of what it lifts (a square of `float.across`), stones jump off the ground inside, and each lifted player in `slots` rolls a little
   * (floatRoll) in a faint amber column that follows them up and down for `ms` (eased in, faded out over its last 0.4 s). Shot (`pop`): a small ring and sparks, no column. Steady and dim either way: no flash,
   * nothing that flickers (Reduce flashing changes nothing here; the sparks are fewer with it).
   */
  floatLift(at: Vec3, slots: readonly number[], ms: number, pop = false): void {
    if (!pop) this.floatLifts++;
    const now = performance.now();
    // (1 m across outside at a scale of 1. Going off it is the square it lifts in, true to the map's axes: a torus of four sides, turned.)
    const ring = CreateTorus('floatRing', pop ? { diameter: 0.95, thickness: 0.05, tessellation: 40 } : { diameter: Math.SQRT2 - 0.07, thickness: 0.07, tessellation: 4 }, this.scene);
    if (!pop) ring.rotation.y = Math.PI / 4;
    ring.material = this.projMat('floatRingMat', FLOAT_AMBER, 0.9);
    ring.isPickable = false;
    ring.position.set(at.x, at.y + 0.04, at.z);
    const across = THROWABLE_DEFS.inverter.projectile.float!.across;
    const reach = pop ? 1.2 : across - 0.3;
    this.effects.push({
      mesh: ring,
      born: now,
      ttl: pop ? 350 : BURST_MS,
      // (Its material is the one kept for the scene: projMat; a fresh one without stream effects, freed with it.)
      shared: STREAM_FX,
      update: (f) => {
        const r = 0.3 + reach * Math.sqrt(f);
        ring.scaling.set(r, 1, r);
        ring.visibility = 0.55 * (1 - f);
      },
    });
    if (pop) {
      this.impacts.sparkBurst(at, reduceFlashing() ? 4 : 10, 3);
      return;
    }
    const stones = CreateIcoSphere('floatStones', { radius: 1, subdivisions: 1, flat: true }, this.scene);
    stones.material = this.projMat('inverterChunkMat', INVERTER_CHUNK);
    stones.isPickable = false;
    stones.alwaysSelectAsActiveMesh = true;
    const matrices = new Float32Array(16 * BURST_CHUNKS);
    stones.metadata = { castsNoShadow: true, matrices };
    stones.thinInstanceSetBuffer('matrix', matrices, 16, false);
    stones.position.set(at.x, at.y - 0.06, at.z);
    const seed = Math.round(Math.abs(at.x * 73 + at.z * 179) * 100) >>> 0;
    burstChunks(stones, seed, across, 0);
    this.effects.push({ mesh: stones, born: now, ttl: BURST_MS, shared: STREAM_FX, update: (f) => burstChunks(stones, seed, across, f) });
    for (const slot of slots) {
      this.floating.set(slot, { born: now, ttl: ms });
      const column = CreateCylinder('floatColumn', { diameter: 1.1, height: 2.3, tessellation: 20, cap: 0 }, this.scene);
      column.material = this.projMat('floatColumnMat', FLOAT_AMBER, 0.7);
      column.isPickable = false;
      column.setEnabled(false);
      const ttl = Math.max(200, ms);
      this.effects.push({
        mesh: column,
        born: now,
        ttl,
        shared: STREAM_FX,
        update: (f) => {
          const a = this.avatars.get(slot);
          // (Not drawn round your own first-person body: you see it on everyone else.)
          if (!a || a.hiddenSelf) return column.setEnabled(false);
          column.setEnabled(true);
          column.position.set(a.root.position.x, a.root.position.y + 1.05, a.root.position.z);
          const t = f * ttl;
          column.visibility = FLOAT_COLUMN_ALPHA * Math.min(1, t / 300) * Math.min(1, (ttl - t) / 400);
        },
      });
    }
  }

  /** Where a player's chest is drawn (for blood on kills). */
  chestOf(slot: number): Vec3 | null {
    const a = this.avatars.get(slot);
    if (!a) return null;
    return { x: a.root.position.x, y: a.root.position.y + 1.1, z: a.root.position.z };
  }

  /**
   * A fresh death becomes a dead body of the tier its place calls for (near or
   * in view: a full ragdoll; far: a cheap one; out of view: laid down), fitted
   * into the budget of awake ragdoll bodies: farther ragdolls drop a tier
   * first (ragdollBudget.ts). Every death ends up on the ground.
   */
  private startRagdoll(slot: number, a: Avatar, planes: readonly (readonly Plane[])[] | null): void {
    const root = a.anim?.skeletonRoot;
    if (!(a.anim instanceof CharacterAnimator) || !root || !this.physics) return;
    // Out of view in a crowd it was switched off and asleep; its body is there when you turn round (nothing would
    // switch a corpse on again: only its blood was seen).
    if (a.culled) {
      a.culled = false;
      a.root.setEnabled(true);
      a.anim.setDormant(false);
    }
    // Killed before its first pose (a crowd come into view is posed over a few frames), its model was still held hidden,
    // and nothing would show a fallen body again. It falls with its limbs in the death's own pose: it has none yet.
    const unposed = !!a.awaitingPose;
    if (unposed) {
      a.awaitingPose = false;
      a.anim.ch.root.setEnabled(true);
    }
    const push = this.pushes.get(slot);
    // A blast's push goes with every body it killed, however many frames later the body starts (PUSH_KEEP_MS).
    const died = a.diedAt ?? performance.now();
    const diedFrame = a.diedFrame ?? this.scene.getFrameId();
    const kept = !!push && (Math.abs(died - push.t) < PUSH_KEEP_MS || Math.abs(diedFrame - push.f) <= PUSH_KEEP_FRAMES);
    const fresh = kept ? push.v : { x: 0, y: 0, z: 0 };
    this.deathPush.set(slot, Math.round(Math.hypot(fresh.x, fresh.y, fresh.z) * 10) / 10);
    const v = { x: a.vel.x * 0.6 + fresh.x, y: 0.5 + fresh.y, z: a.vel.z * 0.6 + fresh.z };
    const p = a.root.position;
    const cam = this.worldEye(p);
    const dist = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0;
    const view = planes ?? this.worldPlanes();
    const seen = !view.length || inAnyView(view, p.x, p.y + 0.9, p.z, CULL_RADIUS);
    const moving = this.movingRagdolls();
    // Full physics for bodies near or big on screen (a scope makes far ones big), cheap for small ones in view.
    const fov = (this.scene.activeCamera as { fov?: number } | null)?.fov ?? DEFAULT_FOV;
    const fit = fitBudget(tierFor(dist, seen, governedShare(screenShare(dist, fov))), dist, moving.map((m) => ({ tier: m.body.tier, dist: m.dist, down: m.body.down, fresh: m.body.fresh })));
    for (const i of fit.drop) this.dropTier(moving[i]!.a);
    const tier = unposed && fit.tier === 'full' ? 'cheap' : fit.tier;
    this.ragdollTiers[tier]++;
    this.lastDeath = { slot, tier, dist: Math.round(dist * 10) / 10, seen };
    try {
      if (tier === 'posed') this.layDown(a, v, !seen);
      else {
        a.anim.ragdoll(tier === 'cheap' ? 'limp' : 'stop');
        a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, v, tier, facingOf(a));
      }
    } catch {
      a.ragdoll = undefined;
    }
  }

  /** The fresh deaths that may start their bodies this frame: the nearest RAGDOLL_BUDGET.startsPerFrame. */
  private deathsToStart(poses: readonly RemotePose[], flat2: (x: number, z: number) => number): Set<number> {
    const fresh: [number, number][] = [];
    for (const p of poses) {
      if (p.alive) continue;
      const a = this.avatars.get(p.slot);
      if (!a?.wasAlive || !(a.anim instanceof CharacterAnimator) || a.ragdoll) continue;
      fresh.push([p.slot, flat2(p.x, p.z)]);
    }
    if (fresh.length > RAGDOLL_BUDGET.startsPerFrame) fresh.sort((x, y) => x[1] - y[1]);
    return new Set(fresh.slice(0, RAGDOLL_BUDGET.startsPerFrame).map((f) => f[0]));
  }

  /** The last death's tier, distance from the camera and whether it was in view (tests). */
  lastDeath: { slot: number; tier: RagdollTier; dist: number; seen: boolean } | null = null;

  /** The push (m/s) each player's last body started with (tests: a blast's dead fly with it). */
  readonly deathPush = new Map<number, number>();

  /** Deaths so far by the tier they got (tests and the perf check read these). */
  readonly ragdollTiers: Record<RagdollTier, number> = { full: 0, cheap: 0, posed: 0 };

  /** Ragdolls still simulating, with their distance from the camera. */
  private movingRagdolls(): { a: Avatar; body: Ragdoll; dist: number }[] {
    const one = this.scene.activeCamera?.globalPosition;
    const many = this.seats.length > 1;
    const out: { a: Avatar; body: Ragdoll; dist: number }[] = [];
    const add = (a: Avatar) => {
      const r = a.ragdoll;
      if (!(r instanceof Ragdoll) || r.frozen) return;
      const p = a.root.position;
      const cam = many ? this.nearEye(p) : one;
      out.push({ a, body: r, dist: cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0 });
    };
    for (const a of this.avatars.values()) add(a);
    for (const c of this.corpses) add(c.a);
    return out;
  }

  /**
   * The nearest dead body along a ray whose ragdoll has come to rest (frozen), tested against a sphere at
   * its pelvis and one at its chest (it lies on the ground, so these cover most of it).
   */
  private restingBodyOnRay(from: Vec3, dir: Vec3, len: number): { a: Avatar; at: Vec3 } | null {
    let best: { a: Avatar; at: Vec3; t: number } | null = null as { a: Avatar; at: Vec3; t: number } | null;
    const test = (a: Avatar) => {
      const r = a.ragdoll;
      if (!(r instanceof Ragdoll) || !r.frozen || !(a.anim instanceof CharacterAnimator)) return;
      for (const name of ['pelvis', 'spine_02']) {
        const j = a.anim.ch.joints.get(name);
        if (!j) continue;
        const c = j.getAbsolutePosition();
        const t = (c.x - from.x) * dir.x + (c.y - from.y) * dir.y + (c.z - from.z) * dir.z;
        if (t < 0 || t > len + 0.4) continue;
        const px = from.x + dir.x * t - c.x, py = from.y + dir.y * t - c.y, pz = from.z + dir.z * t - c.z;
        if (px * px + py * py + pz * pz > 0.3 * 0.3) continue;
        if (!best || t < best.t) best = { a, at: { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, t };
      }
    };
    for (const c of this.corpses) test(c.a);
    for (const a of this.avatars.values()) test(a);
    return best ? { a: best.a, at: best.at } : null;
  }

  /** Thrown models that move on a skeleton (sheep grenades), for `placeFallen`. */
  private readonly skinnedThrown = new Set<TransformNode>();

  /** Each camera may leave out the fallen it can't see, and the sheep, by where they are now (fallenBodies.ts): after the physics, before the picture. */
  private placeFallen(): void {
    const cull = this.bodyCull;
    if (!cull) return;
    if (perfOn('corpsecull')) {
      const lay = (a: Avatar) => a.anim instanceof CharacterAnimator && layFallen(cull, a, a.anim.ch.joints.get('pelvis'));
      for (const c of this.corpses) lay(c.a);
      for (const a of this.fallingDead) lay(a);
    }
    if (perfOn('sheepbounds')) {
      for (const things of [this.skinnedThrown, this.pickupBatch?.skinned]) for (const m of things ?? []) if (!layThing(cull, m) && m.isDisposed()) things!.delete(m);
    }
  }

  /** A resting body hit again: a ragdoll from the pose it lies in, if the budget has room (else it stays as it is). */
  private rewake(a: Avatar, push: Vec3): boolean {
    const root = a.anim?.skeletonRoot;
    if (!(a.anim instanceof CharacterAnimator) || !root || !this.physics) return false;
    const p = a.root.position;
    const cam = this.worldEye(p);
    const dist = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 0;
    const moving = this.movingRagdolls();
    const fit = fitBudget(tierFor(dist, true), dist, moving.map((m) => ({ tier: m.body.tier, dist: m.dist, down: m.body.down, fresh: m.body.fresh })));
    if (fit.tier === 'posed') return false;
    for (const i of fit.drop) this.dropTier(moving[i]!.a);
    try {
      a.ragdoll?.dispose();
      a.anim.thawPose();
      a.anim.ragdoll(fit.tier === 'cheap' ? 'limp' : 'stop');
      a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, push, fit.tier, facingOf(a));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Past the budget: one lying on the ground stops where it lies; a full ragdoll still falling carries on as a cheap one
   * (same motion); a cheap one still falling is laid down on the ground under it (frozen as it was, it stood there dead).
   */
  private dropTier(a: Avatar): void {
    const r = a.ragdoll;
    const root = a.anim?.skeletonRoot;
    if (!(r instanceof Ragdoll) || !(a.anim instanceof CharacterAnimator)) return;
    if (r.down || !root || !this.physics) {
      r.lie();
      a.anim.freezePose();
      return;
    }
    const v = r.velocity;
    if (r.tier === 'cheap') {
      const at = r.letGo();
      // (From just over its hips down to the first ground: layDown looks from a metre over the root.)
      a.root.position.set(at.x, at.y - 0.9, at.z);
      this.layDown(a, v);
      return;
    }
    r.dispose();
    a.anim.ragdoll('limp');
    a.ragdoll = new Ragdoll(this.physics, a.anim.ch.joints, root, v, 'cheap', facingOf(a));
  }

  /**
   * Out of view: no simulation; the body lies on the ground along the hit, in the death's final pose. `unseen`: nobody
   * looks at it, so where something stands in its way it may lie to another side (turnFree).
   */
  private layDown(a: Avatar, v: Vec3, unseen = false): void {
    const anim = a.anim as CharacterAnimator;
    const p = a.root.position;
    const hit = this.physics?.raycast({ x: p.x, y: p.y + 1, z: p.z }, { x: 0, y: -1, z: 0 }, 60);
    if (hit) p.y = p.y + 1 - hit.dist;
    // The death falls backwards: face against the push, so the body lies along the way it was thrown.
    if (Math.hypot(v.x, v.z) > 0.3) a.root.rotation.y = Math.atan2(-v.x, -v.z);
    a.root.rotation.x = a.root.rotation.z = 0;
    if (unseen) this.turnFree(a, hit?.normal ?? null);
    if (hit) this.lieAlong(a, hit.normal);
    anim.lieDown();
    a.ragdoll = new PosedBody();
  }

  /**
   * A body laid down beside a wall or a crate went into it, legs sticking out (DEATH-POSE): it lies on the first side
   * where nothing stands as far as its hands reach: the way it was thrown, then to its left, its right, the other way
   * round. One short ray a side along the ground (`n`: its normal), four at most, once a death, most often one; no side
   * free: the way it was thrown.
   */
  private turnFree(a: Avatar, n: Vec3 | null): void {
    const p = a.root.position;
    const yaw = a.root.rotation.y;
    const reach = LIE_CLEAR * (a.root.scaling.y || 1);
    for (const turn of LIE_SIDES) {
      // (On its back, its head lies behind it.)
      const x = -Math.sin(yaw + turn), z = -Math.cos(yaw + turn);
      const rise = n && n.y > LIE_STEEPEST ? -(n.x * x + n.z * z) / n.y : 0;
      const len = Math.hypot(1, rise);
      if (this.physics?.raycast({ x: p.x, y: p.y + LIE_RAY_UP, z: p.z }, { x: x / len, y: rise / len, z: z / len }, reach * len)) continue;
      a.root.rotation.y = yaw + turn;
      return;
    }
  }

  /**
   * A body laid down on a slope lies along it (level, an arm or a leg went into the hillside: DEATH-POSE). Two rays, at
   * its head and its feet, once a death; `n` is the ground's normal where it fell. Only where both find ground near the
   * level it lies on, and the ground between them is that slope: at a ledge, a step or a wall it lies level.
   */
  private lieAlong(a: Avatar, n: Vec3): void {
    if (n.y > 0.9995 || n.y < LIE_STEEPEST) return;
    const p = a.root.position;
    const size = a.root.scaling.y || 1;
    const yaw = a.root.rotation.y;
    const s = Math.sin(yaw), c = Math.cos(yaw);
    // The ground under a point of the body, `z` metres ahead of its root (null: none within a metre up or down).
    const ground = (z: number): number | null => {
      const from = { x: p.x + s * z * size, y: p.y + 1, z: p.z + c * z * size };
      const hit = this.physics?.raycast(from, { x: 0, y: -1, z: 0 }, 2);
      return hit && hit.dist > 0.02 ? from.y - hit.dist : null;
    };
    const head = ground(LIE_HEAD);
    const feet = ground(LIE_FEET);
    if (head === null || feet === null) return;
    const rise = (feet - head) / ((LIE_FEET - LIE_HEAD) * size);
    const pitch = Math.atan(rise);
    if (Math.abs(pitch - Math.atan2(-(n.x * s + n.z * c), n.y)) > LIE_AGREE) return;
    a.root.rotation.x = -pitch;
    a.root.rotation.z = Math.asin(Math.max(-1, Math.min(1, -(n.x * c - n.z * s))));
    p.y = head - rise * LIE_HEAD * size;
  }

  /** Alive again in the same avatar: the ragdoll goes, the pose thaws and it stands upright (a body on a slope lay along it). */
  private standUp(a: Avatar): void {
    a.ragdoll?.dispose();
    a.ragdoll = undefined;
    a.root.rotation.x = a.root.rotation.z = 0;
    if (a.anim instanceof CharacterAnimator) a.anim.thawPose();
  }

  /** Dead bodies now: by tier, frozen, and physics bodies awake (the perf check reads these). */
  ragdollStats(): { full: number; cheap: number; posed: number; frozen: number; awakeBodies: number; pooled: number; deaths: Record<RagdollTier, number> } {
    const out = { full: 0, cheap: 0, posed: 0, frozen: 0, awakeBodies: 0, pooled: this.physics?.pooledOut ?? 0, deaths: { ...this.ragdollTiers } };
    const add = (a: Avatar) => {
      const r = a.ragdoll;
      if (!r) return;
      out[r.tier]++;
      if (r.frozen) out.frozen++;
      out.awakeBodies += r.bodies;
    };
    for (const a of this.avatars.values()) add(a);
    for (const c of this.corpses) add(c.a);
    return out;
  }

  /** Where a body that died without a ragdoll comes to rest: the first solid thing below it. */
  private startFall(x: number, y: number, z: number): { y: number; vy: number; ground: number } {
    const hit = this.physics?.raycast({ x, y: y + 0.3, z }, { x: 0, y: -1, z: 0 }, 200);
    return { y, vy: 0, ground: hit ? y + 0.3 - hit.dist : y };
  }

  private stepFall(a: Avatar, dt: number): void {
    const f = a.fall!;
    if (f.y <= f.ground) return;
    f.vy -= PLAYER.gravity * dt;
    f.y = Math.max(f.ground, f.y + f.vy * dt);
    a.root.position.y = f.y;
  }

  /** The fallen body becomes a corpse that outlives the player's respawn. */
  private toCorpse(slot: number, a: Avatar): void {
    this.avatars.delete(slot);
    this.maskAvatar(a, -1);
    this.atmosphere.shadowless.delete(a.root);
    this.lyingDead.add(slot);
    a.tag?.node.dispose(false, a.tag.node instanceof MeshClass);
    a.tag = undefined;
    a.aura?.setEnabled(false);
    this.asMade(a);
    a.jet?.setEnabled(false);
    a.trolley?.setEnabled(false);
    // The team leader's gold marker goes with the tag (it stayed up over the body: the avatar's own update, which hides
    // it, stops when the body is handed over), and so do the test hitbox shapes.
    a.crown?.setEnabled(false);
    a.hitbox?.hide();
    this.dropCanopy(a);
    a.flash?.setEnabled(false);
    a.flashRig?.hide();
    this.dropAvatarPair(a);
    // A corpse lies still: once settled its parts may join the static shadow cache again (shadowCache.ts clearNeverStill).
    clearNeverStill(a.root);
    this.corpses.push({ a, slot, born: performance.now() });
    while (this.corpses.length > (this.keepBodies ? MAX_CORPSES_KEPT : MAX_CORPSES)) this.retireAvatar(this.corpses.shift()!.a);
  }

  /**
   * Its figure as it was made: solid, in its own materials, without a power-up's colour or the spawn shield's blue. Only
   * the avatar's own update puts these on and takes them off, and that has ended for one that is handed over as a body
   * or put away, whose figure the pool gives to the next of its look.
   */
  private asMade(a: Avatar): void {
    if ((a.shown ?? 1) !== 1) this.showBody(a, 1);
    if (a.charGlow) this.glowBody(a, Color3.Black());
    a.charGlow = false;
  }

  /** A glow on its figure, and on the blended copies its materials have (seeThrough): right whichever it wears next. */
  private glowBody(a: Avatar, glow: Color3): void {
    if (!a.anim) return;
    // (A creature's own shine, its eyes, stays under the glow; one without a gun shares its materials and takes none.)
    const person = a.anim instanceof CharacterAnimator;
    for (const { material } of a.anim.ch.meshes) {
      if (!material || !('emissiveColor' in material)) continue;
      const own = solidOf(material);
      for (const m of [own, ghostOf(own)]) {
        if (!m) continue;
        if (person) setGlow(m as unknown as { emissiveColor: Color3 }, glow);
        else setCreatureGlow(m, glow);
      }
    }
  }

  /** How much of it is drawn, with all it holds and wears (1: solid). */
  private showBody(a: Avatar, shown: number): void {
    a.shown = shown;
    // A crowd's held guns are GPU instances, which can't fade on their own: hidden while see-through.
    for (const m of a.root.getChildMeshes()) {
      if (m.isAnInstance) m.isVisible = shown === 1;
      else {
        m.visibility = shown;
        // An opaque material (the characters' PBR: transparencyMode OPAQUE) ignores `visibility`: while see-through
        // the mesh wears a blended copy of it (one per material, kept), its own again once solid.
        seeThrough(m, shown < 1);
      }
    }
  }

  /** Ray test against the level's static shapes (null before the map is built): `box`, a level box; `surface`, a tree or a rock; neither, the ground. */
  raycastLevel(from: Vec3, dir: Vec3, maxDist: number): { dist: number; normal: Vec3; box?: unknown; surface?: unknown } | null {
    return this.physics?.raycast(from, dir, maxDist) ?? null;
  }

  /** Bodies currently lying in the level (for tests). */
  corpseCount(): number {
    return this.corpses.length;
  }

  /** Remove every body (a new round). */
  clearCorpses(): void {
    for (const c of this.corpses) this.retireAvatar(c.a);
    this.corpses = [];
    this.lyingDead.clear();
  }

  // ---------------------------------------------------------------- shots

  /** World position of your own gun's muzzle (the viewmodel), or null while it isn't shown. */
  localMuzzle(off = false): Vec3 | null {
    if (!this.viewmodel || !this.viewRoot.isEnabled(false)) return null;
    // (`off`: the second gun of a pair, when it is up; the same point on the mirrored gun.)
    const root = off && this.pairShown() ? this.viewRoot2! : this.viewRoot;
    root.computeWorldMatrix(true);
    const p = Vector3.TransformCoordinates(new Vector3(this.muzzleX, this.muzzleY, this.muzzleZ + 0.02), root.getWorldMatrix());
    return { x: p.x, y: p.y, z: p.z };
  }

  /** Whether the left arm of a pair has loaded (tests). */
  hasPairArm(): boolean {
    return !!this.fpArms2?.anim;
  }

  /** Whether the second gun of a pair is drawn in your left hand now. */
  pairShown(): boolean {
    return !!this.viewRoot2 && this.pairUp > 0 && !!this.viewmodel2 && this.viewmodel2.isEnabled(false) && this.viewRoot2.isEnabled(false);
  }

  /** World position of a remote player's muzzle, or null when their gun isn't drawn (or not yet in their hands). */
  muzzleOf(slot: number, off = false): Vec3 | null {
    const a = this.avatars.get(slot);
    // (`off`: the second gun of their pair, while it is in their hand; else the gun they held.)
    const m = off && a?.pair?.muzzle && a.pair.up > 0 ? a.pair.muzzle : firingMuzzle(a);
    if (!m || m.node.isDisposed() || !m.node.isEnabled(false)) return null;
    m.node.computeWorldMatrix(true);
    const p = Vector3.TransformCoordinates(m.local, m.node.getWorldMatrix());
    return { x: p.x, y: p.y, z: p.z };
  }

  /**
   * The muzzle an effect leaves, asked each frame it draws (muzzleAnchor.ts): yours (`local`) is the first-person
   * gun's, else your character's held gun in third person (`slot`, yours); anyone else's is their character's held
   * gun. Null when there's no gun to follow (a turret, a fence).
   * Split screen: "yours" is the gun of the seat that is current as this is called (or of `seat`), and stays that
   * seat's whichever seat is current when the effect is drawn.
   */
  muzzleAnchor(o: { local?: boolean; slot?: number; off?: boolean; seat?: number }): MuzzleAnchor | null {
    const slot = o.slot !== undefined && o.slot >= 0 ? o.slot : null;
    // Yours in third person: your drawn character's gun (not while it's hidden for first person, or scoped in).
    if (o.local) {
      const seat = (o.seat !== undefined ? this.seats[o.seat] : undefined) ?? this.seat;
      return () => (seat.gone ? null : this.withSeat(seat, () => this.localMuzzle(o.off))) ?? (slot === null || (this.avatars.get(slot)?.hiddenSelf ?? true) ? null : this.muzzleOf(slot, o.off));
    }
    return slot === null ? null : () => this.muzzleOf(slot, o.off);
  }

  /**
   * Split screen: the muzzle of the gun in seat `i`'s own hands as drawn (its first-person gun; null while none is
   * shown: third person, a seat's gun, dead), whichever seat is current.
   */
  seatMuzzle(i: number, off = false): Vec3 | null {
    const seat = this.seats[i];
    return seat && !seat.gone ? this.withSeat(seat, () => this.localMuzzle(off)) : null;
  }

  /**
   * Draw one round of a shot: it leaves the muzzle, flies to where the game
   * says it landed, and then the target reacts: blood on a body (strength by
   * damage, more on a head), or a hole, sparks and dust on a wall. Bodies
   * lying in the way take the hit too and are knocked about.
   */
  shotVisual(o: { eye: Vec3; muzzle: Vec3 | null; to: Vec3; color: string; victim: number | null; zone: number; strength: number; def?: WeaponDefinition; local?: boolean; slot?: number; speed?: number; time?: number; tracer?: boolean; land?: boolean; off?: boolean; round?: OwnRound; charge?: number }): void {
    if (o.def?.view.beam) {
      // A beam stays on the gun's muzzle while it shows, however you move (muzzleAnchor.ts); with no gun drawn it
      // starts just under the eye. Its far end stays where the shot landed.
      const anchor = this.muzzleAnchor(o);
      const from = anchor?.() ?? o.muzzle ?? { x: o.eye.x, y: o.eye.y - 0.08, z: o.eye.z };
      // Reduce flashing: a fast-firing beam (the Arc Caster, lasers) holds one steady beam instead of one per shot (not a
      // charge weapon's: its trace is calmed in addShot).
      // (Split screen: each local player's own beam is its own.)
      if (reduceFlashing() && o.def.fireIntervalTicks <= 15 && !o.def.charge) this.steadyArcs.hit(`beam:${o.local ? `${o.off ? 'me2' : 'me'}${this.seat.index || ''}` : `${o.slot ?? 'other'}${o.off ? ':2' : ''}`}`, [from, o.to], o.def.view.tracer, undefined, anchor);
      else this.addShot(o.def, from, o.to, o.color, undefined, anchor, o.charge);
      this.landOwn(o);
      return;
    }
    // Bullets fly at their real speed (and only tracer rounds draw); `land: false` when the server's impact will land it.
    // The round leaves the gun as drawn: yours in first person (the viewmodel's muzzle), your character's in third
    // person, anyone else's in their hands; its start settles on that muzzle once the frame has placed the guns
    // (ImpactVisuals.settleStarts). With no gun drawn it starts just under the eye.
    const anchor = this.muzzleAnchor(o);
    const from = o.muzzle ?? anchor?.() ?? { x: o.eye.x, y: o.eye.y - 0.1, z: o.eye.z };
    this.impacts.fire(from, o.to, o.color, o.land === false ? undefined : () => this.landOwn(o), o.local ? 1.5 : 0, { ...(o.speed ? { speed: o.speed } : {}), ...(o.tracer === false ? { tracer: false } : {}), start: anchor });
  }

  /**
   * A round lands as shotVisual drew it. Your own (`round`, ownRounds.ts): nothing when the match has already said it
   * went elsewhere, else its hole is kept with it for the match's word.
   */
  private landOwn(o: { eye: Vec3; to: Vec3; victim: number | null; zone: number; strength: number; round?: OwnRound; def?: WeaponDefinition }): void {
    if (o.round?.dropped) return;
    const hole = this.landRound(o);
    if (o.round) landed(o.round, hole);
  }

  /**
   * What happens where a round lands (see shotVisual): the hole it left, if any. A gun with an impact look of its own
   * (`view.impact`, the Weapon Manager's Ballistics choice) lands as that projectile look does (projectileLand), calm
   * under Reduce flashing as it is there; it leaves no hole for its round to keep.
   */
  landRound(o: { eye: Vec3; to: Vec3; victim: number | null; zone: number; strength: number; def?: WeaponDefinition }): HoleRef | null {
    const look = o.def?.view.impact;
    if (look) {
      this.projectileLand({ look, from: o.eye, to: o.to, victim: o.victim, ...(o.zone === SHIELD_ZONE ? { shield: true } : {}) });
      return null;
    }
    const d = { x: o.to.x - o.eye.x, y: o.to.y - o.eye.y, z: o.to.z - o.eye.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    // A corpse in the line of fire.
    const hit = this.physics?.raycastRagdoll(o.eye, dir, len);
    const owner = hit ? this.movingRagdolls().find((m) => m.body.owns(hit.body)) : undefined;
    const body = owner ? hit : null;
    if (body) {
      const at = { x: o.eye.x + dir.x * body.dist, y: o.eye.y + dir.y * body.dist, z: o.eye.z + dir.z * body.dist };
      body.body.applyImpulseAtPoint({ x: dir.x * 4 * o.strength, y: dir.y * 4 * o.strength + 0.4, z: dir.z * 4 * o.strength }, at, true);
      this.blood.hit(at, dir, o.strength, owner?.a.blood);
      // Its time to settle starts again from the hit (else a body hit late in its fall froze mid-tumble).
      owner?.body.kick();
    } else {
      // A body that has come to rest (its capsules went back to the pool) is a ragdoll again when hit.
      const rest = this.restingBodyOnRay(o.eye, dir, len);
      if (rest) {
        const push = { x: dir.x * 2.5 * o.strength, y: 0.6 + dir.y * 2.5 * o.strength, z: dir.z * 2.5 * o.strength };
        if (this.rewake(rest.a, push)) this.blood.hit(rest.at, dir, o.strength, rest.a.blood);
      }
    }
    if (o.victim !== null && o.zone === SHIELD_ZONE) {
      this.shieldStrike(o.victim, o.to, dir, o.strength);
      return null;
    }
    if (o.victim !== null) {
      this.bleed(o.victim, o.to, dir, o.zone === 1 ? o.strength * 1.8 : o.strength);
      this.accent(impactStyle('flesh').accent, o.to);
      return null;
    }
    // A round stopped by a pane (bulletproof glass, a pane about to break): a star crack and a few pale shards, no dust.
    const pane = this.scenario.glass.strike(o.eye, o.to);
    if (pane) {
      this.impacts.glassChips(pane.point, pane.normal, 4);
      return null;
    }
    // Reduce flashing: a third of the sparks, smaller and shorter-lived, and no bright strike accent on metal.
    const calm = reduceFlashing();
    // A block the scenario drives (a breakable target board, a mover's platform): its hole goes on the block (blockHoles.ts).
    const block = this.scenario.strikeBlock(o.eye, o.to);
    if (block) {
      const style = impactStyle(materialSurface(block.material ?? ''));
      const size = Math.min(1.6, 0.7 + o.strength * 0.4);
      this.impacts.wallImpact(block.point, block.normal, size, { ...style, hole: false, calm });
      const hole = style.hole !== false ? this.impacts.holeOn(block.body, block.local.point, block.local.normal, size, style.surface, blockMark(block.material, dir)) : null;
      if (!calm || style.sparks === 0) this.accent(style.accent, block.point, block.normal);
      return hole;
    }
    // A breakable prop (a crate, a barrel, any solid prop on an 'Everything breaks' map): its hole goes on the prop.
    const prop = strikeProp(this.propHoleTargets, o.eye, o.to);
    if (prop) {
      const style = impactStyle(prop.surface ?? 'concrete');
      const size = Math.min(1.6, 0.7 + o.strength * 0.4);
      this.impacts.wallImpact(prop.point, prop.normal, size, { ...style, hole: false, calm });
      const hole = style.hole !== false ? this.impacts.holeOnProp(prop.node, prop.local.point, prop.local.normal, size, prop.surface, prop.mark === null ? null : { row: prop.mark, dir }) : null;
      if (!calm || style.sparks === 0) this.accent(style.accent, prop.point, prop.normal);
      return hole;
    }
    const wall = this.impacts.surfaceHit(o.eye, o.to);
    if (wall) {
      // The surface type it hit (content/surface-types.json, the same one the server's ballistic class comes from;
      // drawn as content/vfx.json map.impacts says): metal sparks, bark and wood splinters, foliage leaves.
      const style = impactStyle(wall.surface ?? surfaceOfFace(wall.box, wall.normal, wall.point, this.surfaces));
      const hole = this.impacts.wallImpact(wall.point, wall.normal, Math.min(1.6, 0.7 + o.strength * 0.4), { ...style, calm }, marksOfFace(wall, dir, this.surfaces));
      if (!calm || style.sparks === 0) this.accent(style.accent, wall.point, wall.normal);
      return hole;
    }
    return null;
  }

  /**
   * A hit on a shield's face (docs/GUNPLAY_SPEC.md "Shields that block"), or on spawn protection (hitLook.ts): its
   * material's strike, no blood (a cowhide shield's as wood's, the rest metal's). Calm under Reduce flashing as any surface's.
   */
  private shieldStrike(victim: number, at: Vec3, dir: Vec3, strength: number): void {
    const calm = reduceFlashing();
    const code = this.avatars.get(victim)?.shieldCode;
    const style = impactStyle(code && weaponByCode(code)?.id === 'core.zulu_shield' ? 'wood' : 'metal');
    const back = { x: -dir.x, y: -dir.y, z: -dir.z };
    this.impacts.wallImpact(at, back, Math.min(1.2, 0.6 + strength * 0.3), { ...style, hole: false, calm });
    if (!calm || style.sparks === 0) this.accent(style.accent, at, back);
  }

  /**
   * A projectile with no blast of its own landed (protocol `land`; projectileLand.ts has each look's style): the Blaster
   * X-42's energy splash and scorch, a nail's or arrow's mark as a round of its weight, a slime's splat; on a body its
   * blood (`shield`: a strike instead) and hit puff. Calm under Reduce flashing (an unlit, dimmer, slower puff, fewer sparks). Returns what it drew
   * (tests and the flicker check): 'surface', 'body' or null.
   */
  projectileLand(o: { look: ProjectileVisual | undefined; from: Vec3; to: Vec3; victim: number | null; bounce?: boolean; shield?: boolean }): 'surface' | 'body' | null {
    const style = landStyle(o.look, reduceFlashing());
    if (!style) return null;
    this.landsDrawn++;
    const d = { x: o.to.x - o.from.x, y: o.to.y - o.from.y, z: o.to.z - o.from.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    if (o.victim !== null) {
      if (style.body.blood > 0) {
        if (o.shield) this.shieldStrike(o.victim, o.to, dir, style.body.blood);
        else this.bleed(o.victim, o.to, dir, style.body.blood);
      }
      const g = style.body.glow;
      if (g) this.impacts.puff(o.to, g.hex, g.size, g.life, g.rise, g.glow);
      return 'body';
    }
    const surface = style.surface;
    if ('round' in surface) {
      // A bounce only glances: no hole, a smaller mark.
      this.landRound({ eye: { x: o.to.x - dir.x * 0.6, y: o.to.y - dir.y * 0.6, z: o.to.z - dir.z * 0.6 }, to: { x: o.to.x + dir.x * 0.1, y: o.to.y + dir.y * 0.1, z: o.to.z + dir.z * 0.1 }, victim: null, zone: 0, strength: o.bounce ? surface.round * 0.5 : surface.round });
      return 'surface';
    }
    // Its own: find the face it struck (a little either side of where it stopped), else splash where it is.
    const eye = { x: o.to.x - dir.x * 0.6, y: o.to.y - dir.y * 0.6, z: o.to.z - dir.z * 0.6 };
    const wall = this.impacts.surfaceHit(eye, { x: o.to.x + dir.x * 0.1, y: o.to.y + dir.y * 0.1, z: o.to.z + dir.z * 0.1 });
    const at = wall?.point ?? o.to;
    const n = wall?.normal ?? { x: -dir.x, y: -dir.y, z: -dir.z };
    if (surface.sparks > 0 || (surface.scorch > 0 && wall && !o.bounce)) this.impacts.wallImpact(at, n, surface.scorch || 1, { sparks: surface.sparks, dust: null, dustSize: 0, hole: !!wall && !o.bounce && surface.scorch > 0 });
    const g = surface.glow;
    if (g) this.impacts.puff({ x: at.x + n.x * 0.06, y: at.y + n.y * 0.06, z: at.z + n.z * 0.06 }, g.hex, g.size, g.life, g.rise, g.glow);
    return 'surface';
  }

  /** Projectile landings drawn (tests, the flicker check). */
  landsDrawn = 0;
  /** Charge weapons' traces drawn (addShot; tests). */
  chargedTraces = 0;

  /** Whether a roof or the floor above covers `at` (straight up, within 40 m; the weather's and the indoor fill's test): a blast there rings in the room echo (sessionAudio). */
  roofOver(at: Vec3): boolean {
    return !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40);
  }

  /**
   * The room at `at` (audio/roomEcho.ts; null: not indoors): a level box straight overhead within 40 m (terrain and
   * trees' limbs aren't a roof) and walls on most of eight level sides within ROOM.reach. Nine ray casts; the
   * listener's room is probed four times a second, sounds' rooms through RoomCache.
   */
  roomShape(at: Vec3): RoomShape | null {
    const w = this.physics;
    return w ? probeRoom((from, dir, max) => w.raycast(from, dir, max), at, this.roomLook) : null;
  }

  /** The surface type a round from `from` landing at `to` struck in the level (null: nothing there, or a body). */
  surfaceStruck(from: Vec3, to: Vec3): Surface | null {
    const block = this.scenario.strikeBlock(from, to);
    if (block) return materialSurface(block.material ?? '');
    const prop = strikeProp(this.propHoleTargets, from, to);
    if (prop) return prop.surface;
    const wall = this.impacts.surfaceHit(from, to);
    return wall ? (wall.surface ?? surfaceOfFace(wall.box, wall.normal, wall.point, this.surfaces)) : null;
  }

  /**
   * The surface type under feet at `at` (footsteps; looked up from the map on this machine, nothing is sent): the first
   * level surface within a metre below, else null (in the air, or no map yet).
   */
  surfaceUnder(at: Vec3): Surface | null {
    const hit = this.physics?.raycast({ x: at.x, y: at.y + 0.4, z: at.z }, { x: 0, y: -1, z: 0 }, 1.4);
    if (!hit) return null;
    return hit.surface ?? surfaceOfFace(hit.box, hit.normal, at, this.surfaces);
  }

  /** The accent of a surface hit somewhere other than the level (a round going into water). */
  surfaceAccent(surface: Surface, at: Vec3): void {
    this.accent(impactStyle(surface).accent, at);
  }

  /** A minor effect near the camera (an impact's accent): skipped far away and when many effects are playing. */
  private accent(fx: FxRef | null, at: Vec3, up?: Vec3): void {
    if (!fx) return;
    const cam = this.worldEye(at);
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE) return;
    this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale, minor: true, ...(up ? { up: new Vector3(up.x, up.y, up.z) } : {}) });
  }

  /** `at` moved `by` metres toward the camera (an effect on a body: on its near side, not inside it). */
  towardCamera(at: Vec3, by: number): Vec3 {
    const cam = this.worldEye(at);
    if (!cam) return at;
    const d = Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z);
    if (d < by * 2) return at;
    const k = by / d;
    return { x: at.x + (cam.x - at.x) * k, y: at.y + (cam.y - at.y) * k, z: at.z + (cam.z - at.z) * k };
  }

  /**
   * A size for a burst at `at` that keeps it as big on screen as it is 3 m off (fxMap.ts farFxSize: 1 nearer, at most 4): a pickup's sparkle or a streak's burst seen across a room reads, and one beside you is no bigger.
   */
  farSize(at: Vec3): number {
    const cam = this.worldEye(at);
    if (!cam) return 1;
    return farFxSize(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z));
  }

  /** What a slot's character bleeds (its look's `blood`; null: the map's, or nobody drawn there). */
  bloodKind(slot: number): BloodKind | null {
    return this.avatars.get(slot)?.blood ?? null;
  }

  /** `slot` is hit at `at` and bleeds along `dir`: in every view but its own from its own eyes, where the mist and drops, half a metre off, were balls across the picture. */
  bleed(slot: number, at: Vec3, dir: Vec3, strength: number): void {
    this.blood.hit(at, dir, strength, this.bloodKind(slot), this.bloodMask(slot));
  }

  /** The views that draw `slot`'s blood: those that draw its body (all of them in third person and once it is dead). */
  private bloodMask(slot: number): number {
    const a = this.avatars.get(slot);
    if (this.seats.length > 1) return (a?.ownSeat ?? -1) >= 0 ? hideMask(a!.ownSeat!) : DEFAULT_MASK;
    return a?.hiddenSelf ? 0 : DEFAULT_MASK;
  }

  /** When each blood effect last played (performance.now ms), for Reduce flashing's one a second. */
  private readonly bloodFxAt = new Map<string, number>();
  /** Blood effects started (the `flashing` flow's `blood` moment reads it). */
  bloodFxPlayed = 0;

  /**
   * A blood kind's pack effect at a hit (content/vfx.json map.gameplay `blood.oil` sparks, `blood.spirit` wisp): minor
   * (dropped when many effects play, past the accents' range). Reduce flashing: smaller and dimmer, eased in, and at
   * most one of each a second (no crackle under a machine gun's stream).
   */
  private bloodFx(key: 'blood.oil' | 'blood.spirit', at: Vec3): void {
    const fx = gameplayFx(key);
    if (!fx) return;
    const cam = this.worldEye(at);
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE) return;
    const calm = reduceFlashing();
    const now = performance.now();
    if (now - (this.bloodFxAt.get(key) ?? -Infinity) < (calm ? 1000 : 60)) return;
    this.bloodFxAt.set(key, now);
    this.bloodFxPlayed++;
    const near = this.towardCamera(at, 0.3);
    // The wisp is soft (owner, 2026-11-18: white-grey, not a pure white burst): 0.45 of the pack's strength, eased in.
    const soft = key === 'blood.spirit' ? SPIRIT_GAIN : 1;
    this.vfx.play(fx.pack, fx.effect, new Vector3(near.x, near.y, near.z), { scale: fx.scale * (calm ? CALM_MOMENT.scale : 1), minor: true, ...(fx.tint ? { tint: fx.tint } : {}), ...(calm ? { gain: CALM_MOMENT.gain * soft, fadeIn: BLAST_FADE_IN } : soft < 1 ? { gain: soft, fadeIn: BLAST_FADE_IN } : {}) });
  }

  /** A moment of play's effect (content/vfx.json map.gameplay: `pickup.health`, `spawn`, `portal`, `pad`, `trap.shock`, `zipline` …). */
  playGameplayFx(key: string, at: Vec3, o: { size?: number; calmable?: boolean } = {}): boolean {
    // Stepping through a portal: the portal itself shuts and opens again (its own animation, not a flash).
    if (key === 'portal') return this.scenario.passedPortal(at);
    const fx = gameplayFx(key);
    if (!fx) return false;
    const cam = this.worldEye(at);
    if (cam && Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z) > ACCENT_RANGE * 2) return false;
    // A fight's moments (armour breaking, a heavy hit, a streak's burst: `calmable`) count against the full one-shot
    // budget, not the minor one impacts' accents fill in a firefight. Reduce flashing: they play smaller and dimmer,
    // easing in instead of popping (reduceFlashing.ts).
    const calm = !!o.calmable && reduceFlashing();
    return this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale * (o.size ?? 1) * (calm ? CALM_MOMENT.scale : 1), minor: !o.calmable, ...(fx.tint ? { tint: fx.tint } : {}), ...(calm ? { gain: CALM_MOMENT.gain, fadeIn: BLAST_FADE_IN } : {}) });
  }

  /**
   * A stylised hit from Binbun's Hit FX (godotVfx.ts; content/vfx.json map.weaponImpacts): `melee` on a body, else
   * where a round of `def` lands when that weapon has an impact of its own (the railgun). False when it has none or the pack isn't in.
   */
  hitFx(at: Vec3, kind: 'melee' | WeaponDefinition): boolean {
    const fx = kind === 'melee' ? meleeImpact(Math.random() < 0.5) : weaponImpact(kind);
    return !!fx && this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale: fx.scale });
  }

  /**
   * Whether the gun in this body's hands shows the match's word on a shot of `def` (its flash and the body's kick): a hand
   * gun only while it is the one they hold (fired, then swapped before the word came, the kick was drawn on the new gun). A
   * mounted gun (no slot of a hand's) that fires bullets is drawn on its gunner, as its tracer is; one that launches isn't.
   */
  holds(slot: number, def: WeaponDefinition): boolean {
    const a = this.avatars.get(slot);
    if (!a) return false;
    if (def.slot === 0) return def.kind !== 'projectile';
    return (a.weaponSlot > 0 ? weaponByCode(a.weaponSlot) : undefined)?.id === def.id;
  }

  /** A brief muzzle flash on a remote player's gun: the pack's flash for that weapon (muzzleFlash.ts), else the plain star. */
  remoteFlash(slot: number, def?: WeaponDefinition, alt = false, off = false, gated = false, together = false): void {
    const a = this.avatars.get(slot);
    if (!a || !firingMuzzle(a)) return;
    const barrel = alt ? def?.view.altShot : undefined;
    if (def && !barrel && noMuzzleFlash(def)) return;
    // A pair's second gun flashes at its own muzzle; with Reduce flashing on the pair shares one flash (PairFlashGate:
    // never both at once, never more often than one gun's rounds). `gated`: the caller's gate already chose (yours).
    const pair = !a.mounted && a.pair?.muzzle && a.pair.up > 0 ? a.pair : null;
    // (Their rounds come a snapshot at a time: the tick is this page's clock's, and both guns' rounds in one message
    // are `together`, so the flash takes turns between the guns.)
    if (pair && def && !gated && !pair.gate.allow({ tick: Math.round(performance.now() / (1000 / TICK_RATE)), gun: off ? 'left' : 'right', interval: def.fireIntervalTicks, paired: true, calm: reduceFlashing(), together })) {
      this.remotePairFlashes.skipped++;
      return;
    }
    if (pair) this.remotePairFlashes[off ? 'left' : 'right']++;
    const set: GunFx = off && pair ? pair : a;
    // A muzzle attachment's flash (game/attachments.ts): a flash hider's none, a suppressor's small; a brake's bigger
    // only with Reduce flashing off.
    const fm = def && !alt ? (attachmentModsFor(def, slot).flash ?? 1) : 1;
    if (fm <= 0) return;
    const mult = reduceFlashing() ? Math.min(1, fm) : fm;
    // Its light on the walls and faces round it (flashLights.ts), from the gun's muzzle.
    const from = firingMuzzle(set);
    // (A mounted gun's from a little inside its barrel: right at its wide mouth the light burnt the metal white.)
    const lamp = set.mounted ? { node: set.mounted.node, local: set.mounted.local.add(MOUNT_LIGHT_BACK) } : from;
    if (lamp) this.flashLights.muzzle(`p${slot}${set === a ? '' : 'b'}`, this.muzzleAt(lamp), Math.min(1, mult));
    // (The Swarm Launcher: a flame at each tube, no flash of its own.)
    if (this.swarmFx && !barrel && def?.id === SWARM_LAUNCHER && from) return this.swarmLeaves(from.node, from.local);
    const fx = barrel ? { id: barrel.flash.effect, scale: barrel.flash.scale ?? 0.2 } : def ? muzzleEffectFor(def) : null;
    if (barrel?.smoke && set.muzzle) {
      // The cloud hangs where they fired, rolling out along the barrel.
      set.muzzle.node.computeWorldMatrix(true);
      const m = set.muzzle.node.getWorldMatrix();
      const at = Vector3.TransformCoordinates(set.muzzle.local, m);
      const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
      this.muzzleSmoke(at, fwd, barrel.smoke);
      this.smokeClouds.remote++;
    }
    // The pack's flash only near the camera, on a few guns at a time (each rig is a dozen meshes);
    // further off, or in a crowd, the plain star does.
    const near = Vector3.DistanceSquared(a.root.position, this.nearEye(a.root.position)) < REMOTE_FLASH_RANGE * REMOTE_FLASH_RANGE;
    if (fx && near && MuzzleFlashRig.ready() && (set.flashRig || this.remoteRigs < MAX_REMOTE_RIGS)) {
      if (!set.flashRig) {
        set.flashRig = new MuzzleFlashRig(this.scene, `${a.root.name}_flashRig${set === a ? '' : '2'}`);
        this.remoteRigs++;
      }
      // A little bigger than your own: it's seen from further off. Reduce flashing: smaller and dimmer.
      const calm = reduceFlashing();
      if (set.flashRig.fire(fx.id, fx.scale * 1.25 * mult * (calm ? SAFE_MUZZLE.scale : 1), calm ? SAFE_MUZZLE.opacity : 1)) {
        this.placeRemoteFlash(set);
        return;
      }
    }
    set.flash ??= this.createFlash(`${a.root.name}${set === a ? '' : '_2'}`);
    set.flashUntil = performance.now() + 55;
    set.flashShown = false;
    set.flashWait = 0;
    kickFlash(set.flash, mult * (reduceFlashing() ? SAFE_MUZZLE.scale : 1), reduceFlashing() ? SAFE_MUZZLE.opacity : 1);
  }

  /** Other players' pairs' flashes (tests, the flicker check): drawn per gun, and left out by the shared flash's gate. */
  readonly remotePairFlashes = { right: 0, left: 0, skipped: 0 };

  /** Put a remote flash rig at the muzzle, pointing down the barrel. */
  /** A gun's muzzle in the world (its node's matrix as last drawn), for its flash's light. */
  private muzzleAt(m: { node: TransformNode; local: Vector3 }): Vector3 {
    return Vector3.TransformCoordinatesToRef(m.local, m.node.getWorldMatrix(), this.muzzleScratch);
  }
  private readonly muzzleScratch = new Vector3();

  private placeRemoteFlash(a: GunFx): void {
    const from = firingMuzzle(a);
    if (!a.flashRig || !from) return;
    from.node.computeWorldMatrix(true);
    const m = from.node.getWorldMatrix();
    const at = Vector3.TransformCoordinates(from.local, m);
    const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
    a.flashRig.root.position.copyFrom(at);
    a.flashRig.root.lookAt(at.add(fwd));
  }

  private createFlash(name: string): Mesh {
    return createStarFlash(this.scene, `${name}_flash`, 0.55);
  }

  /** Step the effects physics and everything riding on it. */
  private updateEffects(): void {
    const now = performance.now();
    // Physics steps at most 0.1 s; short-lived effects age by the clock, or in slow frames (a struggling
    // computer) they lived several times longer while hits kept coming, and the pile slowed frames further.
    const wall = Math.min(1, (now - this.lastFrame) / 1000);
    const dt = Math.min(0.1, wall);
    this.lastFrame = now;
    // The performance split (perfProbe.SYS): prop flames, effects, ragdolls; one boolean check each when off.
    const prof = perfProbe.on;
    let t = prof ? now : 0;
    const eyes = this.worldEyes();
    this.propFlames.want(eyes);
    if (prof) t = perfProbe.add(SYS.flames, t);
    {
      // Effects out of the camera's view are ranked after the fixtures in it (lastingFx.ts).
      // (Split screen: in any seat's view, ranked by the nearest seat's camera.)
      const planes = this.worldPlanes();
      this.lasting.update(eyes, planes.length ? (at, r) => inAnyView(planes, at.x, at.y, at.z, r) : undefined);
    }
    if (prof) t = perfProbe.add(SYS.fx, t);
    this.propFlames.show();
    if (prof) t = perfProbe.add(SYS.flames, t);
    if (this.vfx.count) {
      // The packs' toon smoke is lit like everything else: this sun, this sky.
      if (this.sunLight) this.vfx.setLight(this.sunLight.direction.clone(), this.sunLight.diffuse.scale(this.sunLight.intensity), (this.hemi?.diffuse ?? Color3.White()).scale((this.hemi?.intensity ?? 0.8) * 0.7));
      this.vfx.update(dt * 1000);
    }
    this.impacts.update(wall);
    if (prof) t = perfProbe.add(SYS.fx, t);
    for (const a of this.avatars.values()) if (a.fall && !a.ragdoll) this.stepFall(a, dt);
    for (const c of this.corpses) if (c.a.fall && !c.a.ragdoll) this.stepFall(c.a, dt);
    if (this.physics) {
      this.physics.step(dt);
      // A body that stops (it rested, or its time ran out) keeps its pose as it is, at no cost per frame.
      const settle = (a: Avatar) => {
        if (!a.ragdoll || a.ragdoll.frozen) return;
        if (prof) perfProbe.n[COUNT.ragdolls]!++;
        if (a.ragdoll.update() && a.anim instanceof CharacterAnimator) a.anim.freezePose();
      };
      for (const a of this.avatars.values()) settle(a);
      const one = this.camera.globalPosition;
      const many = this.seats.length > 1;
      this.corpses = this.corpses.filter((c) => {
        settle(c.a);
        // Crowds: bodies past the shadow reach cast none, like the living.
        const eye = many ? this.nearEye(c.a.root.position) : one;
        if (this.crowd && Math.hypot(c.a.root.position.x - eye.x, c.a.root.position.z - eye.z) > governed(CROWD_SHADOW_REACH, 0.4)) this.atmosphere.shadowless.add(c.a.root);
        else this.atmosphere.shadowless.delete(c.a.root);
        if (this.bodies !== 'fade' || this.keepBodies) return true;
        const age = (now - c.born) / 1000 - CORPSE_STAY;
        if (age <= 0) return true;
        if (age >= CORPSE_SINK) {
          this.retireAvatar(c.a);
          return false;
        }
        // Sink into the ground: the ragdoll lets go and the body slides down.
        if (c.a.ragdoll) {
          c.a.ragdoll.dispose();
          c.a.ragdoll = undefined;
          if (c.a.anim instanceof CharacterAnimator) c.a.anim.thawPose();
        }
        c.a.root.position.y -= dt * 0.5;
        return true;
      });
      // Far chunks: where they come down, a few rays a picture.
      this.chunkRays.update(this.physics, this.debrisBodies);
      this.debrisBodies = this.debrisBodies.filter((d) => {
        const age = (now - d.born) / 1000;
        const life = d.life ?? DEBRIS_LIFE;
        // One that sleeps lies where it was last put: most of them, and reading a place makes objects.
        if (d.arc && age <= life) d.arc.step(dt, this.physics!.gravity, d.mesh.position, (d.mesh.rotationQuaternion ??= new Quaternion()));
        const asleep = !d.body || d.body.isSleeping();
        const t = !d.body || (asleep && d.placed) ? null : d.body.translation();
        // The safety net: a chunk that got under the world anyway (it fell through it, or off its edge) goes.
        if (age > life || (t && this.physics!.belowWorld(t.y))) {
          d.mesh.dispose();
          if (d.body) this.physics!.remove(d.body);
          return false;
        }
        if (t) {
          const r = d.body!.rotation();
          d.mesh.position.set(t.x, t.y, t.z);
          (d.mesh.rotationQuaternion ??= new Quaternion()).set(r.x, r.y, r.z, r.w);
          d.placed = asleep;
        }
        if (age > life - 0.6) d.mesh.scaling.setAll((d.scale ?? 1) * Math.max(0.01, (life - age) / 0.6));
        return true;
      });
    }
    if (prof) t = perfProbe.add(SYS.ragdoll, t);
    this.blood.update(wall);
    this.fires.update(eyes);
    this.flashLights.update(eyes);
    this.glowLights.update(eyes);
    this.splats.update();
    this.blastMarks.update();
    if (prof) {
      perfProbe.add(SYS.fx, t);
      perfProbe.n[COUNT.lasting] = this.lasting.count;
      perfProbe.n[COUNT.effects] = this.vfx.count + this.effects.length;
    }
  }

  private dropCanopy(a: Avatar): void {
    if (a.canopy) releaseCanopy(this.scene, a.canopy.node, a.canopy.kind);
    a.canopy = undefined;
  }


  /** Your own canopy in first person (overhead, where looking up shows it); null packs it away. */
  updateLocalCanopy(pos: Vec3 | null, yaw: number, kind: number): void {
    if (this.localCanopy && (this.localCanopy.kind !== kind || !pos)) {
      releaseCanopy(this.scene, this.localCanopy.node, this.localCanopy.kind);
      this.localCanopy = undefined;
    }
    if (!pos || !kind) return;
    this.localCanopy ??= { node: createCanopy(this.scene, 'canopy_local', kind, this.canopySlot), kind };
    placeCanopy(this.localCanopy.node, pos, yaw, performance.now(), 0);
  }

  /** A jetpack flame (a glowing cone pointing down behind the shoulders). */
  /** The map's ziplines (riders' poses name one by index). */
  private ziplines: Zipline[] = [];
  /** The map's ladders: a body on one's rungs is drawn climbing it (ladderClips.ts). */
  private ladders: Ladder[] = [];

  /** Before a body's last place is taken over by this frame's: how fast it goes up or down, and the ladder it is on, as the host has it there (shared ladderAt). */
  private climbOf(a: Avatar, p: RemotePose, dt: number): void {
    if (!this.ladders.length) return;
    if (a.last && dt > 0) {
      const vy = (p.y - a.last.y) / dt;
      a.vy = Math.abs(p.y - a.last.y) > 4 ? 0 : (a.vy ?? 0) + (vy - (a.vy ?? 0)) * Math.min(1, dt * 12);
    }
    const l = p.alive && !p.grounded && p.zip === undefined && !p.chute ? ladderAt(this.ladders, p, !!a.climb) : null;
    const swims = !!l && this.liquids.length > 0 && !!liquidAt(this.liquids, { x: p.x, y: p.y + SWIM_DEPTH, z: p.z });
    a.climb = l && onLadder(l, p, a.vy ?? 0, swims, !!a.climb) ? { pos: l.pos, yaw: l.yaw, width: l.width, height: l.height, feet: { x: p.x, y: p.y, z: p.z }, vy: a.vy ?? 0, ...(p.scoped ? { aiming: true } : {}) } : undefined;
  }

  /**
   * A zipline trolley: a steel block with two grooved wheels riding the
   * cable and a T-bar hanging down to the rider's hands. Built at the origin
   * with the cable along +Z at y 0; `parent` places it.
   */
  private createTrolley(name: string, parent: TransformNode | null, y: number): TransformNode {
    const root = keepSplatsOff(new TransformNode(name, this.scene));
    root.parent = parent;
    root.position.y = y;
    const steel = glow(this.scene, 'trolleySteel', '#3a3f46', 0.15);
    const bright = glow(this.scene, 'trolleyBright', '#c9ccd0', 0.2);
    const part = (m: Mesh, x: number, py: number, z: number) => {
      m.parent = root;
      m.position.set(x, py, z);
      m.isPickable = false;
      return m;
    };
    part(CreateBox(`${name}_body`, { width: 0.07, height: 0.18, depth: 0.36 }, this.scene), 0.06, -0.02, 0).material = steel;
    for (const z of [-0.12, 0.12]) {
      const wheel = part(CreateCylinder(`${name}_wheel`, { diameter: 0.11, height: 0.05, tessellation: 12 }, this.scene), 0, 0.03, z);
      wheel.rotation.z = Math.PI / 2;
      wheel.material = bright;
    }
    const rod = part(CreateCylinder(`${name}_rod`, { diameter: 0.03, height: 0.3, tessellation: 6 }, this.scene), 0.06, -0.26, 0);
    rod.material = steel;
    const bar = part(CreateCylinder(`${name}_bar`, { diameter: 0.035, height: 0.5, tessellation: 6 }, this.scene), 0.06, -0.41, 0);
    bar.rotation.z = Math.PI / 2;
    bar.material = bright;
    return root;
  }

  /** Your own trolley in first person (overhead, where looking up shows it); null puts it away. */
  updateLocalTrolley(pos: Vec3 | null, zip: number | undefined, scale = 1): void {
    const line = zip !== undefined ? this.ziplines[zip] : undefined;
    if (!pos || !line) {
      this.localTrolley?.setEnabled(false);
      return;
    }
    this.localTrolley ??= this.createTrolley('trolley_local', null, 0);
    this.localTrolley.setEnabled(true);
    this.localTrolley.position.set(pos.x, pos.y + hangDepth(scale), pos.z);
    this.localTrolley.rotation.y = Math.atan2(line.dir.x, line.dir.z);
    this.localTrolley.rotation.x = -Math.asin(line.dir.y);
  }

  private createJetFlame(parent: TransformNode): Mesh {
    const flame = CreateCylinder('jetFlame', { diameterTop: 0.22, diameterBottom: 0.02, height: 0.8, tessellation: 10 }, this.scene);
    flame.parent = parent;
    flame.position.set(0, 0.75, -0.28);
    flame.material = glow(this.scene, 'jetFlameMat', '#ffa040');
    flame.isPickable = false;
    return flame;
  }

  /**
   * Under the surface of a liquid the view is hazed in its colour (the backdrop's haze comes back on the way out).
   * Reduce flashing: the haze comes and goes over a third of a second, so bobbing at the surface doesn't flicker the
   * whole screen between the two.
   */
  private updateUnderwater(): void {
    const l = this.liquids.length ? liquidAt(this.liquids, this.camera.position) : null;
    const kind = l?.liquid ?? null;
    if (kind !== this.underLiquid) {
      if (this.underLiquid === null && this.underHaze === 0) this.dryFog = { mode: this.scene.fogMode, color: this.scene.fogColor.clone(), density: this.scene.fogDensity };
      this.underLiquid = kind;
      if (kind) this.underLook = { color: Color3.FromHexString(LIQUID_LOOKS[kind].color).scale(0.6), density: kind === 'water' ? 0.09 : 0.5 };
    }
    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - (this.underAt || now)) / 1000));
    this.underAt = now;
    const want = kind ? 1 : 0;
    const was = this.underHaze;
    this.underHaze = reduceFlashing() ? ease(was, want, dt, 3) : want;
    if (this.underHaze === was && (want === was || !this.dryFog)) return;
    const dry = this.dryFog;
    const look = this.underLook;
    if (!dry || !look) return;
    const k = this.underHaze;
    if (k <= 0) {
      this.putFog(dry.mode, dry.color, dry.density, true);
      return;
    }
    // Exponential fog from the dry haze's colour and density to the liquid's (the dry fog's own mode may be none:
    // its density then counts from nothing).
    const dryDensity = dry.mode === 2 ? dry.density : 0;
    this.putFog(2, Color3.Lerp(dry.color, look.color, k), dryDensity + (look.density - dryDensity) * k);
  }

  /**
   * The current seat's haze: on the scene's fog with one seat, as ever; with more, kept for the seat and put over the
   * scene's fog only while its view is drawn (beforeSeatDrawn). `dry`: back to the scene's own fog.
   */
  private putFog(mode: number, color: Color3, density: number, dry = false): void {
    if (this.seats.length === 1) {
      this.scene.fogMode = mode;
      this.scene.fogColor = color;
      this.scene.fogDensity = density;
    } else this.seat.fog = dry ? null : { mode, color, density };
  }

  /** The current seat's haze gone at once, the scene's fog as it was without it (the number of seats is changing). */
  private dryFogNow(): void {
    const dry = this.smokeDryFog ?? (this.underHaze > 0 || this.underLiquid ? this.dryFog : null);
    if (dry && this.seats.length === 1) this.putFog(dry.mode, dry.color, dry.density, true);
    this.smokeSkyBack();
    this.seat.fog = null;
    this.seat.skyFade = null;
    this.smokeDryFog = null;
    this.smokeFog = 0;
    this.underHaze = 0;
    this.underLiquid = null;
  }


  private liquids: LiquidBox[] = [];
  /** What the map's rooms are made of (their echo: roomShape). */
  private roomLook: RoomLook | null = null;

  /** Place the view. `roll` is only ever set riding a vehicle (its gentle lean); on foot the view is always level. */
  /** How much nearer the seat in use draws things than its player's own field of view would (split screen's wide views: viewsProbe.ts viewZoom). */
  get viewZoom(): number {
    return this.seats.length > 1 ? viewZoom(this.viewAspect) : 1;
  }
  /** The shape (width over height) of the view of the seat in use. */
  get viewAspect(): number {
    return this.scene.getEngine().getAspectRatio(this.camera);
  }

  /** `behind`: on foot behind your own body, beside something or with room round the camera: where the picture starts (sim/thirdPerson.ts thirdPersonNear). */
  setCamera(eye: Vec3, yaw: number, pitch: number, fov: number, roll = 0, behind?: 'close' | 'open'): void {
    this.camera.position.set(eye.x + EYE_ASIDE.x, eye.y, eye.z + EYE_ASIDE.z);
    this.steadyEye.pos.set(eye.x, eye.y, eye.z);
    this.steadyEye.yaw = yaw;
    this.steadyEye.pitch = pitch;
    // The hit kick (hitKick.ts): presentation only, the aim stays where it is.
    if (this.hitKickState) {
      const k = kickAt(this.hitKickState, performance.now() / 1000);
      if (k.pitch === 0 && k.yaw === 0) this.hitKickState = null;
      yaw += k.yaw;
      pitch += k.pitch;
    }
    const shake = this.currentShake();
    if (shake > 0) {
      // Trauma squared: big blasts jolt, small ones barely tremble.
      const t = performance.now() / 1000;
      const k = shake * shake;
      poseCamera(this.camera, yaw + Math.sin(t * 47 + 1.3) * 0.035 * k, pitch - Math.sin(t * 61) * 0.035 * k, roll + Math.sin(t * 53 + 2.1) * 0.025 * k);
      this.camera.position.y += Math.sin(t * 71) * 0.06 * k;
    } else poseCamera(this.camera, yaw, pitch, roll);
    const split = this.seats.length > 1;
    // (Split screen: a view wider than 21:9 keeps that shape's side-to-side field of view; viewsProbe.ts viewFov.)
    this.camera.fov = split ? viewFov(fov, this.scene.getEngine().getAspectRatio(this.camera)) : fov;
    this.camera.minZ = behind ? thirdPersonNear(this.camera.fov, this.scene.getEngine().getAspectRatio(this.camera), behind === 'open') : NEAR;
    // Through a scope characters keep their full detail as far as they look as big as at the switch distance unzoomed.
    this.lodZoom = Math.tan(DEFAULT_FOV / 2) / Math.tan(fov / 2);
    // (Split screen: as the seat that magnifies most sees them.)
    setCharacterLodZoom(split ? Math.max(...this.seats.map((seat) => seat.lodZoom)) : this.lodZoom);
    // Props too (propLod.ts). On a shared screen they stay as the view budget has them: their reach is one for everybody.
    const before = propLodZoom();
    const scope = setPropLodZoom(split ? 1 : this.lodZoom);
    if (scope) {
      const ahead = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
      this.propBatches?.reachChanged(scope, propLodZoom() > before ? sightOf(ahead, this.camera.fov, this.scene.getEngine().getAspectRatio(this.camera)) : null);
    }
    this.updateUnderwater();
    this.updateSmokeFog();
    // The world's own work once a frame, with the first seat's camera.
    if (this.seat !== this.seats[0]) return;
    if (split) {
      const eyes = this.seats.map((seat) => seat.camera.position);
      this.foliage.update(eyes[0]!, eyes);
      this.environment?.setReach(this.budget.propReach);
      this.environment?.update(eyes[0]!, eyes);
    } else {
      this.foliage.update(this.camera.position);
      this.environment?.setReach(this.budget.propReach);
      this.environment?.update(this.camera.position);
    }
    this.updateEffects();
  }

  /**
   * The trees, rocks and plants of our own (environment/environmentVisuals.ts), the map's and those outside it. With shadows
   * the map's cast through static shadow-only batches (game/shadowCasters.ts; `?perfoff=smallcasters`: through the batches
   * they are drawn with, as before).
   */
  private wood(): EnvironmentVisuals {
    return (this.environment ??= new EnvironmentVisuals(this.scene, loadGraphicsQuality(), { shadowSets: perfOn('smallcasters') && loadGraphicsQuality() !== 'low' }));
  }

  // ---------------------------------------------------------------- viewmodel


  /** The hold the first-person hands take on `def`'s viewmodel: a long melee weapon's two-handed one (meleeView.ts), else its own. */
  private heldHold(def: WeaponDefinition): WeaponHold {
    // (A foregrip takes the support hand: game/attachments.ts holdWith; this seat's own pick, as its gun is drawn.)
    if (!isLongMelee(def)) return holdWith(def, def.view.hold, this.pickSlot);
    const v = this.viewmodels.get(def.id);
    const key = `${def.id} ${v?.tipZ ?? ''} ${v?.rearZ ?? ''} ${v?.edgeY ?? ''}`;
    let hold = this.fpHolds.get(key);
    if (!hold) this.fpHolds.set(key, (hold = firstPersonHold(def, v?.tipZ, v?.rearZ, v?.edgeY)));
    return hold;
  }

  setViewmodel(def: WeaponDefinition | undefined, clawed = false): void {
    this.seat.clawed = clawed;
    if (def?.id === this.viewWeapon) return;
    this.swingAt = null;
    this.viewWeapon = def?.id;
    const load = ++this.viewLoad;
    // Guns you've held are kept (hidden), so switching back is instant: building one each switch hitched the frame,
    // badly when scrolling through several.
    this.viewmodel?.setEnabled(false);
    this.viewmodel = undefined;
    if (!def) return;
    const carried = opticFor(def, this.pickSlot);
    // Its attachments (game/attachments.ts: your loadout's picks): a gun kept with others is built again.
    const att = attachmentSig(def, this.pickSlot);
    const show = (v: { node: TransformNode; muzzleX: number; muzzleZ: number; muzzleY: number; sightTop: number; stockZ: number; tipZ: number; rearZ: number; edgeY: boolean; optic: CarriedOptic | null }) => {
      ({ muzzleX: this.muzzleX, muzzleZ: this.muzzleZ, muzzleY: this.muzzleY, sightTop: this.sightTop, stockZ: this.stockZ } = v);
      this.viewOptic = v.optic;
      this.aimAt = null;
      v.node.setEnabled(true);
      this.viewmodel = v.node;
      this.fpArms?.anim?.gripExternal(v.node, this.heldHold(def), this.soloFor(def.id));
      if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(v.node, this.heldHold(def), this.soloFor(def.id));
    };
    const kept = this.viewmodels.get(def.id);
    if (kept && kept.optic?.id === carried?.id && (kept.att ?? '///') === att) return show(kept);
    // Kept with another optic (you picked another in your loadout): built again with this one.
    if (kept) this.dropViewmodel(def.id);
    // (A file that didn't come is asked for again later, while this is the gun you hold: retryLoad.ts. Drawn again after
    // another, it is asked for afresh.)
    const { seat } = this;
    void madeLater(() => this.models.instantiate(def.view.model, `view_${def.id}`), () => !seat.gone && seat.viewLoad === load).then(this.forSeat((node) => {
      if (!node) return;
      // (An earlier copy that comes in after a later one is of no use: it took the gun out of your hands.)
      if (this.seat.gone || (load !== this.viewLoad && this.viewmodels.has(def.id))) return node.dispose();
      // Measure before parenting, in the model's own space.
      const size = this.measureViewmodel(def, node);
      node.parent = this.viewRoot;
      // Draw on top of the world so the gun never clips into walls.
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      // The optic it carries, when that is built in code (opticHousing.ts): the housing and the glass with its mark.
      attachOptic(this.scene, node, def, true, carried, this.opticModels, this.atmosphere.quality);
      // Its attachments on it; a muzzle attachment moves the muzzle (the flash) to its front end.
      attachAttachments(node, def, true, attachmentsFor(def, this.pickSlot), this.opticModels);
      freeMagazineSoon(node, def.id, () => seat.gone || node.isDisposed() || this.scene.isDisposed);
      void attachPieces(node, def.id, true, piecesFor(def, this.pickSlot), this.opticModels);
      const v: KeptViewmodel = { node, ...size, optic: carried, att };
      // (A gun built for an optic you have since changed is not kept: the next setViewmodel builds it again.)
      if (this.viewmodels.has(def.id)) this.dropViewmodel(def.id);
      this.viewmodels.set(def.id, v);
      this.viewmodelPaths.set(def.id, def.view.model);
      node.setEnabled(false);
      if (load === this.viewLoad) show(v);
      void this.spentFor(def, node);
      // Medium and High: the sharper copy of the same model for your own hands, swapped in once it has loaded.
      const held = heldModel(def, this.heldTier);
      if (held) this.sharpenViewmodel(def, v, held);
      // Drawn from a stand-in: the right model comes the same way once its file is in, unless a sharper copy has by then.
      this.models.whenRight(node, () => !seat.gone && v.node === node && seat.viewmodels.get(def.id) === v, this.forSeat(() => this.sharpenViewmodel(def, v, def.view.model)));
    }));
  }

  /** A first-person gun's muzzle, sights and ends as its model has them (`node`: not placed yet). */
  private measureViewmodel(def: WeaponDefinition, node: TransformNode): ViewmodelSize {
    const { min, max } = node.getHierarchyBoundingVectors(true);
    // The muzzle as drawn (muzzlePoint.ts): the weapon's `muzzleAt`, else the middle of the model's front-most geometry.
    const at = muzzlePoint(node, def.view.muzzleAt, this.models.drawnAs(node) ?? def.view.model);
    return { muzzleX: at.x, muzzleZ: at.z + muzzleReach(def, this.pickSlot), muzzleY: at.y, sightTop: max.y, stockZ: min.z, tipZ: max.z, rearZ: min.z, edgeY: edgeAlongY(max.subtract(min)), standIn: !!this.models.drawnAs(node) };
  }

  /** The foam charges on the cannon in your hands (foamPucks.ts), each frame. */
  foamCharges(charges: number | null): void {
    if (this.viewmodel && this.viewWeapon === 'core.barrier_foam') showCharges(this.viewmodel, charges);
  }

  /** The ring before the muzzle of the EMP in your hands, at its charge (0 to 1), each frame. */
  empCharge(charge: number): void {
    const at = this.viewWeapon === 'core.emp' && getWeapon('core.emp').view.muzzleAt;
    if (this.viewmodel && at) this.empFx.muzzle(this.viewmodel, { x: at[0], y: at[1], z: at[2] }, charge, performance.now(), 1);
  }

  /**
   * An EMP burst at `at`, `r` metres wide: its ring on the ground under it (in the air where there is none that near),
   * and the time each thing it caught is off: `mounts` by their kind, `mines` by their projectile's id.
   */
  empBurst(at: Vec3, r: number, mounts: readonly { index: number; kind: string }[], mines: readonly number[]): void {
    const now = performance.now();
    const down = this.physics?.raycast({ x: at.x, y: at.y + 0.1, z: at.z }, { x: 0, y: -1, z: 0 }, r);
    this.empFx.burst({ x: at.x, y: down ? at.y + 0.1 - down.dist + 0.06 : at.y, z: at.z }, r, now);
    for (const m of mounts) this.empFx.times.hit(`m${m.index}`, mountOffSeconds(m.kind), now);
    for (const id of mines) {
      const p = this.projectiles.get(id);
      const kind = p && THROWABLES.find((k) => THROWABLE_DEFS[k].projectile.mine && THROWABLE_DEFS[k].projectile.visual === PROJECTILE_VISUALS[p.look]);
      if (!kind) continue;
      const seconds = mineOffSeconds(kind);
      this.empFx.times.hit(`p${id}`, seconds, now);
      // (It arms anew once the EMP's own time is up: until then it counts as moving still, so it draws as one not armed.)
      p.movedAt = p.armFrom = now + (seconds - (THROWABLE_DEFS[kind].projectile.mine?.armSeconds ?? 0)) * 1000;
    }
  }

  /** The copy of a gun for your own hands (docs/ARSENAL.md, "Texture tiers"): High's is Medium's under a device's texture cap (deviceBudget.ts). */
  get heldTier(): GraphicsQuality {
    return heldQuality(this.atmosphere.quality, currentCap());
  }


  /** A scope model of our own for a gun's optic (opticHousing.ts attachOptic: a kind's `scopeModel`). */
  private readonly opticModels: OpticModelLoader = (path) => this.models.instantiate(path, 'opticScope');

  /** The same on a gun in others' hands: with its lower level of detail, like the gun. */
  private async heldOpticModel(path: string): Promise<TransformNode> {
    const node = await this.opticModels(path);
    this.models.attachHeldLod(path, node);
    return node;
  }

  /** A gun piece (gunPieces.ts) for a gun in others' hands: with its own lower level of detail. */
  private async heldPieceModel(path: string): Promise<TransformNode> {
    const node = await this.opticModels(path);
    this.models.attachLods(path, 'opticScope', node);
    return node;
  }

  /**
   * Your own gun's fired look (view.spent: the grapple gun without its claw) for `ms`, then back to its loaded one.
   * The spent model is built in the loaded one's frame, so it hangs under the kept viewmodel as it is: the hands,
   * muzzle and bob carry over. Made once per kept copy (a sharper copy swapped in takes it along when disposed).
   */
  spendViewmodel(def: WeaponDefinition, ms: number): void {
    const v = this.viewmodels.get(def.id);
    const made = v && this.spentFor(def, v.node);
    if (!v || !made) return;
    const host = v.node;
    const shown = (fired: boolean, model: TransformNode) => {
      if (host.isDisposed() || model.isDisposed()) return;
      for (const m of host.getChildMeshes()) if (!m.isDescendantOf(model)) m.isVisible = !fired;
      model.setEnabled(fired);
      if (fired) this.spentShown = def.id;
    };
    const until = performance.now() + ms;
    this.spentUntil.set(host, until);
    void made.then(
      (model) => {
        shown(true, model);
        setTimeout(() => {
          if (this.spentUntil.get(host) === until) shown(false, model);
        }, Math.max(0, until - performance.now()));
      },
      () => undefined,
    );
  }

  /**
   * The spent model hung, hidden, under a kept viewmodel `host` (made when the gun is drawn, so the first shot swaps
   * at once), and the claw it fires loaded too. Null for a gun without `view.spent`.
   */
  private spentFor(def: WeaponDefinition, host: TransformNode): Promise<TransformNode> | null {
    const spent = def.view.spent;
    if (!spent) return null;
    let made = this.spentViews.get(host);
    if (made) return made;
    if (def.view.hookModel) void this.models.load(def.view.hookModel).catch(() => undefined);
    const quality = this.heldTier;
    const path = (quality !== 'low' && spent.held?.[quality]) || spent.model;
    made = this.models.instantiate(path, `view_${def.id}_spent`).then((node) => {
      if (host.isDisposed()) {
        node.dispose();
        throw new Error(`${def.id}: its viewmodel went before the spent model came in`);
      }
      node.parent = host;
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      node.setEnabled(false);
      return node;
    });
    made.catch(() => undefined);
    this.spentViews.set(host, made);
    host.onDisposeObservable.addOnce(() => {
      this.spentViews.delete(host);
      this.spentUntil.delete(host);
    });
    return made;
  }

  /** The last gun whose spent model was shown (tests). */
  spentShown: string | null = null;

  /** The spent model under each kept viewmodel (spendViewmodel), and until when it shows. */
  private readonly spentViews = new Map<TransformNode, Promise<TransformNode>>();
  private readonly spentUntil = new Map<TransformNode, number>();

  /**
   * Guns no longer carried (dropped, or the match changed hands) leave the kept first-person guns, and a sharper held
   * copy's maps leave the GPU with them: held copies at High are about 30 MB of video memory each, so only the guns
   * you carry keep theirs (docs/ARSENAL.md, "Texture tiers"). `carried`: weapon ids.
   */
  trimViewmodels(carried: ReadonlySet<string>): void {
    for (const id of [...this.viewmodels.keys()]) if (!carried.has(id) && id !== this.viewWeapon) this.dropViewmodel(id);
  }

  /** A kept first-person gun goes (with its second copy and its sharper maps). */
  private dropViewmodel(id: string): void {
    const v = this.viewmodels.get(id);
    if (!v) return;
    if (this.viewmodel === v.node) this.viewmodel = undefined;
    this.dropSecond(id);
    v.node.dispose();
    this.viewmodels.delete(id);
    const path = this.viewmodelPaths.get(id);
    this.viewmodelPaths.delete(id);
    const def = CORE_WEAPONS[id];
    // (The sharper copy's file goes with its last holder: another seat may hold the same gun.)
    if (path && def?.view.held && path !== def.view.model && !this.seats.some((seat) => !seat.gone && [...seat.viewmodelPaths.values()].includes(path))) this.models.release(path);
  }

  /**
   * Your optic choices changed (opticPrefs.ts, the loadout): kept first-person guns built with another optic go, and
   * the gun in hand is built again with the one you picked. Cheap when nothing changed (a version check).
   */
  refreshOptics(): void {
    if (this.viewOpticsSeen === opticsVersion()) return;
    this.viewOpticsSeen = opticsVersion();
    for (const [id, v] of [...this.viewmodels]) {
      const def = CORE_WEAPONS[id];
      if (!def || (opticFor(def, this.pickSlot)?.id === v.optic?.id && (v.att ?? '///') === attachmentSig(def, this.pickSlot))) continue;
      const shown = id === this.viewWeapon;
      this.dropViewmodel(id);
      if (shown) {
        this.viewWeapon = undefined;
        this.setViewmodel(def);
      }
    }
  }

  // ---------------------------------------------------------------- throw hold


  /**
   * Lining up a throw (G held) with `kind`, or null when not: the gun goes away and the throwable's model
   * (content/throwables.json `view`) comes up in both hands, held like a pistol's grip with the support hand round
   * it; let go and the same model flies off. Throwables drawn in code (no model) leave the gun in hand.
   */
  setThrowHold(kind: ThrowableKind | null): void {
    const path = kind ? throwableModel(kind, this.setLook) : null;
    if (this.throwHold?.kind === kind && this.throwHold?.path === path) return;
    if (this.throwHold) {
      this.throwHold.node?.setEnabled(false);
      this.throwHold = null;
      this.restoreGrip();
    }
    if (!kind || !path) return;
    const hold = { kind, path, node: null as TransformNode | null };
    this.throwHold = hold;
    void this.throwModel(path).then(this.forSeat((node) => {
      if (this.throwHold !== hold || !node) return;
      hold.node = node;
      node.setEnabled(true);
      this.viewmodel?.setEnabled(false);
      this.fpArms?.anim?.gripExternal(node, throwHoldOf(kind));
      if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, throwHoldOf(kind));
    }));
  }

  /** The model of the throwable in your hands now, or null (tests). */
  throwHoldShown(): string | null {
    return this.throwHold?.node?.isEnabled() ? this.throwHold.path : null;
  }

  private throwModel(path: string): Promise<TransformNode | null> {
    let p = this.throwModels.get(path);
    if (!p) {
      if (!this.throwRoot) {
        this.throwRoot = new TransformNode('throwRoot', this.scene);
        this.throwRoot.parent = this.camera;
        this.throwRoot.position.set(...THROW_HOLD_AT);
      }
      const root = this.throwRoot;
      const kept = this.throwModels;
      p = this.models.instantiate(path, `throwHold_${kept.size}`).then(
        (node) => {
          node.parent = root;
          // (The Ammo Box Kit's model is the full-size crate: in the hand it is a small one.)
          if (path === AMMO_BOX_MODEL) node.scaling.setAll(AMMO_BOX_KIT_HAND_SCALE);
          else if (path === throwableModel('rewind')) {
            node.scaling.setAll(DISC_HAND_SCALE);
            node.rotationQuaternion = null;
            node.rotation.x = DISC_HAND_LEAN;
          }
          // Drawn over the world like the gun, so it never clips into a wall in front of you.
          for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
          node.setEnabled(false);
          // A stand-in is let go once the right model is in: the next one lined up is that (the one in your hands is
          // thrown as it is).
          this.models.whenRight(node, () => !node.isDisposed(), () => {
            if (kept.get(path) !== p) return;
            kept.delete(path);
            if (this.seats.every((s) => s.throwHold?.node !== node)) node.dispose();
          });
          return node;
        },
        // (Forgotten, so the next one lined up asks again.)
        () => (kept.delete(path), null),
      );
      kept.set(path, p);
    }
    return p;
  }

  /** The hands back on the gun after a throw hold. */
  private restoreGrip(): void {
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : undefined;
    const node = def ? (this.viewmodel ?? null) : null;
    node?.setEnabled(true);
    this.fpArms?.anim?.gripExternal(node, def ? this.heldHold(def) : null, this.soloFor(def?.id));
    if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, def ? this.heldHold(def) : null, this.soloFor(def?.id));
  }

  /**
   * Swap a kept first-person gun for its sharper copy (view.held: the same mesh with bigger maps, docs/ARSENAL.md
   * "Texture tiers"): fetched only for the guns you hold, drawn the moment it is in; until then (or if it fails) the
   * copy everyone else sees stays in your hands. Same mesh, so the muzzle, sight and hold numbers carry over, but for a
   * gun drawn from a stand-in until now: its right model (`path`: that, or the sharper copy) is measured anew.
   */
  private sharpenViewmodel(def: WeaponDefinition, v: KeptViewmodel, path: string): void {
    // (Its magazine is cut before it is shown, a little each picture: magazinePart.ts.)
    const { seat: mine } = this;
    const ready = this.models.instantiate(path, `view_${def.id}_held`).then(async (node) => {
      node.setEnabled(false);
      // (Marked as in your hands before the wait: the shadows take what is new in the scene each picture for the world.)
      for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
      await cutMagazineAhead(node, def.id, () => mine.gone || node.isDisposed() || this.scene.isDisposed);
      node.setEnabled(true);
      return node;
    });
    void ready.then(
      this.forSeat((node) => {
        if (this.seat.gone || this.viewmodels.get(def.id) !== v || this.scene.isDisposed) return node.dispose();
        // The sharper file didn't come (what did is everyone's copy, or its stand-in): the gun in hand stays, and that
        // file is asked for again later.
        const { seat } = this;
        if (this.models.drawnAs(node)) {
          this.models.whenRight(node, () => !seat.gone && seat.viewmodels.get(def.id) === v, this.forSeat(() => this.sharpenViewmodel(def, v, path)));
          return node.dispose();
        }
        // (The sharper copy was quicker than everyone's: it stays.)
        if (path === def.view.model && !v.standIn) return node.dispose();
        if (v.standIn) Object.assign(v, this.measureViewmodel(def, node));
        for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
        attachOptic(this.scene, node, def, true, v.optic, this.opticModels, this.atmosphere.quality);
        attachAttachments(node, def, true, attachmentsFor(def, this.pickSlot), this.opticModels);
        freeMagazine(node, def.id);
        void attachPieces(node, def.id, true, piecesFor(def, this.pickSlot), this.opticModels);
        const old = v.node;
        // On or off by the old copy's own switch (not its parents': scoped or in third person the view's root is off).
        takeOverViewmodel(old, node);
        v.node = node;
        this.viewmodelPaths.set(def.id, path);
        void this.spentFor(def, node);
        if (this.viewmodel === old) {
          this.viewmodel = node;
          ({ muzzleX: this.muzzleX, muzzleZ: this.muzzleZ, muzzleY: this.muzzleY, sightTop: this.sightTop, stockZ: this.stockZ } = v);
          // Its optic's parts are the new copy's: found again with the aim's placement.
          this.aimAt = null;
          this.fpArms?.anim?.gripExternal(node, this.heldHold(def), this.soloFor(def.id));
          if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(node, this.heldHold(def), this.soloFor(def.id));
        }
        // (A second gun made from the old copy is made again from this one, so the two look alike.)
        this.dropSecond(def.id);
        old.dispose();
      }),
      () => undefined,
    );
  }

  /**
   * Show your own character's arms in first person, holding the viewmodel.
   * The arms hang from the camera at shoulder height; the gun keeps its
   * viewmodel placement (bob, recoil, reload dip) and the hands follow it by IK.
   */
  /** The match's weapon set (sim/weaponSets.ts), whose looks grenades wear in hands, in flight and as pickups. */
  private setLook: string | undefined;

  /** The match's weapon set (the session, on joining and when the host changes it): grenades drawn from now on wear its looks. */
  setWeaponSetLook(set: string | undefined): void {
    this.setLook = set;
  }

  setLocalLook(look: string | undefined): void {
    this.localLook = look;
    // Full body draws your own character instead: the arms are built only if first person falls back to them.
    if (this.fpMode === 'arms') this.buildFpArms();
  }

  /** First person: your whole character ('body') or arms only ('arms'); applies from the next frame. */
  setFirstPersonMode(mode: FirstPersonMode): void {
    this.fpMode = mode;
    if (mode === 'arms') this.buildFpArms();
  }

  get firstPersonMode(): FirstPersonMode {
    return this.fpMode;
  }

  /** Whether your own whole body is drawn in first person now (tests). */
  hasFirstPersonBody(): boolean {
    return !!this.fpBody;
  }

  /** The shield on your own body's left arm in full-body first person (tests): its weapon id, or null. */
  fpBodyShield(): string | null {
    const code = this.fpBody?.a.shieldCode;
    return (code && weaponByCode(code)?.id) || null;
  }

  /** Build your look's first-person arms (arms-only first person, and full body's fallback in a seat). */
  private buildFpArms(): void {
    const look = this.localLook;
    if (!look || this.fpArms?.look === look) return;
    this.fpArms?.anim?.dispose();
    this.fpArms?.root.dispose();
    const root = keepSplatsOff(new TransformNode('fpArms', this.scene));
    // On the camera, not under the gun's frame: the hands follow the gun as it is drawn (a glass's larger sight
    // picture included) at their own size, as your whole body's do; through a model's optic they are hidden.
    root.parent = this.camera;
    const arms = { look, anim: null as CharacterAnimator | null, root };
    this.fpArms = arms;
    const seat = this.seat;
    const wanted = () => !seat.gone && seat.fpArms === arms;
    void madeLater(() => this.characters.create({ look: armsLookFor(look), armsOnly: true }, 'fpArmsChar'), wanted).then(this.forSeat((ch) => {
      if (!ch) return;
      if (!wanted()) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      if (this.viewmodel && this.viewWeapon) arms.anim.gripExternal(this.viewmodel, this.heldHold(getWeapon(this.viewWeapon)), this.soloFor(this.viewWeapon));
    }));
  }

  /** Your own punches and kicks so far (tests). */
  readonly strikes = { punch: 0, kick: 0 };

  /**
   * Your own punch or kick (quick melee) in first person: for a punch the
   * gun dips aside and the arms throw a jab or a cross; for a kick the gun
   * dips and your boot comes up into view and snaps forward.
   */
  localStrike(kind: 'punch' | 'kick', jab: boolean): void {
    this.strikeMotion = { kind, t0: performance.now() };
    this.strikes[kind]++;
    if (kind === 'punch') this.fpArms?.anim?.trigger(jab ? 'jab' : 'melee');
    if (kind === 'punch') this.fpBody?.a.anim?.trigger(jab ? 'jab' : 'melee');
    if (kind === 'kick' && !this.boot) {
      const boot = CreateBox('fpBoot', { width: 0.13, height: 0.11, depth: 0.3 }, this.scene);
      const mat = new StandardMaterial('fpBootMat', this.scene);
      mat.diffuseColor = new Color3(0.16, 0.13, 0.11);
      mat.specularColor = new Color3(0.05, 0.05, 0.05);
      cloudReady(mat);
      boot.material = mat;
      boot.isPickable = false;
      boot.parent = this.camera;
      boot.renderingGroupId = this.viewRoot.getChildMeshes()[0]?.renderingGroupId ?? 0;
      boot.setEnabled(false);
      this.boot = boot;
    }
  }

  /** 0..1..0 over a strike: quick out, slower back. */
  private strikeAmount(now: number, seconds: number): number {
    const m = this.strikeMotion;
    if (!m) return 0;
    const t = (now - m.t0) / 1000 / seconds;
    if (t >= 1) return 0;
    return t < 0.3 ? Math.sin((t / 0.3) * (Math.PI / 2)) : Math.cos(((t - 0.3) / 0.7) * (Math.PI / 2));
  }

  /**
   * Recoil kick and muzzle flash for a predicted shot (`alt`: the second trigger). `gun`: which gun fired it and
   * when (dual wielding: `off` the second gun, `paired` a pair is in hand, `together` both fired on this `tick`),
   * so each gun of a pair kicks, flashes and throws its case by itself.
   */
  kick(def: WeaponDefinition, alt = false, slot?: number, gun?: { off: boolean; tick: number; paired: boolean; together?: boolean }): void {
    const barrel = alt ? def.view.altShot : undefined;
    // Reduce flashing: your own flash is smaller and dimmer (in the dark it was the brightest thing on screen).
    const calm = reduceFlashing();
    // Reduce flashing with a pair: the two guns share one flash, no brighter and no more often than one gun's
    // (pairView.ts PairFlashGate), asked once a round and kept for first and third person alike; the round whose flash
    // is left out still kicks, sounds and throws its case.
    let gateSays: boolean | undefined;
    const flashes = () => (gateSays ??= !gun || this.flashGate.allow({ tick: gun.tick, gun: gun.off ? 'left' : 'right', interval: def.fireIntervalTicks, paired: gun.paired, calm, together: !!gun.together }));
    // Third person: the flash is on your character's gun as drawn (followMuzzles keeps it there), as everyone sees it
    // (a pair's second gun's on the gun in your left hand).
    const thirdPerson = slot !== undefined && !this.viewRoot.isEnabled(false);
    // The first player's own swing or shot plays its clip on their character as they make it, once each, while that body
    // is drawn for somebody (avatarAction), as the match's word plays it on everyone else's: a swing the swing alone (its
    // word then plays nothing more, eventClip.ts); a gun's rounds, beams, what it launches and any second trigger, a thrown
    // spear's too, the shot; a grapple sends others no clip either, and a launcher on a mount isn't the gun in hand (holds).
    // Not tied to the flash below.
    // (Split screen: a further player's come with the match's word; here they would play twice.)
    if (slot !== undefined && this.seat.index === 0) {
      if (alt || def.kind === 'hitscan' || (def.kind === 'projectile' && def.slot !== 0)) this.avatarAction(slot, 'shoot');
      else if (isSwing(def)) this.avatarAction(slot, 'melee');
    }
    if (thirdPerson && (def.kind !== 'melee' || alt) && !def.view.beam) {
      const a = this.avatars.get(slot);
      if (a && firingMuzzle(a) && !a.hiddenSelf && (barrel || def.kind === 'melee' || flashes())) this.remoteFlash(slot, def, alt, !!gun?.off, true);
    }
    this.kickShot = !!barrel;
    // A muzzle attachment's flash (game/attachments.ts): a suppressor's small, a brake's bigger, a flash hider's none.
    // (A brake's bigger flash only with Reduce flashing off.)
    const fm = alt ? 1 : (attachmentModsFor(def).flash ?? 1);
    const size = calm ? SAFE_MUZZLE.scale * Math.min(1, fm) : fm;
    const opacity = calm ? SAFE_MUZZLE.opacity : 1;
    if (barrel) {
      // A melee weapon's own barrel (the Battle Axe's blunderbuss): a gun's kick, a big flash and a cloud of smoke.
      this.kickAmount = 1;
      const star = !this.flashRig.fire(barrel.flash.effect, (barrel.flash.scale ?? 0.2) * OWN_FLASH_SCALE * size, opacity);
      this.ownStar.shoot(performance.now(), 60, star);
      if (star) kickFlash(this.flash, 1.8 * size, opacity);
      const at = this.localMuzzle();
      if (at && barrel.smoke) {
        const m = this.viewRoot.getWorldMatrix();
        const fwd = Vector3.TransformNormal(new Vector3(0, 0, 1), m).normalize();
        this.muzzleSmoke(at, fwd, barrel.smoke);
        this.smokeClouds.local++;
      }
      return;
    }
    const rail = def.id === 'core.railgun';
    // Visual recoil (GUNPLAY_SPEC §29): the weapon's own kick strength when it has one; the camera's real climb is mechanical.
    const visual = gunplayOf(def).kick?.visual;
    const left = !!gun?.off && this.pairShown();
    if (isLongMelee(def) && !left) this.swingAt = performance.now();
    // The shield in hand by itself: its bash drives it out (shieldBash).
    if (def.offhand && def.kind === 'melee' && !alt) this.bashAt = performance.now();
    const amount = def.kind === 'melee' ? 0.9 : visual !== undefined ? Math.min(1, visual * 0.75) : rail || def.pellets > 1 || def.projectile ? 1 : 0.45;
    if (left) this.kickAmount2 = Math.min(1, this.kickAmount2 + amount);
    else this.kickAmount = Math.min(1, this.kickAmount + amount);
    if (rail) {
      // The rail slams back with a big blue-white flash.
      this.ownStar.shoot(performance.now(), 80, true);
      kickFlash(this.flash, 2 * size, opacity);
      return;
    }
    if (def.kind === 'melee' || def.view.beam) return;
    if (noMuzzleFlash(def)) {
      // (It kicks, and that's all: no flash, no light, for you or for the other players on the screen.)
    } else if (!flashes() || size <= 0) this.ownFlashes.skipped++;
    else {
      this.ownFlashes[left ? 'left' : 'right']++;
      // Its light (flashLights.ts): first person from your gun's muzzle (third person: remoteFlash's, above).
      // (Split screen: the other seats see it on your character's gun, as they see anyone's; its light is that one's.)
      const others = this.seats.length > 1 && slot !== undefined && !thirdPerson && this.seatOfSlot(slot) === this.seat.index && !!firingMuzzle(this.avatars.get(slot));
      if (others) this.remoteFlash(slot!, def, alt, !!gun?.off, true);
      else if (!thirdPerson) {
        const at = this.localMuzzle(left);
        if (at) this.flashLights.muzzle(`${left ? 'me2' : 'me'}${this.seat.index || ''}`, at, Math.min(1, size));
      }
      // (The Swarm Launcher: a flame at each tube, no flash of its own.)
      if (this.swarmFx && def.id === SWARM_LAUNCHER) {
        if (!others && !thirdPerson) this.swarmLeaves(this.viewRoot, new Vector3(this.muzzleX, this.muzzleY, this.muzzleZ), true);
        return;
      }
      const fx = muzzleEffectFor(def);
      const scale = (def.pellets > 1 || def.damage >= 60 ? 1.5 : def.damage < 15 ? 0.7 : 1) * size;
      if (left) {
        const star = !(fx && this.flashRig2!.fire(fx.id, fx.scale * OWN_FLASH_SCALE * size, opacity));
        this.ownStar2.shoot(performance.now(), 45, star);
        if (star) kickFlash(this.flash2!, scale, opacity);
      } else {
        const star = !(fx && this.flashRig.fire(fx.id, fx.scale * OWN_FLASH_SCALE * size, opacity));
        this.ownStar.shoot(performance.now(), 45, star);
        if (star) kickFlash(this.flash, scale, opacity);
      }
    }
    if (def.kind === 'hitscan' && def.ammo) {
      const size = def.pellets > 1 ? 1.6 : def.damage >= 60 ? 1.4 : 1;
      // Third person: out of your character's gun as drawn (a pair's second gun's for its rounds), out of its right side.
      const drawn = thirdPerson ? this.avatars.get(slot) : undefined;
      const fromGun = drawn && !drawn.hiddenSelf ? (gun?.off && drawn.pair?.muzzle && drawn.pair.up > 0 ? drawn.pair.muzzle : drawn.muzzle) : undefined;
      if (fromGun) this.ejectCasingFrom(fromGun, size, !!gun?.off);
      else if (!thirdPerson) this.ejectCasing(size, left);
    }
  }

  /**
   * Black-powder smoke: a cloud of grey-white puffs rolling out along the barrel from the
   * muzzle, thinning and rising as it hangs in the air. `amount` 1 is a blunderbuss.
   */
  muzzleSmoke(at: Vec3, dir: { x: number; y: number; z: number }, amount: number): void {
    const n = Math.round(7 * amount);
    for (let i = 0; i < n; i++) {
      const t = 0.1 + (i / n) * 0.9 * amount + Math.random() * 0.15;
      const j = () => (Math.random() - 0.5) * 0.18 * (1 + t);
      const p = { x: at.x + dir.x * t + j(), y: at.y + dir.y * t + j() * 0.6, z: at.z + dir.z * t + j() };
      const speed = (1 - i / n) * 2.6 + 0.4;
      this.impacts.puff(p, i % 3 === 0 ? '#bdb7ad' : '#dcd8d0', (0.45 + Math.random() * 0.35) * amount * (0.7 + t * 0.4), 1.6 + Math.random() * 1.4, 0.25 + Math.random() * 0.3, false, { x: dir.x * speed, y: dir.y * speed + 0.1, z: dir.z * speed });
    }
  }

  /**
   * A spent case flips out of the right side of your gun and rattles on the floor (`left`: out of the second gun
   * of a pair, to the left: its frame is the first gun's in a mirror, so each gun throws away from the other).
   */
  private ejectCasing(size: number, left = false): void {
    if (!this.physics || !this.viewmodel) return;
    const root = left && this.viewRoot2 ? this.viewRoot2 : this.viewRoot;
    this.ownCasings[casingSide(left ? 'left' : 'right') < 0 ? 'left' : 'right']++;
    root.computeWorldMatrix(true);
    const m = root.getWorldMatrix();
    this.throwCasing(Vector3.TransformCoordinates(new Vector3(0.04, 0.05, this.muzzleZ * 0.35), m), m, size);
  }

  /**
   * Third person: a spent case out of your character's gun as drawn, `muzzle` its gun and muzzle point (a pair's
   * second gun for its rounds): from its ejection port, a little behind the muzzle, out of the gun's right side. A
   * pair's guns are the same gun in either hand (not mirrored, as first person's are), so both throw to the right.
   */
  private ejectCasingFrom(muzzle: { node: TransformNode; local: Vector3 }, size: number, left: boolean): void {
    if (!this.physics || muzzle.node.isDisposed()) return;
    this.ownCasings[left ? 'left3p' : 'right3p']++;
    muzzle.node.computeWorldMatrix(true);
    const m = muzzle.node.getWorldMatrix();
    const at = Vector3.TransformCoordinates(new Vector3(muzzle.local.x + 0.02, muzzle.local.y, muzzle.local.z * 0.35), m);
    this.throwCasing(at, m, size);
  }

  /** A spent case thrown from `at` out of the right side of a gun whose frame is `m`, rattling on the floor. */
  private throwCasing(at: Vector3, m: Matrix, size: number): void {
    if (!this.physics) return;
    const right = Vector3.TransformNormal(new Vector3(1, 0, 0), m).normalize();
    const up = Vector3.TransformNormal(new Vector3(0, 1, 0), m).normalize();
    const back = Vector3.TransformNormal(new Vector3(0, 0, -1), m).normalize();
    const v = right.scale(2.2 + Math.random()).add(up.scale(1.6 + Math.random())).add(back.scale(0.6));
    // A thin instance of the one brass case (casingBatch): one mesh and one draw for every case lying about.
    const shell = this.casingBatch().add(new Vector3(size, size, size));
    shell.position.copyFrom(at);
    const body = this.physics.addBody({ kind: 'box', half: { x: 0.006 * size, y: 0.015 * size, z: 0.006 * size } }, at, { x: 0, y: 0, z: 0, w: 1 }, 'debris', { vel: v, spin: { x: Math.random() * 20, y: Math.random() * 20, z: 15 }, density: 2 });
    this.debrisBodies.push({ mesh: shell, body, born: performance.now(), shared: true });
    while (this.debrisBodies.filter((d) => d.shared).length > 40) {
      const i = this.debrisBodies.findIndex((d) => d.shared);
      const d = this.debrisBodies.splice(i, 1)[0]!;
      d.mesh.dispose();
      if (d.body) this.physics.remove(d.body);
    }
  }

  /** Whether the first gun `id` is held in one hand now (its pair's second gun is up). */
  private soloFor(id: string | undefined): boolean {
    return (this.pairSolo && !!id && id === this.pairWeapon) || (this.shieldWorn && !!id && !!getWeapon(id).withShield);
  }

  /** The second copy of a first-person gun goes (no longer carried, or its first copy changed). */
  private dropSecond(id: string): void {
    const second = this.viewmodels2.get(id);
    if (!second) return;
    this.viewmodels2.delete(id);
    if (second.node && this.viewmodel2 === second.node) this.viewmodel2 = undefined;
    second.node?.dispose();
  }

  /**
   * The second gun of a pair, each frame (before the first gun is placed): made on the first pair (the mirror, the
   * copy of the gun, the left arm, its flash), brought up over the pair's raise and put away when the pair ends
   * (the fire-mode key: one gun; a switch to another weapon; at once when the guns are hidden or you die). Returns
   * how far up it is, eased (0: no pair to draw).
   */
  private stepPair(dt: number, def: WeaponDefinition | undefined, pair: { raise: number; reload: number } | null, hidden: boolean): number {
    if (!this.viewRoot2 && !pair) return 0;
    if (!def || !this.viewmodel) {
      // Nothing in hand (dead, a seat's gun): the second gun is gone with the first.
      this.pairUp = 0;
      this.kickAmount2 = 0;
      this.flashGate.reset();
    }
    if (pair && def && this.viewmodel) {
      if (!this.viewRoot2) {
        this.pairRoot = new TransformNode('pairRoot', this.scene);
        this.pairRoot.parent = this.camera;
        this.pairRoot.scaling.x = MIRROR_X;
        // The second gun under the gun's lens as the first is (its arm, under the mirror, keeps its own size).
        this.pairLens = new TransformNode('pairLens', this.scene);
        this.pairLens.parent = this.pairRoot;
        this.viewRoot2 = keepSplatsOff(new TransformNode('viewRoot2', this.scene));
        this.viewRoot2.parent = this.pairLens;
        this.flashRig2 = new MuzzleFlashRig(this.scene, 'muzzleFlashRig2', { renderingGroupId: 1 });
        this.flashRig2.root.parent = this.viewRoot2;
        this.flash2 = createStarFlash(this.scene, 'muzzleFlash2', 0.32);
        this.flash2.renderingGroupId = 1;
        this.flash2.billboardMode = MeshClass.BILLBOARDMODE_NONE;
        this.flash2.parent = this.viewRoot2;
        this.flash2.setEnabled(false);
      }
      // The copy of the gun in hand, from the model the first is drawn with now (its sharper copy once that is in).
      const path = this.viewmodelPaths.get(def.id) ?? def.view.model;
      let second = this.viewmodels2.get(def.id);
      if (!second) {
        const made = { node: null as TransformNode | null, path };
        second = made;
        this.viewmodels2.set(def.id, made);
        const root = this.viewRoot2;
        void this.models.instantiate(path, `view2_${def.id}`).then(
          this.forSeat((node) => {
            if (this.seat.gone || this.viewmodels2.get(def.id) !== made || this.scene.isDisposed) return node.dispose();
            node.parent = root;
            for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
            attachOptic(this.scene, node, def, true, this.viewmodels.get(def.id)?.optic ?? opticFor(def, this.pickSlot), this.opticModels, this.atmosphere.quality);
            void attachPieces(node, def.id, true, piecesFor(def, this.pickSlot), this.opticModels);
            node.setEnabled(false);
            made.node = node;
          }),
          this.forSeat(() => void this.viewmodels2.delete(def.id)),
        );
      }
      if (second.node && this.viewmodel2 !== second.node) {
        this.viewmodel2?.setEnabled(false);
        this.viewmodel2 = second.node;
        second.node.setEnabled(true);
        this.pairWeapon = def.id;
        this.fpArms2?.anim?.gripExternal(second.node, def.view.hold, true);
      }
      this.buildFpArms2();
    }
    // It comes up once its copy is in (models load in real time), over the pair's raise; it goes down quicker.
    const on = !!pair && !!def && !!this.viewmodel2 && this.pairWeapon === def.id;
    this.pairUp = stepPairUp(this.pairUp, on, dt, pair?.raise ?? 0);
    const shown = this.pairUp > 0 && !hidden && !!def && !!this.viewmodel2;
    this.viewRoot2?.setEnabled(shown);
    if (this.pairUp === 0 && this.viewmodel2 && !on) {
      this.viewmodel2.setEnabled(false);
      this.viewmodel2 = undefined;
      this.pairWeapon = undefined;
      this.flashRig2?.hide();
      this.flash2?.setEnabled(false);
    }
    // The first gun in one hand while the second is up; both hands back on it after.
    const solo = this.pairUp > 0;
    if (solo !== this.pairSolo) {
      this.pairSolo = solo;
      if (def && this.viewmodel && !this.throwHold?.node) {
        this.fpArms?.anim?.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
        if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
      }
    }
    const arms2 = this.fpArms2;
    const armsOn = shown && this.opticBlend === 0;
    arms2?.root.setEnabled(armsOn);
    if (armsOn && arms2?.anim) arms2.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    return shown ? easeUp(this.pairUp) : 0;
  }

  /** The left arm of a pair: your look's first-person arms again, under the mirror, its right arm on the second gun. */
  private buildFpArms2(): void {
    const look = this.localLook;
    if (!look || !this.pairRoot || this.fpArms2?.look === look) return;
    this.fpArms2?.anim?.dispose();
    this.fpArms2?.root.dispose();
    const root = keepSplatsOff(new TransformNode('fpArms2', this.scene));
    root.parent = this.pairRoot;
    const arms = { look, anim: null as CharacterAnimator | null, root };
    this.fpArms2 = arms;
    const seat = this.seat;
    const wanted = () => !seat.gone && seat.fpArms2 === arms;
    void madeLater(() => this.characters.create({ look: armsLookFor(look), armsOnly: true }, 'fpArms2Char'), wanted).then(this.forSeat((ch) => {
      if (!ch) return;
      if (!wanted()) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      if (this.viewmodel2 && this.pairWeapon) arms.anim.gripExternal(this.viewmodel2, getWeapon(this.pairWeapon).view.hold, true);
    }));
  }

  /**
   * The shield arm each frame: its mirror and arm made on the first shield, its model (the sharper held copy where
   * there is one) swapped when the shield changes, up over its raise and down quickly when it goes. Returns how far
   * up it is (0: none drawn).
   */
  private stepShield(dt: number, sdef: WeaponDefinition | undefined, hidden: boolean): number {
    if (!sdef && !this.shieldRoot) return 0;
    if (sdef && !this.shieldRoot) {
      this.shieldRoot = new TransformNode('shieldRoot', this.scene);
      this.shieldRoot.parent = this.camera;
      this.shieldRoot.scaling.x = MIRROR_X;
      this.shieldView = new TransformNode('shieldView', this.scene);
      this.shieldView.parent = this.shieldRoot;
    }
    if (sdef && this.shieldModel?.id !== sdef.id) {
      this.shieldModel?.node?.dispose();
      const made = { id: sdef.id, node: null as TransformNode | null };
      this.shieldModel = made;
      this.shieldUp = 0;
      const view = this.shieldView!;
      const { seat } = this;
      const wanted = () => !seat.gone && seat.shieldModel === made && !this.scene.isDisposed;
      const make = () => this.models.instantiate(heldModel(sdef, this.heldTier) ?? sdef.view.model, `shield_${sdef.id}`);
      const put = this.forSeat((node: TransformNode) => {
        if (!wanted()) return node.dispose();
        const old = made.node;
        node.parent = view;
        scaleShieldModel(node, sdef, true);
        // Its inside as an inside (the models are textured alike both sides: the back read as the face, mirrored);
        // a shield turned round (`faceFlip`: the Zulu's stick side toward you) shows its own back instead.
        if (!sdef.view.faceFlip) addShieldInside(node, this.scene);
        for (const m of node.getChildMeshes()) m.renderingGroupId = 1;
        made.node = node;
        this.shieldStage = -1;
        this.fpArms3?.anim?.gripExternal(node, shieldHold(sdef.view.hold), true);
        old?.dispose();
        this.models.whenRight(node, wanted, () => void make().then(put, () => undefined));
      });
      void make().then(
        put,
        this.forSeat(() => {
          if (this.shieldModel === made) this.shieldModel = undefined;
        }),
      );
    }
    if (sdef) this.buildFpArms3();
    const node = this.shieldModel?.node ?? null;
    // Its wear (shieldWear.ts): redrawn as it passes a stage, from your own snapshot's `sw`.
    const stage = wearStageOf(this.shieldLeft);
    if (node && sdef && this.shieldModel?.id === sdef.id && stage !== this.shieldStage) {
      this.shieldStage = stage;
      drawShieldWear(node, stage, 1, this.scene, sdef);
    }
    const on = !!sdef && !!node && this.shieldModel?.id === sdef.id;
    this.shieldUp = stepPairUp(this.shieldUp, on, dt, sdef ? Math.max(0.05, sdef.raiseTicks / TICK_RATE) : 0);
    const shown = this.shieldUp > 0 && !hidden && !!node;
    this.shieldView?.setEnabled(shown);
    const armsOn = shown && this.opticBlend === 0;
    this.fpArms3?.root.setEnabled(armsOn);
    if (armsOn && this.fpArms3?.anim) this.fpArms3.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    if (!sdef && this.shieldUp === 0 && this.shieldModel) {
      this.shieldModel.node?.dispose();
      this.shieldModel = undefined;
      this.fpArms3?.anim?.gripExternal(null, null);
    }
    return shown ? easeUp(this.shieldUp) : 0;
  }

  /** The shield arm: your look's first-person arms again, under the shield's mirror, its right arm on the shield. */
  private buildFpArms3(): void {
    const look = this.localLook;
    if (!look || !this.shieldRoot || this.fpArms3?.look === look) return;
    this.fpArms3?.anim?.dispose();
    this.fpArms3?.root.dispose();
    const root = keepSplatsOff(new TransformNode('fpArms3', this.scene));
    root.parent = this.shieldRoot;
    const arms = { look, anim: null as CharacterAnimator | null, root };
    this.fpArms3 = arms;
    const seat = this.seat;
    const wanted = () => !seat.gone && seat.fpArms3 === arms;
    void madeLater(() => this.characters.create({ look: armsLookFor(look), armsOnly: true }, 'fpArms3Char'), wanted).then(this.forSeat((ch) => {
      if (!ch) return;
      if (!wanted()) return ch.dispose();
      fitFirstPersonArms(ch, root);
      for (const m of ch.meshes) {
        m.renderingGroupId = 1;
        m.receiveShadows = false;
      }
      arms.anim = new CharacterAnimator(this.scene, ch);
      const node = this.shieldModel?.node;
      if (node && this.shieldModel) arms.anim.gripExternal(node, shieldHold(getWeapon(this.shieldModel.id).view.hold), true);
    }));
  }

  /** Whether a shield is drawn on your left arm now (tests), and which. */
  shieldShown(): string | null {
    return this.shieldView && this.shieldUp > 0 && this.shieldView.isEnabled(false) && this.shieldModel?.node ? this.shieldModel.id : null;
  }

  /** Spent cases thrown from your own guns so far, by the side they went (tests). */
  readonly ownCasings = { right: 0, left: 0, right3p: 0, left3p: 0 };

  /** Work the gun in hand through its reload: its magazine and the off hand (null: nothing to draw). The gun's own place is the caller's. */
  private workReload(dt: number, def: WeaponDefinition, now: { run: ReloadRun; def: WeaponDefinition } | null): ReloadPose | null {
    const { seat } = this;
    const motion = seat.reloadMotion;
    if (seat.reloadOn !== this.viewmodel) {
      // Another gun in hand (or its sharper copy): the one put away is whole again.
      if (motion.active) {
        magazineOf(seat.reloadOn)?.move(0);
        carry(seat.reloadOn, null, [0, 0, 0]);
      }
      if (now === null) motion.clear();
      seat.reloadOn = this.viewmodel;
    }
    const was = motion.active;
    if (!was && !now) return null;
    const shape = reloadShape(now?.def ?? def);
    motion.step(dt, shape, now?.run ?? null);
    const p = motion.active ? motion.pose : null;
    const magazine = magazineOf(this.viewmodel);
    // (It goes where the hand goes.)
    if (p?.magOut && shape) magazine?.move(p.mag, p.hand[0] - shape.magazine[0], p.hand[2] - shape.magazine[2]);
    else magazine?.move(0);
    const grip = def.view.hold?.grip;
    carry(this.viewmodel, grip && p ? p.carry : null, grip && p ? [grip[0] + p.hand[0] + 0.012, grip[1] + p.hand[1] + 0.035, grip[2] + p.hand[2]] : [0, 0, 0]);
    const hand = p && p.away > 0 ? p : null;
    this.fpArms?.anim?.offHand(hand);
    if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.offHand(hand);
    return p;
  }

  /**
   * Position the viewmodel: offset, bob while moving, recoil, and dips for raising/reloading. `pair`: a pair is in
   * hand (dual wielding): the second gun's raise time (s) and how far into its own reload dip it is (0..1; `reload`
   * is then the first gun's own, each gun dipping out of view by itself).
   * `rounds` in the gun, and how far through a reload it is (`refill` 0..1, null: none): the Swarm Launcher's lights.
   */
  updateViewmodel(dt: number, o: { moving: boolean; raise: number; reload: number; hidden: boolean; ads?: number; speed?: number; pair?: { raise: number; reload: number } | null; braced?: boolean; shield?: string | null; shieldUp?: boolean; shieldLeft?: number; rounds?: number; refill?: number | null; reloadRun?: { run: ReloadRun; def: WeaponDefinition } | null }): void {
    // A bipod's legs down crouched or prone (game/attachments.ts).
    if (this.viewmodel) setBraced(this.viewmodel.getChildTransformNodes(true).find((n) => n.name.startsWith('attachments_')), !!o.braced);
    const def = this.viewWeapon ? getWeapon(this.viewWeapon) : undefined;
    // A shield in hand is on your left arm (the shield arm, below): the right hand's slot is empty.
    const free = !!def?.offhand;
    this.viewRoot.setEnabled(!o.hidden && !!def && !free);
    this.seat.claws.update(this.scene, this.viewWeapon, this.viewmodel, this.seat.clawed, !!this.fpBody);
    this.viewHidden = o.hidden || !def;
    // The second gun of a pair: up while the pair is in hand (not while a throwable is), away otherwise.
    const pair = def && o.pair && !this.throwHold?.node ? o.pair : null;
    const up = this.stepPair(dt, def, pair, o.hidden);
    // The shield arm: the shield in hand, or the one worn beside the blade in hand (sim/offhand.ts).
    const shieldDef = this.throwHold?.node ? undefined : free ? def : o.shield ? getWeapon(o.shield) : undefined;
    this.shieldLeft = o.shieldLeft;
    this.stepShield(dt, shieldDef, o.hidden);
    const worn = !!shieldDef && !o.hidden;
    if (worn !== this.shieldWorn) {
      // The blade in one hand while the shield is on the other arm; both hands back on it after.
      this.shieldWorn = worn;
      if (def && this.viewmodel && !this.throwHold?.node && !free) {
        this.fpArms?.anim?.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
        if (this.fpBody?.a.anim instanceof CharacterAnimator) this.fpBody.a.anim.gripExternal(this.viewmodel, this.heldHold(def), this.soloFor(def.id));
      }
    }
    // Full body: your own character's hands hold the gun instead of the arms.
    const arms = !o.hidden && !!def && !free && !this.fpBody && this.opticBlend === 0;
    this.fpArms?.root.setEnabled(arms);
    if (arms && this.fpArms?.anim) this.fpArms.anim.update(dt, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
    if (!def) {
      this.ownStar.none();
      this.ownStar2.none();
      return;
    }
    this.kickAmount = Math.max(0, this.kickAmount - dt * 6);
    // The bob keeps pace with how fast you're actually going (a wall stops it; a sprint quickens it).
    const pace = o.moving ? (o.speed === undefined ? 1 : Math.min(1.5, o.speed / PLAYER.runSpeed)) : 0;
    this.bobPhase += dt * 9 * pace;
    this.bobAmount += (Math.min(1, pace) - this.bobAmount) * Math.min(1, dt * 8);
    // (A pair has no sights.)
    const ads = up > 0 ? 0 : (o.ads ?? 0);
    // Through an optic the gun holds still on the eye: no bob or kick (the camera's recoil still moves the view).
    const still = 1 - this.opticBlend;
    // Aiming down the sights (sightPose.ts): a gun with a sight fit is turned and moved so the eye sits behind its own
    // drawn sights with the front sight on the aim; a gun with an optic brings its eyepiece onto the eye, its relief
    // in front of it (opticView.ts); a gun without usable sights comes to the centre with its top just under the eye
    // line. Each far enough forward that the stock stays out of view.
    if (!this.aimAt) {
      this.aimAt = aimPlacement(def, { sightTop: this.sightTop, stockZ: this.stockZ }, true, this.viewOptic);
      this.aimPicture = sightPicture(def, this.aimAt, this.viewOptic);
      this.aimClip = this.viewmodel?.getChildMeshes().find((m) => m.name === CLIP_NAME) ?? null;
    }
    // A sight window's clip (opticHousing.ts) is on once the gun is most of the way up.
    if (this.aimClip && !this.aimClip.isDisposed()) this.aimClip.setEnabled(ads > 0.7);
    const aim = blendPlacement(def, this.aimAt, ads);
    // A pair's guns sit wider and a little higher than the one gun's hip place: the middle of the screen stays clear and
    // the hands stay above the HUD's corner panels.
    const { x, y: y0, z } = up > 0 ? pairPlace(def.view.viewOffset, up) : aim;
    // The gun's lens draws it larger about the view axis: it keeps its height on screen (the hands below it stay in
    // view) and goes out to the right with its size, so it reads larger and less upright (gunLens.ts).
    // Claws, short beside a gun: in a split screen's wide view they keep their height on screen, not under its edge, and
    // tip down by as much, so the fist is seen from as high above as in a whole one, its claws not hidden behind it.
    const zoom = this.seat.clawed ? this.viewZoom : 1;
    const y = y0 / gunLens(def, ads) / zoom;
    const lower = zoom === 1 ? 0 : Math.atan2(-y0, z) - Math.atan2(-y, z);
    // One hand reloads a pair's gun: it dips out of view and comes back (pairView.ts), by itself.
    // One gun's reload is worked through its stages (reloadView.ts); a weapon without a grip to work it by dips as ever.
    const dip = pairReloadDip(o.reload);
    const worked = this.workReload(dt, def, up > 0 ? null : (o.reloadRun ?? null));
    const plain = worked || (o.reloadRun !== undefined && reloadShape(o.reloadRun?.def ?? def)) ? 0 : o.reload * (1 - up);
    const drop = plain * 0.08 + dip.drop * up + (worked?.drop ?? 0);
    const tip = plain * 0.6 + dip.pitch * up + (worked?.pitch ?? 0);
    const roll = plain * 0.4 + dip.roll * up + (worked?.roll ?? 0);
    // The sight picture: a gun with a glass, and a long gun's iron sights, are drawn larger about the view axis as the gun
    // comes up (optics.ts), and its bob
    // and kick are drawn that much smaller, so they move the window on screen as far as they did.
    // The gun's own lens (gunLens.ts): drawn larger about the view axis at the hip, as through a narrower lens than the
    // world's, easing back to the world's at full aim. The hands keep their size and hold it where it is drawn.
    this.gunLensNow = gunLens(def, ads);
    const picture = (1 + (this.aimPicture - 1) * ads * ads * (3 - 2 * ads)) * this.gunLensNow;
    if (this.opticBlend === 0) this.opticRoot.scaling.set(picture, picture, 1);
    const bob = (this.bobAmount * (1 - ads * 0.8) * still) / picture;
    // A melee weapon's barrel kicks like a heavy gun (back and up), not a swing.
    const melee = def.kind === 'melee' && !this.kickShot;
    const heavy = this.kickShot ? 2.6 : 1;
    const kick = (this.kickAmount * still) / picture;
    this.viewRoot.position.set(
      x + Math.sin(this.bobPhase) * 0.012 * bob - (worked?.inward ?? 0),
      y + Math.abs(Math.cos(this.bobPhase)) * 0.01 * bob - o.raise * 0.25 - drop,
      z - kick * (melee ? -0.25 : 0.06 * heavy) * (1 - ads * 0.5) - (worked?.back ?? 0),
    );
    this.viewRoot.rotation.set(aim.pitch - lower - kick * (melee ? -0.6 : 0.12 * heavy) + tip, aim.yaw + (melee ? kick * 0.5 : 0) + (worked?.yaw ?? 0), roll);
    // The Swarm Launcher's own shove and its four lights (swarmHeld.ts: a picture only).
    if (def.id === 'core.swarm' && up === 0 && perfOn('swarmlook')) this.seat.swarmHeld.step(dt, this.viewRoot, this.viewmodel, { rounds: o.rounds ?? def.magazine, magazine: def.magazine, done: o.refill ?? null, kick: this.kickAmount, share: (still / picture) * (1 - ads * 0.5), calm: reduceFlashing(), seen: !o.hidden, at: performance.now() });
    if (isLongMelee(def) && up === 0) {
      // A long melee weapon (meleeView.ts): placed by its grip so both hands show, raised at rest, swung on a pose
      // curve, drawn up from the shoulder. The walk's bob as any weapon's.
      const since = this.swingAt === null ? null : (performance.now() - this.swingAt) / 1000 / swingSeconds(def);
      if (since !== null && since >= 1) this.swingAt = null;
      const vm = this.viewmodels.get(def.id);
      const p = meleePlacement(def, { tipZ: vm?.tipZ, edgeY: vm?.edgeY, swing: since !== null && since < 1 ? since : null, raise: o.raise });
      this.viewRoot.position.set(
        p.x + Math.sin(this.bobPhase) * 0.012 * bob,
        p.y + Math.abs(Math.cos(this.bobPhase)) * 0.01 * bob,
        p.z,
      );
      this.viewRoot.rotation.set(p.pitch, p.yaw, p.roll);
    }
    // A punch or kick: the gun dips out of the way (aside for a punch) while the fist or boot comes in.
    const now = performance.now();
    const kicking = this.strikeMotion?.kind === 'kick';
    const strike = this.strikeAmount(now, kicking ? 0.5 : 0.36);
    if (strike > 0) {
      this.viewRoot.position.y -= strike * (kicking ? 0.1 : 0.14);
      this.viewRoot.position.x += strike * (kicking ? 0 : 0.06);
      this.viewRoot.rotation.z += strike * (kicking ? 0.1 : 0.45);
    } else if (this.strikeMotion && now - this.strikeMotion.t0 > 600) this.strikeMotion = null;
    if (this.boot) {
      this.boot.setEnabled(kicking && strike > 0);
      if (kicking && strike > 0) {
        // From below the view, up and forward, toes first.
        this.boot.position.set(0.12, -0.95 + strike * 0.55, 0.35 + strike * 0.6);
        this.boot.rotation.set(-0.5 + strike * 0.4, 0, 0);
      }
    }
    if (this.viewRoot2 && this.pairUp > 0) {
      // The second gun, worked out as a right-hand gun and drawn in the mirror: its own kick and reload dip, the
      // first gun's raise (a switch to the pair brings both up) and its own rise; the walk's sway goes the same way
      // on screen as the first gun's (so flipped here), its lift half a step later (the hands swing in turn).
      this.kickAmount2 = Math.max(0, this.kickAmount2 - dt * 6);
      const place = pairPlace(def.view.viewOffset, 1);
      const lens2 = gunLens(def, 0);
      this.pairLens?.scaling.set(lens2, lens2, 1);
      place.y /= lens2;
      const dip2 = pairReloadDip(pair?.reload ?? 0);
      const away = (1 - up) * PAIR_AWAY_DROP;
      this.viewRoot2.position.set(
        place.x - Math.sin(this.bobPhase) * 0.012 * bob,
        place.y + Math.abs(Math.sin(this.bobPhase)) * 0.01 * bob - o.raise * 0.25 - dip2.drop - away,
        place.z - this.kickAmount2 * 0.06,
      );
      this.viewRoot2.rotation.set(-this.kickAmount2 * 0.12 + dip2.pitch + (1 - up) * 0.5, 0, dip2.roll);
      if (strike > 0) {
        this.viewRoot2.position.y -= strike * (kicking ? 0.1 : 0.14);
        this.viewRoot2.position.x += strike * (kicking ? 0 : 0.06);
        this.viewRoot2.rotation.z += strike * (kicking ? 0.1 : 0.45);
      }
      const star2 = this.ownStar2.draws(now);
      this.flash2!.setEnabled(star2);
      this.flashRig2!.root.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + OWN_FLASH_AHEAD);
      this.flashRig2!.update();
      if (star2) this.flash2!.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + 0.08);
    } else this.ownStar2.none();
    if (this.shieldView && this.shieldUp > 0 && shieldDef) {
      // The shield on the left arm, worked out as a right-hand item and drawn in the mirror: the walk's sway the same
      // way on screen as the right hand's (so flipped here), its lift half a step later; it comes up over its raise.
      // In hand by itself a bash (its melee kick) drives it forward, as the right hand's weapon would be.
      // Raised on the second trigger (up and across in front, square on); a bash drives it out and in (shieldBash).
      this.shieldRaise = ease(this.shieldRaise, o.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
      const since = this.bashAt === null ? null : (performance.now() - this.bashAt) / 1000 / SHIELD_BASH_SECONDS;
      if (since !== null && since >= 1) this.bashAt = null;
      const bash = free && since !== null ? shieldBash(since) : undefined;
      // A blade's swing beside it: tucked down and out of the cut's way (shieldTuck), so the blade passes in front.
      const swing = !free && def && this.swingAt !== null && isLongMelee(def) ? (performance.now() - this.swingAt) / 1000 / swingSeconds(def) : null;
      const s = { ...shieldPlace(this.shieldTune?.offset ?? shieldDef.view.viewOffset, easeUp(this.shieldUp), easeUp(this.shieldRaise), bash, shieldTuck(swing)), ...this.shieldTune?.turn };
      this.shieldView.position.set(
        s.x - Math.sin(this.bobPhase) * 0.012 * bob,
        s.y + Math.abs(Math.sin(this.bobPhase)) * 0.01 * bob - (free ? o.raise * 0.25 : 0) - drop * (free ? 1 : 0),
        s.z,
      );
      this.shieldView.rotation.set(s.pitch, s.yaw, s.roll);
      if (strike > 0) {
        this.shieldView.position.y -= strike * (kicking ? 0.1 : 0.14);
        this.shieldView.rotation.z -= strike * (kicking ? 0.1 : 0.45);
      }
    }
    const star = this.ownStar.draws(performance.now());
    this.flash.setEnabled(star);
    this.flashRig.root.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + OWN_FLASH_AHEAD);
    this.flashRig.update();
    if (star) {
      this.flash.parent = this.viewRoot;
      this.flash.position.set(this.muzzleX, this.muzzleY, this.muzzleZ + 0.08);
    }
  }

  // ---------------------------------------------------------------- avatars

  /** Every view's eye and line of sight, for whom it aims at (`aimEyes`): once a picture. */
  private lookAlong(split: boolean): void {
    const active = this.scene.activeCamera;
    aimEyes.length = split ? this.seats.length : active ? 1 : 0;
    for (let i = 0; i < aimEyes.length; i++) {
      const camera = split ? this.seats[i]!.camera : active!;
      const e = (aimEyes[i] ??= { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 1 });
      const at = camera.globalPosition;
      const m = camera.getWorldMatrix().m;
      const k = Math.hypot(m[8]!, m[9]!, m[10]!) || 1;
      e.x = at.x;
      e.y = at.y;
      e.z = at.z;
      e.fx = m[8]! / k;
      e.fy = m[9]! / k;
      e.fz = m[10]! / k;
    }
  }

  /**
   * Update remote player and NPC avatars from interpolated poses. Each one is
   * a capsule until its character model has loaded, then an animated character.
   */
  updateAvatars(poses: readonly RemotePose[], localSlot: number, spec: (slot: number) => AvatarSpec, celebrate = false, allyColor: (slot: number) => string | null = () => null, seated: ReadonlySet<number> = new Set(), sitting: ReadonlyMap<number, { yaw: number; legDrop: number; straddle?: number }> = new Map()): void {
    const now = performance.now();
    // Split screen: every seat's own character (seat 0's is `localSlot`; the others' from setSeatSlots).
    const split = this.seats.length > 1;
    this.seatSlots[0] = localSlot;
    for (let i = 0; i < this.seats.length; i++) this.seats[i]!.canopySlot = i === 0 || this.seatSlots[i]! >= 0 ? this.seatSlots[i]! : 0;
    this.avatarFrame++;
    const seenBy = this.fightersSeen?.() ?? [];
    if (this.bodyCull) {
      this.bodyCull.clear();
      this.fallingDead.length = 0;
    }
    // Grass bending round the characters standing in it, yours too (environment/grassBend.ts; cosmetic, this machine only).
    const bend = grassBendIn(this.scene);
    if (bend?.treads) for (const p of poses) if (p.alive && p.grounded && !seated.has(p.slot)) bend.tread(p.x, p.z, treadRadius(p.stance));
    const crowd = poses.length > ANIM_LOD_CROWD;
    this.crowd = crowd;
    if (poses.length > this.mostPoses) this.mostPoses = poses.length;
    // Crowds draw characters' low-detail meshes sooner.
    setCharacterLodCrowd(crowd);
    // In view: in the camera's (split screen: in any seat's).
    const views = crowd ? this.worldPlanes() : null;
    const planes = views?.length ? views : null;
    // (Split screen: as the seat that magnifies most sees them.)
    const fov = split ? Math.min(...this.seats.map((seat) => seat.camera.fov)) : ((this.scene.activeCamera as { fov?: number } | null)?.fov ?? DEFAULT_FOV);
    // (With `?splitanim=1`, each body at the largest size it has on the screen in any seat's view: that seat's distance,
    // field of view and view height; animLod.ts seatsShare.)
    const seatViews: SeatEye[] | null = split && splitAnimOn() ? this.seats.map((seat) => ({ x: seat.camera.globalPosition.x, z: seat.camera.globalPosition.z, fov: seat.camera.fov, viewHeight: seat.camera.viewport.height })) : null;
    // Shadows: the nearest SHADOW_CHARACTERS live characters in view cast (squared distance of the last that does).
    // Distances are from the camera (split screen: from the nearest seat's).
    const eyes = split ? this.eyesNow() : null;
    const eye = eyes ? eyes[0] : this.scene.activeCamera?.globalPosition;
    this.lookAlong(split);
    const flat2 = (x: number, z: number): number => (eyes ? nearestFlat2(eyes, x, z) : eye ? (x - eye.x) ** 2 + (z - eye.z) ** 2 : 0);
    let shadowCut = Infinity;
    // The living characters in view, nearest first (squared distances): the shadow cut and the animation crowd rule's
    // ranks (animLod.ts crowdStep). One array kept from frame to frame.
    const near = this.nearInView;
    near.length = 0;
    // Split screen (the view budget, viewBudget.ts castersPerView): each seat's own nearest cast, not the screen's.
    const bySeat = eyes && perfOn('viewbudget') ? this.nearPoints : null;
    if (bySeat) bySeat.length = 0;
    if (eye) {
      for (const p of poses) {
        if ((split ? this.seatOfSlot(p.slot) >= 0 : p.slot === localSlot) || !p.alive) continue;
        if (planes && !inAnyView(planes, p.x, p.y + 0.9, p.z, CULL_RADIUS)) continue;
        near.push(flat2(p.x, p.z));
        bySeat?.push(p);
      }
      near.sort(byNumber);
      // (Fewer while the frame governor cuts: 6 at its full level; frameGovernor.ts.)
      const casting = governedShadowCharacters(SHADOW_CHARACTERS);
      if (near.length > casting) shadowCut = near[casting - 1]!;
      if (bySeat && eyes) seatShadowCuts(eyes, bySeat, governedShadowCharacters(this.budget.castersPerView), this.seatCuts, this.cutScratch);
    }
    const casts = (d2: number, x: number, z: number): boolean => (bySeat && eyes ? withinSeatCut(eyes, this.seatCuts, x, z) : d2 <= shadowCut);
    const crowdRule = crowd && near.length > CROWD_KEEP && perfOn('animcrowd') && perfOn('animlod4');
    // A crowd's shadows reach less far while the frame governor cuts (30 m, 18 m at its full level).
    const crowdShadowReach = governed(CROWD_SHADOW_REACH, 0.4);
    const seen = new Set<number>();
    let deathMs = 0;
    let deathsStarted = 0;
    // Fresh deaths start their bodies nearest first, RAGDOLL_BUDGET.startsPerFrame a frame at most (and DEATH_START_MS
    // of work): a blast that kills thirty spreads its starts over a few frames, the ones you see best first.
    // Last frames' going characters first: one back in the pool can be this frame's respawn.
    this.retiring.run();
    const starting = this.deathsToStart(poses, flat2);
    // After a lost context came back: every few frames, whose body can be drawn again (contextRestored).
    if ((this.restoringSince !== null || this.bodiesWaiting) && this.avatarFrame % 10 === 0) this.checkRebuilt();
    for (const p of poses) {
      // Split screen: a seat's own living character is drawn as anyone's is, for the other seats' views, on a layer bit
      // its own seat's camera leaves out (maskSeats, before the frame is drawn); its own view has the arms and the gun.
      // (Dead, it lies there for every view, its own included.)
      const mine = split && p.alive ? this.seatOfSlot(p.slot) : -1;
      if (split) {
        const own = this.avatars.get(p.slot);
        if (own) own.ownSeat = mine;
        if (mine >= 0) {
          this.withSeat(this.seats[mine]!, () => {
            if (this.fpBody) this.dropFpBody();
            this.buildFpArms();
          });
        }
      }
      if (!split && p.slot === localSlot) {
        // Your own body in first person: kept loaded but not drawn (and not animated), so switching to
        // third person shows your character at once instead of a capsule while the model loads.
        if (!p.alive) continue;
        seen.add(p.slot);
        const want = spec(p.slot);
        const key = JSON.stringify(want);
        let a = this.avatars.get(p.slot);
        if (a && a.specKey !== key) {
          this.disposeAvatar(a);
          a = undefined;
        }
        if (!a) this.avatars.set(p.slot, (a = this.createAvatar(p.slot, want, key)));
        a.hiddenSelf = true;
        a.heldAction = undefined;
        a.wasAlive = true;
        // Full-body first person (from your own eyes; in a vehicle its view keeps the arms): your own character,
        // seen from its eyes, holding the gun.
        // (A character whose hat or cape would fill the view from its own eyes keeps the arms: its look's whole.body.)
        // (And while a shield is worn on the left arm: the shield arm is drawn with the arms.)
        const bodyOk = (!want.look || getLook(want.look).whole?.body !== false) && !this.shieldWorn;
        if (this.fpMode === 'body' && bodyOk && this.firstPersonEye && !seated.has(p.slot) && a.anim instanceof CharacterAnimator) {
          this.endShadowSelf(a);
          a.last = undefined;
          a.vel = { x: 0, z: 0 };
          this.showFpBody(a, p, now);
          continue;
        }
        if (this.fpBody) this.dropFpBody();
        // Arms only, or what has no body to look down on.
        if (armsAlone(this.fpMode, { body: bodyOk, seated: seated.has(p.slot), creature: !!want.creature })) this.buildFpArms();
        // Not drawn, but its shadow is: your body in the shadow map only, moving with you (shadowSelf.ts).
        if (wantsShadowSelf({ shadows: this.atmosphere.castsShadows, switchOn: perfOn('selfshadow') })) {
          this.showShadowSelf(a, p, now, seated.has(p.slot), sitting.get(p.slot));
          continue;
        }
        this.endShadowSelf(a);
        a.last = undefined;
        a.vel = { x: 0, z: 0 };
        a.root.setEnabled(false);
        a.root.position.set(p.x, p.y, p.z);
        a.root.rotation.y = p.yaw;
        if (a.anim instanceof CharacterAnimator) a.anim.setDormant(true);
        continue;
      }
      seen.add(p.slot);
      // Their body is lying as a corpse; they come back as a new avatar when they respawn.
      if (p.alive) this.lyingDead.delete(p.slot);
      else if ((this.lyingDead.has(p.slot) || waitsForBody(p)) && !this.avatars.has(p.slot)) continue;
      let a = this.avatars.get(p.slot);
      const want = spec(p.slot);
      const key = a && sameFields(a.spec, want) ? a.specKey : JSON.stringify(want);
      if (a && a.specKey !== key) {
        this.retireAvatar(a);
        a = undefined;
      }
      if (!a) {
        a = this.createAvatar(p.slot, want, key);
        this.avatars.set(p.slot, a);
        if (want.npc && p.alive) this.arrive(a, p, now);
      }
      if (split) a.ownSeat = mine;
      // Motion from successive interpolated positions.
      const dt = a.last ? (now - a.last.t) / 1000 : 0;
      if (a.last && dt > 0) {
        const k = Math.min(1, dt * 12);
        a.vel.x += ((p.x - a.last.x) / dt - a.vel.x) * k;
        a.vel.z += ((p.z - a.last.z) / dt - a.vel.z) * k;
        // Respawn teleports are not motion.
        if (Math.hypot(p.x - a.last.x, p.z - a.last.z) > 4) a.vel = { x: 0, z: 0 };
      }
      this.climbOf(a, p, dt);
      // In place: a crowd's avatars made one of these a frame each (performance round 4's garbage pass).
      if (a.last) {
        a.last.x = p.x;
        a.last.y = p.y;
        a.last.z = p.z;
        a.last.t = now;
      } else a.last = { x: p.x, y: p.y, z: p.z, t: now };
      // Shadows from the nearest few living characters (and anyone within SHADOW_ALWAYS); in crowds none past
      // CROWD_SHADOW_REACH, the dead and dying included (a body far off waiting for its ragdoll cast one before).
      const d2 = flat2(p.x, p.z);
      if ((crowd && d2 > crowdShadowReach ** 2) || (p.alive && !casts(d2, p.x, p.z) && d2 > SHADOW_ALWAYS ** 2)) this.atmosphere.shadowless.add(a.root);
      else this.atmosphere.shadowless.delete(a.root);
      if (a.hiddenSelf) {
        // Back to third person: draw it again (it was kept loaded while hidden).
        if (this.fpBody?.a === a) this.dropFpBody();
        this.endShadowSelf(a);
        a.hiddenSelf = false;
        a.root.setEnabled(!a.culled);
        if (a.anim instanceof CharacterAnimator) {
          a.anim.setDormant(!!a.culled);
          // Your rider's body (hidden in the cockpit, shown in the chase view) appears in its pose, not standing up.
          a.anim.settleSeat(sitting.has(p.slot));
        }
        // A shot or swing made this very frame, after the view changed and before the body was drawn again.
        const held = a.heldAction;
        a.heldAction = undefined;
        if (held && p.alive) this.avatarAction(p.slot, held);
      }
      // A creature plays its own death and is left lying where it fell (no ragdoll).
      if (a.wasAlive && !p.alive && a.anim instanceof CreatureAnimator) {
        a.anim.update(0, { speed: 0, moveAngle: 0, airborne: false, alive: false, pitch: 0, celebrate: false });
        a.fall = this.startFall(a.root.position.x, a.root.position.y, a.root.position.z);
        this.toCorpse(p.slot, a);
        continue;
      }
      // A fresh death hands the body to a ragdoll (when the effects world and the skeleton are ready).
      if (p.alive && !a.wasAlive) a.spawnedAt = now;
      a.alive = p.alive;
      if (p.alive) a.diedAt = a.diedFrame = undefined;
      else if (a.wasAlive && a.diedAt === undefined) {
        a.diedAt = now;
        a.diedFrame = this.scene.getFrameId();
      }
      if (a.wasAlive && !p.alive && a.anim && this.physics && !a.ragdoll) {
        // A blast that kills twenty doesn't start twenty bodies in one frame: past a few milliseconds of
        // starting them, the rest hold their pose a frame or two and start on the next ones.
        if ((deathsStarted > 0 && deathMs > DEATH_START_MS) || !starting.has(p.slot)) continue;
        deathsStarted++;
        const t0 = performance.now();
        this.startRagdoll(p.slot, a, planes);
        deathMs += performance.now() - t0;
        if (a.ragdoll) {
          this.toCorpse(p.slot, a);
          continue;
        }
      }
      if (p.alive && a.ragdoll) this.standUp(a);
      a.wasAlive = p.alive;
      // While ragdolled the body stays where it fell; physics moves the bones.
      if (!a.ragdoll) {
        // Dead without a ragdoll: the body falls from where it died instead of playing its death in mid-air.
        if (p.alive) a.fall = undefined;
        else a.fall ??= this.startFall(p.x, p.y, p.z);
        let y = a.fall ? a.fall.y : p.y;
        if (a.emergeAt !== undefined) {
          const t = (now - a.emergeAt) / EMERGE_MS;
          if (t >= 1) a.emergeAt = undefined;
          else y -= EMERGE_DEPTH * (1 - t) * (1 - t);
        }
        // (Set only where it differs, here and below: whoever stands still between two poses isn't worked out anew, joint by joint.)
        putAt(a.root.position, p.x, y, p.z);
        // A rider in a real seat is drawn turned no further from the seat's way than the waist turns, so the hips and
        // legs stay on the seat: one looking over its shoulder (a bench rider aiming out over the side, a pilot looking
        // back) had its legs swung off the cushion, back into the backrest, and read as standing (seatDrawnYaw).
        const sitAt = sitting.get(p.slot);
        putAt(a.root.rotation, a.root.rotation.x, sitAt ? seatDrawnYaw(p.yaw, sitAt.yaw) : p.yaw, a.root.rotation.z);
      }
      // Show hitboxes (dev and test setting): the shapes the host tests shots against, over the body.
      if (this.showHitboxes && p.alive && !a.ragdoll) {
        const h = hitboxForSpec(want);
        (a.hitbox ??= new BodyHitbox(this.scene)).show(a.root, h.box, (p.stance ?? 0) as Stance, h.scale, p.lean ?? 0);
      } else a.hitbox?.hide();
      // Crowds: characters outside the view (with a margin for their shadows) are left out of drawing
      // and the shadow map, and animate only now and then.
      const out = !!planes && !a.ragdoll && !inAnyView(planes, p.x, p.y + 0.9, p.z, CULL_RADIUS);
      if (out !== !!a.culled) {
        a.culled = out;
        a.root.setEnabled(!out);
        // Its bones aren't drawn: pause its clips and skip the aim and grip until it is back in view.
        if (a.anim instanceof CharacterAnimator) a.anim.setDormant(out);
      }
      // Each camera leaves this body out while its box is outside that camera's view (meshSelection.ts BodyCull). Not
      // a seat's own body, riders, nor under a canopy or on a zipline: always drawn. The dead have their own box (placeFallen).
      const mayLeave = !!this.bodyCull && !!a.anim && !a.culled && mine < 0 && !seated.has(p.slot) && !sitting.has(p.slot) && !a.canopy?.node.isEnabled() && !a.trolley?.isEnabled();
      if (mayLeave && !p.alive && a.fall) this.fallingDead.push(a);
      if (this.bodyCull && mayLeave && p.alive && !a.ragdoll && !a.fall) {
        const at = a.root.position;
        a.cullExt ??= measureBody(a.root.getChildMeshes(false), a.root) ?? undefined;
        if (a.cullExt) this.bodyCull.place(a.root, at.x, at.y, at.z, a.cullExt);
      }
      // (After a lost context came back, also while its body's maps are being rebuilt: contextRestored.)
      a.placeholder.setEnabled(p.alive && (!a.anim || !!a.rebuilding));
      // A power-up's glow (powerupGlow.ts): Overdrive's gold swells and settles slower than once a second (held still
      // with Reduce flashing), never a flicker.
      const glowColor = p.alive ? bodyGlowColor(p.powerups) : null;
      const glowScale = bodyGlowScale(p.powerups, now / 1000, reduceFlashing());
      // Only when it changes: setting a PBR colour marks every mesh using the material for a shader check.
      const glowKey = `${glowColor}|${glowScale}|${a.anim ? 1 : 0}`;
      const reglow = a.glowKey !== glowKey;
      a.glowKey = glowKey;
      if (reglow) setGlow(a.mat, glowColor ? Color3.FromHexString(glowColor).scale(glowScale) : Color3.Black());
      // Spawn protection: a faint rim at their feet until it drops (content/vfx.json map.lasting shield.spawn, the hill's
      // rim small; Reduce flashing: held still, with the steady glow below). A powerup: its own aura round the body
      // (powerupAura.ts).
      const size = a.root.scaling.y || 1;
      const shielded = p.alive && (p.status & FX_PROTECTED) !== 0;
      // (Split screen: not round a seat's own character: a pack effect is drawn in every view, its own too.)
      if (shielded && !a.culled && mine < 0) this.lasting.want(`shield:${p.slot}`, 'shield.spawn', { x: p.x, y: p.y + 0.03, z: p.z }, { size, level: SHIELD_SHIMMER, ...(reduceFlashing() ? { steady: true } : {}) });
      // (Not on a Phantom: the aura would give them away.)
      const aura = p.alive && !a.culled && mine < 0 && !(p.status & FX_PHANTOM) ? powerupAuraKey(p.powerups) : null;
      if (aura) {
        const calm = reduceFlashing();
        this.lasting.want(`aura:${p.slot}`, aura, { x: p.x, y: p.y + 0.95 * size, z: p.z }, { size, level: calm ? POWERUP_AURA.calmLevel : POWERUP_AURA.level, range: STATUS_FX_RANGE, prefill: true, ...(calm ? { slow: POWERUP_AURA.calmSlow } : {}) });
      }
      // The calm shimmer (and the steady glow everyone sees under the pack's): a soft blue on the body, eased in and out.
      const shieldGlow = shielded ? 1 : 0;
      // (Out of view it goes straight there: each tenth on the way sets the materials' colour, and nobody sees the fade.)
      a.shieldGlow = a.culled ? shieldGlow : ease(a.shieldGlow ?? 0, shieldGlow, dt, 4, 3);
      // In tenths, set only when it changes (setting a material's colour costs a shader check).
      const step = Math.round(a.shieldGlow * 10);
      // (A power-up's glow reaches the character's own meshes too, not only the stand-in capsule: Overdrive's gold on
      // the body is how others see it.)
      if (step !== (a.shieldStep ?? 0) || reglow) {
        a.shieldStep = step;
        const k = (step / 10) * SHIELD_GLOW_PEAK;
        const base = glowColor ? Color3.FromHexString(glowColor).scale(glowScale) : Color3.Black();
        setGlow(a.mat, base.add(SHIELD_GLOW.scale(k)));
        // (Never touched while nothing glows on it: a character's own glow, eyes or a visor, stays as it was made.)
        const lit = !!glowColor || step > 0;
        const touch = lit || !!a.charGlow;
        a.charGlow = lit;
        if (touch) this.glowBody(a, (glowColor ? Color3.FromHexString(glowColor).scale(glowScale * 0.64) : Color3.Black()).add(SHIELD_GLOW.scale(k)));
      }
      if (a.anim) {
        // Riders stand (or sit) still in their seats, however fast the vehicle goes.
        const sit = sitting.get(p.slot);
        const speed = seated.has(p.slot) ? 0 : Math.hypot(a.vel.x, a.vel.z);
        // Far characters animate every few frames, with the time saved up (a death always plays at once).
        const far = eye && p.alive ? Math.sqrt(d2) : 0;
        a.animDt = (a.animDt ?? 0) + dt;
        let run: boolean;
        let stepped: boolean;
        if (a.anim instanceof CharacterAnimator && !a.culled) {
          // Characters in view: by their size on screen (animLod.ts, round 4), every frame near, then 30, 20, 15, 10 and
          // 5 Hz (and at most every 2nd, 3rd, 4th, 6th, 12th frame), each smoothed between its evaluations, on each one's
          // own phase, with the fingers' pose kept from the last full close; the state machine runs with them.
          // (While the frame governor cuts, the far ones count as smaller: a rung slower; frameGovernor.ts governedShare.)
          const share = governedShare(seatViews ? seatsShare(seatViews, p.x, p.z) : screenShare(far, fov));
          const banded = perfOn('animlod4') ? animStepByShare(share) : animStep(far, perfOn('animlod2'));
          // In a crowd, all but the nearest few a rung or two slower (crowdStep).
          const open = crowdRule ? crowdStep(banded, rankIn(near, d2), share, near.length) : banded;
          // Behind a wall in every view a moment ago: 10 Hz; and out from behind it, posed at once
          // (outStep: only near or aimed at do the fingers close afresh).
          const behind = !!this.bodyCull?.behind.has(a.root);
          const close = share >= ANIM_SHARE_FULL || onAimLine(aimEyes, p.x, p.y + 0.9, p.z);
          const step = behind ? hiddenStep(open) : a.behind ? outStep(close) : open;
          // At most so many a picture (poseTurns): near enough for every picture, aimed at or dying, at once; the rest by
          // how late they are for their size. A gun not yet in the hands is switched off until they have closed on it
          // (CharacterAnimator.hold): its first grip takes more turns, and soon, as a body never posed yet does.
          const gunless = !!a.muzzle && !a.muzzle.node.isEnabled(false);
          const must = !p.alive || (!behind && close);
          poseTurns.ask(must, d2, !behind && (gunless || !a.anim.posed) ? Math.min(2, open.frames) : open.frames, gunless ? FIRST_GRIP_TURNS : 1);
          run = a.anim.stepAt(now, step, this.avatarFrame, (p.slot * 37) % 100);
          poseTurns.done();
          // Out from behind it and without a turn: still to be posed at once.
          a.behind = behind || (!!a.behind && !run);
          stepped = step.frames > 1;
          if (run && perfProbe.on) perfProbe.n[COUNT.animated]!++;
          // A crowd come into view together is posed over a few frames (StepClock's spread); one never posed yet stays
          // hidden until its first pose instead of showing its bind pose (the match-start spike, PERF_STJOHNS_2026-11-14).
          const unposed = !a.anim.posed;
          if (unposed !== !!a.awaitingPose) {
            a.awaitingPose = unposed;
            a.anim.ch.root.setEnabled(!unposed);
          }
        } else if (a.anim instanceof CreatureAnimator && perfOn('animlod2')) {
          // Creatures: their clips and bones step by distance as characters' do (round 2; they were evaluated every
          // frame and only the state machine stepped), and not at all out of view; the state machine runs with them.
          const step = animStep(far);
          poseTurns.ask(!p.alive || screenShare(far, fov) >= ANIM_SHARE_FULL || onAimLine(aimEyes, p.x, p.y + 0.9, p.z), d2, step.frames);
          run = a.anim.stepAt(now, step, this.avatarFrame, (p.slot * 37) % 100, !!a.culled);
          poseTurns.done();
          stepped = step.frames > 1 || !!a.culled;
          if (a.culled) {
            // Out of view: the state machine every 8th frame, as before; the clips wait until it is seen again.
            a.animFrame = ((a.animFrame ?? 0) + 1) % 8;
            run = a.animFrame === 0;
          } else if (run && perfProbe.on) perfProbe.n[COUNT.animated]!++;
        } else {
          // Out of view (asleep) characters, and creatures: the state machine every few frames.
          const every = a.culled ? 8 : far > ANIM_LOD_FAR ? 4 : far > ANIM_LOD_NEAR ? 2 : 1;
          if (a.anim instanceof CharacterAnimator) a.anim.stepAt(now);
          a.animFrame = ((a.animFrame ?? 0) + 1) % every;
          run = a.animFrame === 0;
          stepped = every > 1;
        }
        const animDt = Math.min(stepped ? 0.25 : 0.1, a.animDt);
        if (run) a.animDt = 0;
        if (run) a.anim.update(animDt, {
          speed,
          moveAngle: speed > 0.3 ? angleDelta(p.yaw, Math.atan2(a.vel.x, a.vel.z)) : 0,
          airborne: !p.grounded && !seated.has(p.slot),
          alive: p.alive,
          pitch: p.pitch,
          ...(p.aimYaw ? { aimYaw: p.aimYaw } : {}),
          celebrate: (celebrate || !!p.emote) && p.alive,
          stance: (setBraced(a.attach, (p.stance ?? 0) > 0), p.stance ?? 0),
          sprinting: !!p.sprinting,
          ...(a.climb && !seated.has(p.slot) ? { climb: a.climb, yaw: p.yaw } : {}),
          ...(p.sliding ? { sliding: true } : {}),
          ...(p.dodge ? { dodge: p.dodge, dodgePhase: Math.min(1, (p.dodgeTicks ?? 0) / dodgeTicks(p.dodge, 1 / TICK_RATE)) } : {}),
          ...(p.lean ? { lean: p.lean } : {}),
          ...(sit ? { seated: true, legDrop: sit.legDrop, straddle: sit.straddle ?? 0, seatFacing: angleDelta(seatDrawnYaw(p.yaw, sit.yaw), sit.yaw) } : {}),
        });
      }
      if (p.weapon !== a.weaponSlot) this.setAvatarWeapon(a, p.weapon);
      // Their optic choice changed (the roster's `op`): the gun in their hands is built again with the new one.
      else if (a.opticSeen !== opticsVersion() && !this.crowd) {
        a.opticSeen = opticsVersion();
        const def = p.weapon > 0 ? weaponByCode(p.weapon) : undefined;
        if (def && a.muzzle && avatarOpticKey(def, a.slot) !== (a.optic ?? null)) this.setAvatarWeapon(a, p.weapon);
      }
      if (a.muzzle && p.weapon === EMP_CODE) this.empFx.muzzle(a.muzzle.node, a.muzzle.local, (p.wind ?? 0) / 100, now);
      this.setAvatarPair(a, p, now);
      this.setAvatarShield(a, p);
      if (a.shieldCode && a.anim instanceof CharacterAnimator) {
        a.shieldRaise = ease(a.shieldRaise ?? 0, p.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
        a.anim.shieldPose(easeUp(a.shieldRaise));
      }
      // A status: the pack's aura for the nearest few (statusFx.ts), the plain shell for the rest.
      // (Not a cloaked one: its shell fades with it, an aura would give it away.)
      // Being healed (health rose: a medic's beam, a medkit, a dispenser, a supply): green crosses for a moment, the
      // least of the auras. (Not while Regen's own aura shows the same crosses.)
      if (p.hp !== undefined) {
        if (p.alive && a.lastHp !== undefined && a.lastHp > 0 && p.hp > a.lastHp && !(p.powerups & POWERUP_REGEN_BIT)) a.healUntil = now + HEAL_FX_SECONDS * 1000;
        a.lastHp = p.alive ? p.hp : 0;
      }
      const healing = (a.healUntil ?? 0) > now;
      if ((p.status || healing) && p.alive && !a.culled && eye && mine < 0 && !(p.status & (FX_CLOAK | FX_PHANTOM))) this.statusFx.ask(p.slot, p.status, p, a.root.scaling.y || 1, eyes ? this.nearEye(p) : eye, healing);
      if (p.status || a.aura) {
        a.aura ??= createAura(this.scene, a.root);
        setAura(this.scene, a.aura, p.alive ? plainStatus(p.status, this.statusFx.worn(p.slot)) : 0, now);
      }
      // Jetpack firing: a flickering flame from the back.
      const jetting = p.alive && (p.status & FX_JET) !== 0;
      if (jetting || a.jet) {
        a.jet ??= this.createJetFlame(a.root);
        a.jet.setEnabled(jetting);
        if (jetting) a.jet.scaling.set(1, 0.8 + Math.random() * 0.5, 1);
      }
      // On a zipline: the trolley on the cable over their head, turned along the line (the body hangs, arms up in the air pose).
      const line = p.alive && p.zip !== undefined ? this.ziplines[p.zip] : undefined;
      if (line || a.trolley) {
        a.trolley ??= this.createTrolley(`trolley_${p.slot}`, a.root, hangDepth());
        a.trolley.setEnabled(!!line);
        if (line) a.trolley.rotation.y = Math.atan2(line.dir.x, line.dir.z) - p.yaw;
      }
      // Parachute or glider: the canopy over them; gliders fly lying forward.
      const chute = p.alive && !seated.has(p.slot) ? (p.chute ?? 0) : 0;
      if (a.canopy && a.canopy.kind !== chute) this.dropCanopy(a);
      if (chute) {
        a.canopy ??= { node: createCanopy(this.scene, `canopy_${p.slot}`, chute, p.slot), kind: chute };
        placeCanopy(a.canopy.node, a.root.position, p.yaw, now, p.slot, (a.canopy.harness ??= canopyHarness(hitboxForSpec(want))));
      }
      if (!a.ragdoll) {
        // Gliding: lying forward under the wing, tipped round the hips (not the feet) so the body stays under it.
        const glide = chute === CHUTE_GLIDER;
        a.root.rotation.x = glide ? 1.1 : 0;
        if (glide) a.root.position.set(a.root.position.x - Math.sin(p.yaw) * 0.9, a.root.position.y + 0.8, a.root.position.z - Math.cos(p.yaw) * 0.9);
        else if (this.floating.size) this.rollFloating(a, p.slot, p.yaw, now);
      }
      // Roulette: a team-colour outline (its Teams variant) and a jackpot's steady gold glow.
      if (this.auraOf) this.applyAura(a, p.alive ? this.auraOf(p.slot) : null);
      // Classes: a cloaked Shade is a faint shimmer to enemies (no tag over it), a ghost to teammates.
      const tag = p.alive ? allyColor(p.slot) : null;
      const cloaked = p.alive && (p.status & FX_CLOAK) !== 0;
      const enemy = !tag || tag.toLowerCase() === '#ff3b3b';
      // Phantom (a power-up): a faint shimmer to enemies, a ghost to teammates; a shot shows them for a moment (the
      // host clears FX_PHANTOM), eased in and out (powerupGlow.ts).
      a.phantom = easePhantom(a.phantom ?? 0, p.alive && (p.status & FX_PHANTOM) !== 0 ? 1 : 0, dt);
      const ghost = a.phantom > 0 ? 1 + (phantomShown(now / 1000, enemy, reduceFlashing()) - 1) * a.phantom : 1;
      const phantom = a.phantom > 0.5;
      const shown = Math.min(cloaked ? (enemy ? 0.06 : 0.35) : 1, Math.round(ghost * 100) / 100);
      // Behind smoke an enemy's marker isn't drawn either (the cloud hides the body; the marker would give it away).
      const smoked = enemy && !!tag && this.smoke.length > 0 && this.smokeHides({ x: a.root.position.x, y: a.root.position.y + 1.4, z: a.root.position.z });
      // (Split screen: a crowd's markers are one batch every view draws, so a seat's own character has none there.)
      // (No view draws the marker of whom it plays or watches; a crowd's, one batch for all views, stays while any view needs it.)
      this.setTag(a, ((cloaked || phantom || smoked) && enemy) || (mine >= 0 && this.crowd) ? null : tag, tag ? (this.insigniaOf?.(p.slot) ?? null) : null, markerMask(this.seats.length, p.slot, seenBy));
      // A rank badge keeps a readable size far off: it grows past INSIGNIA_FULL_SIZE_M, up to INSIGNIA_MAX_GROW times.
      if (a.tag?.ins) {
        const r = a.root.position, c = this.seats.length > 1 ? this.nearEye(r) : this.camera.position;
        // A rank-up (Options → Ranks & badges): the badge swells and glows in its colour, then settles (rankGlow.ts).
        const up = this.rankUps.get(p.slot);
        const g = up === undefined ? null : rankGlow((now - up) / 1000, reduceFlashing());
        if (up !== undefined && !g) this.rankUps.delete(p.slot);
        this.setRankHalo(a, g?.glow ?? 0);
        const k = Math.min(INSIGNIA_MAX_GROW, Math.max(1, Math.hypot(r.x - c.x, r.y - c.y, r.z - c.z) / INSIGNIA_FULL_SIZE_M)) * (g?.scale ?? 1);
        if (a.tag.node.scaling.x !== k) {
          a.tag.node.scaling.setAll(k);
          // Its foot stays where it was, clear of the head.
          a.tag.node.position.y = PLAYER.height + 0.35 + (k - 1) * INSIGNIA_HALF;
        }
      }
      // Team leaders wear a gold star over their marker, for both sides to see.
      const leads = p.alive && !cloaked && this.leaderSlots.has(p.slot);
      if (leads || a.crown) {
        a.crown ??= this.createCrown(a.root);
        a.crown.setEnabled(leads);
      }
      // Applied every frame while see-through: the model may finish loading under it.
      if (shown !== 1 || (a.shown ?? 1) !== 1) this.showBody(a, shown);
    }
    this.statusFx.flush(now, reduceFlashing());
    for (const [slot, a] of this.avatars) {
      if (!seen.has(slot)) {
        this.retireAvatar(a);
        this.avatars.delete(slot);
      }
    }
    this.drawTags();
    this.sharpenNear(localSlot);
    if (now - this.poseCheckAt >= POSE_CHECK_EVERY_MS) {
      this.poseCheckAt = now;
      if (poseCheckOn()) this.checkPoses(now);
    }
  }

  /** Characters' maps by distance (content/characterTextures.ts): the bodies handed to it, reused frame to frame. */
  private readonly charTexBodies: BodyView[] = [];
  private charTexFrame = 0;

  /** Every few frames: your own body and the near ones get their sharp maps, the far ones 1024 (characterTextures.ts). */
  private sharpenNear(localSlot: number): void {
    const t = this.charTextures;
    const eye = this.scene.activeCamera?.globalPosition;
    const split = this.seats.length > 1;
    if (!t || !eye || ++this.charTexFrame % CHAR_TEX_EVERY !== 0) return;
    const list = this.charTexBodies;
    let n = 0;
    for (const a of this.avatars.values()) {
      if (!(a.anim instanceof CharacterAnimator)) continue;
      const v = (list[n] ??= { meshes: [], root: a.anim.ch.root, own: false, drawn: false });
      v.meshes = a.anim.ch.meshes;
      v.root = a.anim.ch.root;
      v.own = split ? this.seatOfSlot(a.slot) >= 0 : a.slot === localSlot;
      v.drawn = !a.hiddenSelf && !a.culled && a.root.isEnabled();
      n++;
    }
    list.length = n;
    t.update(list, eye, this.lodZoom, this.scene.getEngine().getRenderHeight());
  }

  /** The pose check (poseCheck.ts): this match's watcher and when it last looked. */
  private readonly poseWatch = new PoseWatch();
  /** Each body's drawn-frame count at the pose check's last look (CharacterAnimator.submissions). */
  private readonly poseSubmitted = new WeakMap<CharacterAnimator, number>();
  private poseCheckAt = 0;
  /** The pose check's report: a player's name, the slot the spectator camera follows (-1: none) and the match (the session sets them). */
  poseCheckName: (slot: number) => string = (slot) => `slot ${slot}`;
  poseCheckWatched: () => number = () => -1;
  poseCheckCamera: () => string = () => '';
  poseCheckMatch = '';

  /**
   * The pose check: every third-person character body drawn now (the living and the dead, not your own hidden one), on
   * screen or not, handed to the watcher; it reports one drawn in its bind pose or never posed for more than a moment.
   */
  private checkPoses(now: number): void {
    const cam = this.scene.activeCamera;
    if (!cam) return;
    const planes = Frustum.GetPlanes(cam.getTransformationMatrix());
    const samples: PoseSample[] = [];
    const add = (a: Avatar, corpse: boolean) => {
      const anim = a.anim;
      if (!(anim instanceof CharacterAnimator) || a.hiddenSelf || this.fpBody?.a === a) return;
      const at = anim.ch.root.getAbsolutePosition();
      const visible = a.root.isEnabled() && anim.ch.root.isEnabled() && !a.culled && (a.shown ?? 1) > 0.2 && inView(planes, at.x, at.y + 0.9, at.z, 1);
      const alive = !corpse && !!a.alive;
      // Frames this body was really drawn in a view since the last look (GPT audit A02: a hold counts only those), and
      // its last draw: which camera (the seat), which scene frame and which mesh.
      const sub = anim.submissions();
      const submitted = sub.frames - (this.poseSubmitted.get(anim) ?? sub.frames);
      this.poseSubmitted.set(anim, sub.frames);
      const bind = visible && submitted > 0 ? anim.drawnBindPose() : null;
      samples.push({
        key: a,
        visible,
        alive,
        bind: bind && !bind.invalid ? bind.arms : null,
        poses: anim.poses,
        submitted,
        invalid: !!bind?.invalid,
        details: () => ({ ...this.poseDetails(a, anim, corpse, now, bind), submission: { seat: sub.camera, frame: sub.frame, mesh: sub.mesh, life: anim.lives } }),
      });
    };
    for (const a of this.avatars.values()) add(a, false);
    for (const c of this.corpses) add(c.a, true);
    for (const r of this.poseWatch.observe(now, samples, this.scene.getFrameId())) recordPoseReport(r);
  }

  /** What a pose check report says of a body (only built when one is written). */
  private poseDetails(a: Avatar, anim: CharacterAnimator, corpse: boolean, now: number, bind: { arms: boolean; legs: boolean; invalid?: boolean } | null): Record<string, unknown> {
    let spec: AvatarSpec = {};
    try {
      spec = JSON.parse(a.specKey) as AvatarSpec;
    } catch {
      // (A key is always a spec's JSON.)
    }
    const cam = this.scene.activeCamera;
    const at = anim.ch.root.getAbsolutePosition();
    // The detail level drawn: whether its meshes with a low-detail copy draw that copy from the camera now.
    let lod: 'near' | 'far' | 'none' = 'none';
    for (const m of anim.ch.meshes) {
      if (!(m instanceof MeshClass) || !m.getLODLevels().length || !cam) continue;
      lod = m.getLOD(cam) === m ? 'near' : 'far';
      break;
    }
    const watched = this.poseCheckWatched();
    const state = corpse || !a.alive ? 'dead' : a.spawnedAt !== undefined && now - a.spawnedAt < 3000 ? 'spawning' : 'alive';
    return {
      who: this.poseCheckName(a.slot),
      slot: a.slot,
      look: spec.look ?? null,
      body: anim.ch.body,
      character: anim.ch.root.name,
      npc: !!spec.npc,
      state,
      spectated: watched === a.slot,
      camera: this.poseCheckCamera(),
      match: this.poseCheckMatch,
      fromPool: !!a.fromPool,
      lives: anim.lives,
      lod,
      bindLegs: bind?.legs ?? null,
      gun: !!a.weaponNode,
      weaponSlot: a.weaponSlot,
      awaitingPose: !!a.awaitingPose,
      ragdoll: !!a.ragdoll,
      sinceSpawnMs: a.spawnedAt !== undefined ? Math.round(now - a.spawnedAt) : null,
      sinceDeathMs: a.diedAt !== undefined ? Math.round(now - a.diedAt) : null,
      sinceBodyMs: a.bodyAt !== undefined ? Math.round(now - a.bodyAt) : null,
      distance: cam ? Math.round(Vector3.Distance(cam.globalPosition, at) * 10) / 10 : null,
      position: [Math.round(at.x * 10) / 10, Math.round(at.y * 10) / 10, Math.round(at.z * 10) / 10],
      animator: anim.poseState(),
      skins: anim.skinState(),
    };
  }

  /**
   * Roulette (sim/roulette.ts): each player's outline (its Teams variant: their team's colour, strong, so random looks
   * still show the sides) and glow (a jackpot life: a steady gold overlay, never a flash). Null: none.
   */
  auraOf: ((slot: number) => { outline: string | null; glow: string | null } | null) | null = null;
  /** A player's rank badge (Options → Ranks & badges; insignia.ts): their marker is drawn as it, in the marker's colour; null keeps the arrow. */
  insigniaOf: ((slot: number) => InsigniaId | null) | null = null;
  /** A player's side's colour (none: no sides), for the capsule that stands in until their character has loaded. */
  sideColorOf: ((slot: number) => string | undefined) | null = null;
  /** Rank-ups being shown over heads: when each began (ms). */
  private readonly rankUps = new Map<number, number>();

  /** A player ranked up: their badge over the head swells and glows for about a second (rankGlow.ts). */
  rankUp(slot: number): void {
    this.rankUps.set(slot, performance.now());
  }

  /** The soft halo behind a badge in a rank-up, in the marker's colour (`level` 0: none). */
  private setRankHalo(a: Avatar, level: number): void {
    if (level <= 0.002) {
      if (a.rankHalo) {
        a.rankHalo.dispose(false, true);
        a.rankHalo = undefined;
      }
      return;
    }
    if (!a.tag) return;
    if (!a.rankHalo || a.rankHalo.parent !== a.tag.node) {
      a.rankHalo?.dispose(false, true);
      const m = CreateDisc(`${a.root.name}_rankHalo`, { radius: INSIGNIA_HALF * 1.9, tessellation: 24 }, this.scene);
      const mat = new StandardMaterial(`${a.root.name}_rankHaloMat`, this.scene);
      mat.emissiveColor = Color3.FromHexString(a.tag.color);
      mat.diffuseColor = Color3.Black();
      mat.specularColor = Color3.Black();
      mat.disableLighting = true;
      mat.backFaceCulling = false;
      mat.disableDepthWrite = true;
      m.material = mat;
      m.isPickable = false;
      m.parent = a.tag.node;
      // Just behind the badge (its rim sits at +0.004).
      m.position.z = 0.012;
      a.rankHalo = m;
      if (a.tag.node instanceof MeshClass) m.layerMask = a.tag.node.layerMask;
    }
    a.rankHalo.visibility = level;
  }
  /** Roulette: the loading gate's warm-up also draws its samples outlined and glowing (their shaders built before play). */
  auraWarm = false;

  private applyAura(a: Avatar, aura: { outline: string | null; glow: string | null } | null): void {
    const key = aura ? `${aura.outline}|${aura.glow}|${a.anim ? 1 : 0}|${a.specKey}` : '';
    if (a.auraKey === key) return;
    a.auraKey = key;
    const outline = aura?.outline ? Color3.FromHexString(aura.outline) : null;
    const glow = aura?.glow ? Color3.FromHexString(aura.glow) : null;
    for (const m of a.root.getChildMeshes()) {
      // (A crowd's held guns are GPU instances: their source draws them.)
      if (m.isAnInstance || m === a.placeholder) continue;
      m.renderOutline = !!outline;
      if (outline) {
        m.outlineColor = outline;
        m.outlineWidth = 0.025;
      }
      m.renderOverlay = !!glow;
      if (glow) {
        m.overlayColor = glow;
        m.overlayAlpha = 0.22;
      }
    }
  }

  /** Floaty ragdolls (Lunar) and the gravity storm: the effects world's gravity, a multiple of the usual. */
  setEffectsGravity(scale: number): void {
    this.physics?.setGravityScale(scale);
  }

  /**
   * Play an action (a shot, a swing, a throw…) on a player's body as others see it. Not on your own while nobody sees it
   * (alone in first person: hiddenSelf), but kept for the frame, which may be the one that draws it again (updateAvatars);
   * in split screen it is drawn for the others whatever your own view is.
   */
  avatarAction(slot: number, action: OneShot): void {
    const a = this.avatars.get(slot);
    if (!a?.anim) return;
    if (a.hiddenSelf) {
      a.heldAction = action;
      return;
    }
    // A far shot's recoil twitch is a pixel or two: left out (each shot restarts a clip on every joint of the arms).
    const eye = this.scene.activeCamera?.globalPosition;
    if (action === 'shoot' && eye && Math.hypot(a.root.position.x - eye.x, a.root.position.z - eye.z) > SHOT_OVERLAY_REACH) return;
    a.anim.trigger(action);
  }

  /**
   * Where hands are DRAWN on guns now (tests; handProbe.ts): your own in first person (full body or arms), and
   * every character in view holding a gun, nearest first, with its distance. For each: model metres from each
   * hand's skin to its point on the gun, and how its shooting hand lies on the grip (`aheadR`, `sideR`).
   */
  /** The meshes the main camera drew in its last pass (tests; recorded from the first call on). */
  private mainDrawn: Set<AbstractMesh> | null = null;

  /**
   * What the main camera drew last frame. The scene's active-mesh list, read between frames, is whatever the last
   * evaluation left in it, and it was often empty there (the grip checks then saw nobody drawn: "0 of 0" bots, an Imp
   * with no report). So it is copied right after the main camera's own evaluation, once something asks for it.
   */
  private drawnByCamera(): Set<AbstractMesh> {
    if (!this.mainDrawn) {
      this.mainDrawn = new Set();
      this.scene.onAfterActiveMeshesEvaluationObservable.add(() => {
        if (this.scene.activeCamera !== this.camera) return;
        const am = this.scene.getActiveMeshes();
        this.mainDrawn = new Set(am.data.slice(0, am.length));
      });
      const am = this.scene.getActiveMeshes();
      return new Set(am.data.slice(0, am.length));
    }
    return this.mainDrawn;
  }

  /**
   * Of a body's meshes, the ones the main camera drew (`active`), each at the level of detail it was drawn at: the
   * near mesh, or its low-detail copy far off. The active list names the near mesh either way, and a whole-body
   * character's low-detail copy has its own skeleton: only the one drawn is posed each frame (the other's matrices
   * are left as they were, or never set), so measuring the near mesh of a far character read a stale pose.
   */
  private drawnLevels(meshes: readonly AbstractMesh[], active: ReadonlySet<AbstractMesh>): AbstractMesh[] {
    const out: AbstractMesh[] = [];
    for (const m of meshes) {
      if (active.has(m)) {
        const level = m.getLOD(this.camera);
        if (level) out.push(level);
      } else for (const l of (m as Mesh).getLODLevels?.() ?? []) if (l.mesh && active.has(l.mesh)) out.push(l.mesh);
    }
    return out;
  }

  gripReport(): { local: ({ mode: 'body' | 'arms' } & NonNullable<ReturnType<CharacterAnimator['drawnGrip']>>) | null; remote: ({ slot: number; dist: number } & NonNullable<ReturnType<CharacterAnimator['drawnGrip']>>)[]; creatures: { slot: number; report: ReturnType<CreatureAnimator['drawnGrip']> }[] } {
    const active = this.drawnByCamera();
    let local: ReturnType<GameView['gripReport']>['local'] = null;
    if (this.fpBody?.a.anim instanceof CharacterAnimator) {
      const g = this.fpBody.a.anim.drawnGrip([...this.fpBody.rig.drawnMeshes, ...this.fpBody.a.anim.ch.meshes]);
      if (g) local = { mode: 'body', ...g };
    } else if (this.fpArms?.anim && this.fpArms.root.isEnabled()) {
      const g = this.fpArms.anim.drawnGrip();
      if (g) local = { mode: 'arms', ...g };
    }
    const cam = this.scene.activeCamera?.globalPosition ?? Vector3.Zero();
    const remote: ReturnType<GameView['gripReport']>['remote'] = [];
    for (const [slot, a] of this.avatars) {
      if (a.hiddenSelf || a.culled || !a.root.isEnabled() || !(a.anim instanceof CharacterAnimator)) continue;
      const drawn = this.drawnLevels(a.anim.ch.meshes, active);
      const g = drawn.length ? a.anim.drawnGrip(drawn) : null;
      if (g) remote.push({ slot, dist: Math.hypot(a.root.position.x - cam.x, a.root.position.z - cam.z), ...g });
    }
    remote.sort((x, y) => x.dist - y.dist);
    // Players in creature skins (third person, others): the same, and which way the gun points.
    const creatures: { slot: number; report: ReturnType<CreatureAnimator['drawnGrip']> }[] = [];
    for (const [slot, a] of this.avatars) {
      if (a.hiddenSelf || !(a.anim instanceof CreatureAnimator) || !a.root.isEnabled()) continue;
      const drawn = this.drawnLevels(a.anim.ch.meshes, active);
      creatures.push({ slot, report: drawn.length ? a.anim.drawnGrip(drawn) : null });
    }
    return { local, remote, creatures };
  }

  /** Your hidden body's shadow (for tests): drawn into the shadow map only, and how many of its meshes are masked from the camera. */
  selfShadow(): { on: boolean; enabled: boolean; meshes: number; masked: number; posed: boolean } | null {
    const a = [...this.avatars.values()].find((x) => x.hiddenSelf);
    if (!a) return null;
    const meshes = a.root.getChildMeshes(false).filter((m) => m.isEnabled() && m.getTotalVertices() > 0);
    return { on: !!a.shadowSelf, enabled: a.root.isEnabled(), meshes: meshes.length, masked: meshes.filter((m) => m.layerMask === 0).length, posed: a.anim instanceof CharacterAnimator ? a.anim.posed : false };
  }

  /** Whether your own first-person arms (or full body) have loaded and hold the gun (for tests). */
  hasFirstPersonArms(): boolean {
    return !!this.fpArms?.anim || !!this.fpBody;
  }

  /**
   * Full-body first person, each frame: your own character (`p` is where prediction has you) under the steady
   * eye, its legs walking, running, crouching and jumping with you and its hands on the viewmodel. Hidden with
   * the gun (scoped, dead).
   */
  private showFpBody(a: Avatar, p: RemotePose, now: number): void {
    const anim = a.anim as CharacterAnimator;
    let fp = this.fpBody;
    if (fp?.a !== a) {
      this.dropFpBody();
      // The third-person gun comes out of the hands (it is put back on the way to third person).
      anim.hold(null);
      a.weaponSlot = -1;
      a.weaponNode?.dispose();
      a.weaponNode = undefined;
      fp = { a, rig: new FirstPersonBodyRig(this.scene, anim.ch, anim, a.root, this.seats.length), vel: { x: 0, z: 0 } };
      this.fpBody = fp;
      if (this.viewmodel && this.viewWeapon) anim.gripExternal(this.viewmodel, this.heldHold(getWeapon(this.viewWeapon)), this.soloFor(this.viewWeapon));
      // Your own arms aren't needed while the body holds the gun.
      this.fpArms?.root.setEnabled(false);
    }
    // Its shield follows the hand as anyone's does: a shield put away (the pistol drawn after the Riot Shield) leaves
    // the left arm. The body kept the one it wore while hidden (its shadow, or not drawn), and in full body it stood
    // in front of the camera across the crosshair (owner, 2026-12-06).
    this.setAvatarShield(a, p);
    const shown = !this.viewHidden && this.opticBlend === 0;
    a.root.setEnabled(shown);
    fp.rig.setEnabled(shown);
    anim.setDormant(!shown);
    if (!shown) return;
    const dt = fp.last ? Math.min(0.1, (now - fp.last.t) / 1000) : 0;
    if (fp.last && dt > 0) {
      const k = Math.min(1, dt * 12);
      fp.vel.x += ((p.x - fp.last.x) / dt - fp.vel.x) * k;
      fp.vel.z += ((p.z - fp.last.z) / dt - fp.vel.z) * k;
      if (Math.hypot(p.x - fp.last.x, p.z - fp.last.z) > 4) fp.vel = { x: 0, z: 0 };
    }
    fp.last = { x: p.x, z: p.z, t: now };
    const { pos, yaw, pitch } = this.steadyEye;
    fp.rig.base.set(p.x, p.y, p.z);
    fp.rig.yaw = yaw;
    fp.rig.eye.copyFrom(pos);
    fp.rig.pitch = pitch;
    a.root.position.set(p.x, p.y, p.z);
    a.root.rotation.set(0, yaw, 0);
    const speed = Math.hypot(fp.vel.x, fp.vel.z);
    anim.stepAt(now);
    anim.update(dt, {
      speed,
      moveAngle: speed > 0.3 ? angleDelta(yaw, Math.atan2(fp.vel.x, fp.vel.z)) : 0,
      airborne: !p.grounded,
      alive: true,
      pitch,
      celebrate: false,
      stance: p.stance ?? 0,
      sprinting: !!p.sprinting,
    });
  }

  /**
   * Your hidden body's shadow (Arms only, a shield worn, a hat or cape that fills the view, seated; docs/LOOK.md, "Your
   * shadow in first person"), each frame: the body stays in the scene where prediction has you, animated as anyone's
   * (walking, crouching, jumping, seated in its seat, the gun and the shield in its hands), every mesh of it drawn into
   * the shadow map only (shadowOnly: no camera draws it). Full body's head ball does the same for its head.
   */
  private showShadowSelf(a: Avatar, p: RemotePose, now: number, seated: boolean, sit: { yaw: number; legDrop: number; straddle?: number } | undefined): void {
    const anim = a.anim;
    const first = !a.shadowSelf;
    a.shadowSelf = true;
    a.root.setEnabled(true);
    if (anim instanceof CharacterAnimator) {
      anim.setDormant(false);
      if (first) anim.settleSeat(!!sit);
    }
    const dt = a.last ? Math.min(0.1, Math.max(0, (now - a.last.t) / 1000)) : 0;
    if (a.last && dt > 0) {
      const k = Math.min(1, dt * 12);
      a.vel.x += ((p.x - a.last.x) / dt - a.vel.x) * k;
      a.vel.z += ((p.z - a.last.z) / dt - a.vel.z) * k;
      if (Math.hypot(p.x - a.last.x, p.z - a.last.z) > 4) a.vel = { x: 0, z: 0 };
    }
    if (first) a.vel = { x: 0, z: 0 };
    this.climbOf(a, p, dt);
    a.last = { x: p.x, y: p.y, z: p.z, t: now };
    a.root.position.set(p.x, p.y, p.z);
    a.root.rotation.set(0, sit ? seatDrawnYaw(p.yaw, sit.yaw) : p.yaw, 0);
    a.placeholder.setEnabled(!anim);
    if (anim) {
      const speed = seated ? 0 : Math.hypot(a.vel.x, a.vel.z);
      if (anim instanceof CharacterAnimator) anim.stepAt(now);
      anim.update(dt, {
        speed,
        moveAngle: speed > 0.3 ? angleDelta(p.yaw, Math.atan2(a.vel.x, a.vel.z)) : 0,
        airborne: !p.grounded && !seated,
        alive: true,
        pitch: p.pitch,
        celebrate: false,
        stance: p.stance ?? 0,
        sprinting: !!p.sprinting,
        ...(a.climb && !seated ? { climb: a.climb, yaw: p.yaw } : {}),
        ...(p.sliding ? { sliding: true } : {}),
        ...(p.lean ? { lean: p.lean } : {}),
        ...(sit ? { seated: true, legDrop: sit.legDrop, straddle: sit.straddle ?? 0, seatFacing: angleDelta(seatDrawnYaw(p.yaw, sit.yaw), sit.yaw) } : {}),
      });
    }
    if (p.weapon !== a.weaponSlot) this.setAvatarWeapon(a, p.weapon);
    this.setAvatarShield(a, p);
    if (a.shieldCode && anim instanceof CharacterAnimator) {
      a.shieldRaise = ease(a.shieldRaise ?? 0, p.shieldUp ? 1 : 0, dt, SHIELD_RAISE_RATE, SHIELD_LOWER_RATE);
      anim.shieldPose(easeUp(a.shieldRaise));
    }
    // Every frame: a gun or shield that has just come into its hands is masked before it is ever drawn.
    shadowOnly(a.root);
  }

  /** Your hidden body leaves the shadow map (full body, third person, no shadows): its meshes back on their masks. */
  private endShadowSelf(a: Avatar): void {
    if (!a.shadowSelf) return;
    a.shadowSelf = false;
    shadowOnlyEnd(a.root);
  }

  /** Leave full-body first person: the head comes back and the body is hidden or drawn as anyone's. */
  private dropFpBody(): void {
    const fp = this.fpBody;
    if (!fp) return;
    this.fpBody = undefined;
    fp.rig.dispose();
    if (fp.a.anim instanceof CharacterAnimator) fp.a.anim.gripExternal(null, null);
    fp.a.root.setEnabled(false);
  }

  /** Remote avatars currently shown as animated characters (for tests and the stats overlay). */
  characterCount(): number {
    return [...this.avatars.values()].filter((a) => a.anim && !a.hiddenSelf).length;
  }

  /** Avatars drawn with a creature body of this kind (tests: zombies in the zombie body). */
  creatureCount(kind: string): number {
    return [...this.avatars.values()].filter((a) => !a.hiddenSelf && a.anim instanceof CreatureAnimator && a.anim.ch.kind === kind).length;
  }

  /**
   * Dual wielding in third person (docs/GUNPLAY_SPEC.md, "Akimbo / Dual Wield", step 4): a character holding a pair
   * (RemotePose.pair: the snapshot's `dw`, or your own in third person) gets a second copy of the gun in its left hand
   * (CharacterAnimator.holdPair), coming up over PAIR_UP_3P and going down as fast when the pair is put away, with its
   * own muzzle and flash. Only a character holding the first gun already (a capsule stand-in, or a crowd's far
   * character still loading its gun, draws one gun). Your own reload dips the gun whose turn it is (`pairDip`).
   */
  private setAvatarPair(a: Avatar, p: RemotePose, now: number): void {
    const anim = a.anim instanceof CharacterAnimator ? a.anim : null;
    const want = !!p.pair && p.alive && !a.unarmed && !!anim && !!a.muzzle && a.weaponSlot === p.weapon && p.weapon > 0;
    let pair = a.pair;
    if (!pair && !want) return;
    if (pair && pair.code !== p.weapon) {
      this.dropAvatarPair(a);
      pair = undefined;
      if (!want) return;
    }
    if (!pair) {
      const def = weaponByCode(p.weapon);
      if (!def || !anim) return;
      pair = a.pair = { code: p.weapon, up: 0, at: now, on: true, gate: new PairFlashGate() };
      const made = pair;
      const wanted = () => a.pair === made && !a.root.isDisposed() && a.anim === anim;
      const make = () => (this.crowd ? this.models.instantiateWhole(def.view.model, `held2_${p.weapon}`) : this.models.instantiate(def.view.model, `held2_${p.weapon}`));
      const put = (node: TransformNode, old?: TransformNode) => {
        if (!wanted()) return node.dispose();
        castSmall(node);
        made.muzzle = { node, local: muzzlePoint(node, def.view.muzzleAt, this.models.drawnAs(node) ?? def.view.model) };
        if (!this.crowd) {
          this.models.attachHeldLod(def.view.model, node);
          attachOptic(this.scene, node, def, false, opticFor(def, a.slot), (path) => this.heldOpticModel(path));
          void attachPieces(node, def.id, false, piecesFor(def, a.slot), (path) => this.heldPieceModel(path));
        }
        if (!old || !anim.swapHeld(old, node)) anim.holdPair(node);
        this.models.whenRight(node, wanted, () => void make().then((right) => put(right, node), () => undefined));
      };
      void madeLater(make, wanted).then((node) => node && put(node));
    }
    pair.on = want;
    const dt = Math.min(0.1, Math.max(0, (now - pair.at) / 1000));
    pair.at = now;
    // Up once its model is in; down at once when it ends (as quick as first person's PAIR_LOWER_SECONDS), then gone.
    pair.up = pair.muzzle ? stepPairUp(pair.up, want, dt, PAIR_UP_3P) : 0;
    if (!want && pair.up <= 0) return this.dropAvatarPair(a);
    anim?.pairPose(easeUp(pair.up), p.pairDip?.[0] ?? 0, p.pairDip?.[1] ?? 0);
  }

  /**
   * The shield arm in third person (docs/ARSENAL.md, "The shield arm"): a character's shield on its left arm
   * (CharacterAnimator.holdShield), the shield in hand or the one worn beside the blade in hand (RemotePose.shield: the
   * snapshot's `oh`, or your own from prediction). Only on a character, alive.
   */
  private setAvatarShield(a: Avatar, p: RemotePose): void {
    const anim = a.anim instanceof CharacterAnimator ? a.anim : null;
    const inHand = p.weapon > 0 ? weaponByCode(p.weapon) : undefined;
    const want = anim && p.alive && !a.unarmed ? (inHand?.offhand ? p.weapon : p.shield ? weaponCode(p.shield) : 0) : 0;
    // Worn down (the snapshot's `sw`): dents and cracks under half, splintered near the end.
    const stage = want ? wearStageOf(p.shieldLeft) : 0;
    if ((a.shieldCode ?? 0) === want) {
      if (want && a.shieldNode && (a.shieldStage ?? 0) !== stage) {
        a.shieldStage = stage;
        drawShieldWear(a.shieldNode, stage, a.slot + 1, this.scene, weaponByCode(want));
      }
      return;
    }
    a.shieldCode = want;
    const ask = (a.shieldAsk = {});
    a.shieldNode = undefined;
    a.shieldStage = 0;
    anim?.holdShield(null, null);
    const def = want ? weaponByCode(want) : undefined;
    if (!def || !anim) return;
    const wanted = () => a.shieldAsk === ask && !a.root.isDisposed() && a.anim === anim;
    const make = () => (this.crowd ? this.models.instantiateWhole(def.view.model, `shield_${want}`) : this.models.instantiate(def.view.model, `shield_${want}`));
    const put = (node: TransformNode, old?: TransformNode) => {
      if (!wanted()) return node.dispose();
      castSmall(node);
      // Grown with its hit shape (docs/GUNPLAY_SPEC.md, "Shields wear down and break": a bit larger).
      scaleShieldModel(node, def);
      if (!old || !anim.swapHeld(old, node)) anim.holdShield(node, def.view.hold);
      a.shieldNode = node;
      // (Its wear as it is now: a stand-in may have been worn down meanwhile.)
      const worn = old ? ((a.shieldStage ?? stage) as typeof stage) : stage;
      a.shieldStage = worn;
      if (worn) drawShieldWear(node, worn, a.slot + 1, this.scene, def);
      this.models.whenRight(node, wanted, () => void make().then((right) => put(right, node), () => undefined));
    };
    void madeLater(make, wanted).then((node) => node && put(node));
  }

  /** A character's pair ends: the second gun, its muzzle and its flash go. */
  private dropAvatarPair(a: Avatar): void {
    const pair = a.pair;
    if (!pair) return;
    a.pair = undefined;
    pair.flash?.material?.dispose();
    pair.flash?.dispose();
    if (pair.flashRig) {
      pair.flashRig.dispose();
      this.remoteRigs--;
    }
    if (a.anim instanceof CharacterAnimator && a.anim.pairWeapon === pair.muzzle?.node) a.anim.holdPair(null);
    else pair.muzzle?.node.dispose();
  }

  private setAvatarWeapon(a: Avatar, slot: number): void {
    a.weaponSlot = slot;
    const ask = (a.weaponAsk = {});
    a.opticSeen = opticsVersion();
    a.weaponNode?.dispose();
    a.weaponNode = undefined;
    a.muzzle = undefined;
    // (The second gun of a pair goes with the first: hold drops it.)
    this.dropAvatarPair(a);
    a.anim?.hold(null);
    // Unarmed (hostages, zombies): nothing in hand.
    const def = slot > 0 && !a.unarmed ? weaponByCode(slot) : undefined;
    if (!def) return;
    // A shield in hand is worn on the left arm (setAvatarShield): a character's right hand is free.
    if (def.offhand && a.anim instanceof CharacterAnimator) return;
    // Crowds: everyone's copy of a gun is a GPU instance of the model merged into one mesh (one draw per gun model and
    // material, not per player, and one mesh per gun for the scene to look at, not one per part: round 3 of
    // docs/PERF_96.md).
    // (A file that didn't come is asked for again later, as long as they hold this gun: retryLoad.ts. Put away and drawn
    // again meanwhile, the later ask is the one.)
    const wanted = () => a.weaponSlot === slot && a.weaponAsk === ask && !a.root.isDisposed();
    const make = () => (this.crowd ? this.models.instantiateWhole(def.view.model, `held_${slot}`) : this.models.instantiate(def.view.model, `held_${slot}`));
    const put = (node: TransformNode, old?: TransformNode) => {
      if (!wanted()) return node.dispose();
      // Drawn from a stand-in: the right model takes its place once its file is in, in the hands as they are.
      this.models.whenRight(node, wanted, () => void make().then((right) => put(right, node), () => undefined));
      // At its drawn size in others' hands (view.modelScale3p: the Spear's shaft a real spear's), before its muzzle is measured.
      scaleWeaponModel(node, def);
      // A held gun's shadow is a speck past a few metres: it casts only near the camera.
      castSmall(node);
      // The muzzle as drawn (muzzlePoint.ts), measured before it's put in a hand: the same point as your own copy's.
      a.muzzle = { node, local: muzzlePoint(node, def.view.muzzleAt, this.models.drawnAs(node) ?? def.view.model) };
      // The optic it carries, the one its player picked, as everyone sees it: the housing alone (crowds leave it off: a draw a gun).
      const optic = opticFor(def, a.slot);
      a.optic = avatarOpticKey(def, a.slot);
      if (!this.crowd) {
        // Far off its lighter model, as a crowd's guns have (theirs are GPU instances that pick their own).
        this.models.attachHeldLod(def.view.model, node);
        attachOptic(this.scene, node, def, false, optic, (path) => this.heldOpticModel(path));
        void attachPieces(node, def.id, false, piecesFor(def, a.slot), (path) => this.heldPieceModel(path));
      }
      // Their attachments (crowds leave them off, as the optic), the muzzle at the front of a muzzle attachment.
      a.attach = this.crowd ? null : attachAttachments(node, def, false, attachmentsFor(def, a.slot), this.opticModels);
      if (a.attach) a.muzzle.local.z += muzzleReach(def, a.slot);
      if (a.anim) {
        if (old && a.anim instanceof CharacterAnimator && a.anim.swapHeld(old, node)) return;
        a.anim.hold(node, this.crowd ? def.view.hold : holdWith(def, def.view.hold, a.slot));
        return;
      }
      old?.dispose();
      node.parent = a.placeholder;
      // Right hand, chest height, pointing where the player faces.
      node.position.set(0.3, 0.25, 0.35);
      a.weaponNode = node;
    };
    void madeLater(make, wanted).then((node) => node && put(node));
  }

  /**
   * A new NPC by a squad's entrance makes its entrance: it climbs out of a
   * hatch or burrow, and dust or debris bursts from the vent, hole or breach.
   */
  private arrive(a: Avatar, p: RemotePose, now: number): void {
    for (const e of this.entrances) {
      const out = e.entrance === 'breach' ? 0.8 : 0;
      const mx = e.position[0] + Math.sin(e.yaw) * out;
      const mz = e.position[2] + Math.cos(e.yaw) * out;
      const dy = p.y - e.position[1];
      if (Math.hypot(p.x - mx, p.z - mz) > 1.4 || dy < -0.5 || dy > (e.ventHeight ?? 3.5)) continue;
      const floor = { x: mx, y: e.position[1] + 0.2, z: mz };
      switch (e.entrance) {
        case 'vent':
          this.impacts.puff({ x: e.position[0], y: e.position[1] + (e.ventHeight ?? 3.5) - 0.3, z: e.position[2] }, '#6b6760', 1.1, 0.9, -0.6);
          break;
        case 'hatch':
          a.emergeAt = now;
          this.impacts.puff(floor, '#5d5955', 0.9, 0.7, 0.8);
          break;
        case 'burrow':
          a.emergeAt = now;
          this.impacts.puff(floor, '#6e5440', 1.4, 1.1, 0.9);
          this.impacts.puff(floor, '#4a3828', 0.8, 0.6, 1.4);
          break;
        case 'breach':
          this.impacts.puff({ x: e.position[0], y: e.position[1] + 1, z: e.position[2] }, '#a29d93', 1.3, 1, 0.5);
          break;
      }
      return;
    }
  }

  private createAvatar(slot: number, spec: AvatarSpec, specKey: string): Avatar {
    // (Splats stay off the body and everything it holds or wears: splatPlace.ts NO_SPLAT.)
    // A body's parts move with it: none joins the static shadow cache (shadowCache.ts markNeverStill).
    const root = markNeverStill(keepSplatsOff(new TransformNode(`avatar_${slot}`, this.scene)));
    const placeholder = bodyCapsule(`avatarcap_${slot}`, this.scene);
    placeholder.parent = root;
    placeholder.position.y = PLAYER.height / 2;
    const mat = solid(this.scene, `avatar_${slot}_mat`, spec.npc?.color ?? this.sideColorOf?.(slot) ?? slotColor(slot));
    placeholder.material = mat;
    placeholder.isPickable = false;
    const a: Avatar = { slot, root, placeholder, mat, weaponSlot: -1, specKey, spec, standAt: performance.now(), vel: { x: 0, z: 0 }, blood: lookBlood(spec.look ?? (spec.creature ? `${NPC_LOOK_PREFIX}${spec.creature}` : undefined)), ...(spec.npc?.zombie || spec.bare ? { unarmed: true } : {}) };
    // (A file that didn't come: the body is made again a while later, as long as it is wanted. retryLoad.ts madeLater.)
    const wanted = () => !a.retired && !root.isDisposed();
    const { creature } = spec;
    if (creature) {
      void madeLater(() => this.creatures.create(creature, `creature_${slot}`, { glows: !!spec.armed }), wanted).then((ch) => {
        if (!ch) return;
        if (!wanted()) return ch.dispose();
        ch.root.parent = root;
        if (spec.size && spec.size !== 1) ch.root.scaling.setAll(spec.size);
        if (spec.armed) {
          // A player in a creature skin is drawn at about a player's height (looks only: the hitbox is the player's;
          // an imp was half a player and held its gun at your knees).
          fitPlayerSkin(ch, PLAYER.height);
        }
        a.anim = new CreatureAnimator(this.scene, ch, !!spec.armed);
        placeholder.setEnabled(false);
        this.bodyArrived(a);
        // Hand over the gun it was holding as a capsule.
        const slotNow = a.weaponSlot;
        a.weaponSlot = -1;
        if (spec.armed && slotNow >= 0) this.setAvatarWeapon(a, slotNow);
      });
      return a;
    }
    const kept = this.bodyPool.get(specKey)?.pop();
    if (kept) {
      bodyPoolStats.reused++;
      this.pooled.delete(kept);
      // A body of this look kept from an avatar that went: back in play at once (it was fitted and sized for this spec).
      kept.ch.root.parent = root;
      kept.ch.root.setEnabled(true);
      shadowOnlyEnd(kept.ch.root);
      kept.setDormant(false);
      kept.lives++;
      a.fromPool = true;
      a.bodyAt = performance.now();
      a.anim = kept;
      placeholder.setEnabled(false);
      this.bodyArrived(a);
      return a;
    }
    bodyPoolStats.built++;
    void madeLater(() => this.characters.create(spec, `char_${slot}`, wanted), wanted).then((ch) => {
      if (!ch) return;
      // Gone, or going (its cleanup may be past the animator step already): the new body goes, skeleton, clips and all.
      if (!wanted()) return ch.dispose();
      ch.root.parent = root;
      fitCharacter(ch);
      if (spec.size && spec.size !== 1) ch.root.scaling.scaleInPlace(spec.size);
      const anim = new CharacterAnimator(this.scene, ch);
      handMarksAhead(ch.meshes, (n) => ch.joints.get(n));
      // Bodies of one look share the first one's torso measurement.
      anim.torsoLook = specKey;
      torsoSkinAhead(ch.meshes, specKey);
      a.bodyAt = performance.now();
      a.anim = anim;
      if (a.culled) a.anim.setDormant(true);
      placeholder.setEnabled(false);
      this.bodyArrived(a);
      // Move the held weapon from the capsule to the hand.
      const slotNow = a.weaponSlot;
      a.weaponSlot = -1;
      if (slotNow >= 0) this.setAvatarWeapon(a, slotNow);
    });
    return a;
  }

  /** Since when the characters' maps are being rebuilt after a lost context came back (null: not now). */
  private restoringSince: number | null = null;

  /** After a lost context (tests): still waiting on characters' maps, how many wait, how many bodies are in, and the report's line. */
  contextState(): { restoring: boolean; rebuilding: number; bodies: number; losses: number; line: string } {
    let rebuilding = 0;
    let bodies = 0;
    for (const a of this.avatars.values()) {
      if (a.rebuilding) rebuilding++;
      if (a.anim) bodies++;
    }
    return { restoring: this.restoringSince !== null, rebuilding, bodies, losses: contextLossCount(), line: contextLossLine() };
  }

  /**
   * A lost WebGL context came back. Babylon rebuilds every buffer, shader and texture, but each character's KTX2
   * maps are transcoded again from their files on the way (seconds on a slow machine, more with many looks), and
   * a mesh whose maps aren't in isn't drawn at all: every character vanished until then (2026-11-27). Meanwhile each
   * one's capsule stands in, as while its files first load; the bullet holes' buffers are set again whole
   * (ImpactVisuals.restored), every other thin instance's buffers filled again from Babylon's own arrays
   * (refillThinInstances), the static shadow proxies made again from their sources and the static shadow cache's depth
   * copy made again (its framebuffers were the old context's: Atmosphere.restored, ShadowCache.restored); merged prop
   * squares are made again by their PropBatches. The performance report records the loss (contextLosses.ts).
   */
  private contextRestored(): void {
    noteContextRestored();
    // Thin instances updated in part came back as zeros (the trees, batches with levels of detail): filled again.
    refillThinInstances(this.scene);
    this.impacts.restored();
    this.atmosphere.restored();
    this.restoringSince = performance.now();
    this.checkRebuilt();
  }

  /**
   * While restoring: which characters' bodies can be drawn again (their maps in). Done when all can; the report
   * notes the time then, or after CONTEXT_REBUILD_REPORT_MS how many still wait (they keep their capsule till then).
   */
  private checkRebuilt(): void {
    let waiting = 0;
    for (const a of this.avatars.values()) {
      a.rebuilding = !!a.anim && !bodyDrawable(a.anim);
      if (a.rebuilding) waiting++;
    }
    // The report's note once (all back, or how many wait at its deadline); the bodies still waiting are checked on
    // regardless, each keeping its capsule until its maps are in (GPT graphics-recovery audit GR02).
    if (this.restoringSince !== null) {
      if (!waiting || performance.now() - this.restoringSince > CONTEXT_REBUILD_REPORT_MS) noteBodiesBack(waiting);
      if (!waiting) this.restoringSince = null;
    }
    this.bodiesWaiting = waiting > 0;
  }

  /** Some character's body is still waiting for its maps after a lost context (checkRebuilt polls while so). */
  private bodiesWaiting = false;

  /**
   * A body just put on a character (out of the body pool, or made) after a lost context this session: its maps may
   * still be being rebuilt (a pooled body's, or ones shared with a body that is), and then its capsule stays until
   * they are in, as for every character on the restore (GPT graphics-recovery audit GR02: it was switched off at once,
   * and the character drawn as nothing). Before any loss, as before: the body replaces the capsule at once.
   */
  private bodyArrived(a: Avatar): void {
    if (!a.anim || contextLossCount() === 0) return;
    a.rebuilding = !bodyDrawable(a.anim);
    if (a.rebuilding) this.bodiesWaiting = true;
  }

  /** Show a teammate marker in the team colour over the avatar (null hides it). */
  /** Slots leading their teams (rules.leaders), from the latest snapshot. */
  private leaderSlots: ReadonlySet<number> = new Set();

  setLeaders(slots: ReadonlySet<number>): void {
    this.leaderSlots = slots;
  }

  private createCrown(root: TransformNode): Mesh {
    const mesh = CreateDisc(`${root.name}_crown`, { radius: 0.16, tessellation: 5 }, this.scene);
    const mat = new StandardMaterial(`${root.name}_crownmat`, this.scene);
    mat.emissiveColor = Color3.FromHexString('#ffd23f');
    mat.disableLighting = true;
    mesh.material = mat;
    mesh.billboardMode = MeshClass.BILLBOARDMODE_ALL;
    mesh.parent = root;
    mesh.position.y = PLAYER.height + 0.68;
    mesh.isPickable = false;
    mesh.metadata = { marker: true };
    return mesh;
  }

  /** `mask`: the views that draw it (viewSeats.ts markerMask; 0: none, so there is no marker). */
  private setTag(a: Avatar, color: string | null, ins: InsigniaId | null = null, mask = DEFAULT_MASK): void {
    if (!mask) color = null;
    if (a.tag && (a.tag.color !== color || a.tag.ins !== ins)) {
      a.tag.node.dispose(false, a.tag.node instanceof MeshClass);
      a.tag = undefined;
    }
    if (!color) return;
    if (a.tag) return this.maskTag(a, mask);
    // Crowds: a plain node where the disc goes; every marker of a colour is a thin instance of one disc, placed there
    // each frame (drawTags): one draw per colour and no mesh per player for the scene to look at.
    const node = this.crowd ? new TransformNode(`${a.root.name}_tag`, this.scene) : this.tagDisc(`${a.root.name}_tag`, color, true, ins);
    if (this.crowd) {
      this.tagBatch(color, ins);
      if (isEnemyTag(color) && !ins) node.rotation.z = -Math.PI / 2;
    }
    node.billboardMode = MeshClass.BILLBOARDMODE_ALL;
    node.parent = a.root;
    node.position.y = PLAYER.height + 0.35;
    if (node instanceof MeshClass) node.isPickable = false;
    a.tag = { node, color, ins };
    this.maskTag(a, mask);
  }

  /** A marker and its halo on the views that draw them (a crowd's batch is every view's). */
  private maskTag(a: Avatar, mask: number): void {
    const node = a.tag?.node;
    if (!(node instanceof MeshClass)) return;
    if (node.layerMask !== mask) node.layerMask = mask;
    if (a.rankHalo && a.rankHalo.layerMask !== mask) a.rankHalo.layerMask = mask;
  }

  /**
   * A marker disc in a team colour. Allies: a diamond; enemies (red by default): a downward triangle, so the two read
   * apart at a glance. A soldier's is their rank badge instead (insigniaMesh.ts), on both sides, in the same colour.
   */
  private tagDisc(name: string, color: string, turned = true, ins: InsigniaId | null = null): Mesh {
    const mesh = this.tagShape(name, color, turned, ins);
    // (The water's depth map leaves it out: waterVisuals.ts depthNearWater.)
    mesh.metadata = { ...(mesh.metadata as object | null), marker: true };
    return mesh;
  }

  private tagShape(name: string, color: string, turned: boolean, ins: InsigniaId | null): Mesh {
    if (ins) return createInsigniaMesh(name, ins, color, this.scene);
    const enemy = isEnemyTag(color);
    const mesh = CreateDisc(name, { radius: enemy ? 0.13 : 0.11, tessellation: enemy ? 3 : 4 }, this.scene);
    if (enemy && turned) mesh.rotation.z = -Math.PI / 2;
    const mat = new StandardMaterial(`${name}mat`, this.scene);
    mat.emissiveColor = Color3.FromHexString(color);
    mat.disableLighting = true;
    mesh.material = mat;
    return mesh;
  }

  /** Per colour, the disc every crowd marker of that colour is a thin instance of, and their matrices. */
  private readonly tagBatches = new Map<string, { mesh: Mesh; matrices: Float32Array; count: number }>();

  /** A crowd marker's batch: by colour, and badge (a soldier's) or none (the arrow). */
  private tagBatch(color: string, ins: InsigniaId | null): { mesh: Mesh; matrices: Float32Array; count: number } {
    const key = ins ? `${color}|${ins}` : color;
    let b = this.tagBatches.get(key);
    if (!b) {
      // At the world's origin (its thin instances carry each marker's whole matrix, turned and placed by its node).
      const mesh = this.tagDisc(`tag_${key}`, color, false, ins);
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      // A handful of small discs: drawn without a bounds test (they move every frame), and they cast no shadow.
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.metadata = { ...(mesh.metadata as object | null), castsNoShadow: true };
      const matrices = new Float32Array(16 * 16);
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
      mesh.setEnabled(false);
      this.tagBatches.set(key, (b = { mesh, matrices, count: 0 }));
    }
    return b;
  }

  /**
   * Each frame after the avatars: every crowd marker drawn where its node is, as its own disc was (hidden with its
   * body, and while its player is see-through, as instances were; never your own).
   */
  private drawTags(): void {
    if (!this.tagBatches.size) return;
    for (const b of this.tagBatches.values()) b.count = 0;
    for (const a of this.avatars.values()) {
      const t = a.tag;
      if (!t || t.node instanceof MeshClass || a.hiddenSelf || (a.shown ?? 1) !== 1 || !t.node.isEnabled()) continue;
      const b = this.tagBatches.get(t.ins ? `${t.color}|${t.ins}` : t.color);
      if (!b) continue;
      if (b.matrices.length < (b.count + 1) * 16) {
        const more = new Float32Array(b.matrices.length * 2);
        more.set(b.matrices);
        b.matrices = more;
        b.mesh.thinInstanceSetBuffer('matrix', b.matrices, 16, false);
      }
      t.node.computeWorldMatrix(true).copyToArray(b.matrices, 16 * b.count++);
    }
    for (const b of this.tagBatches.values()) {
      // Kept at its last count while none show: an empty thin-instanced mesh would check its shaders as a plain one.
      b.mesh.setEnabled(b.count > 0);
      if (!b.count) continue;
      b.mesh.thinInstanceCount = b.count;
      b.mesh.thinInstanceBufferUpdated('matrix');
    }
  }

  /** Going characters' remaining steps (retireAvatar), RETIRE_MS of them a frame. */
  private readonly retiring = new FrameSpread(RETIRE_MS);

  /** Characters still being put away (tests). */
  retiringSteps(): number {
    return this.retiring.size;
  }

  /**
   * An avatar going (a body past MAX_CORPSES or sunk away, a new round, a look changed, a player gone): hidden and out
   * of every list at once, its ragdoll and the rest that ties it to the scene dropped; then over the next frames
   * (RETIRE_MS a frame) its character back in the body pool (thawing its frozen pose recomputes every joint) or
   * disposed, and its node tree. A frame that lost several bodies paid for every one (`?perfoff=bodyspread`: so again).
   */
  private retireAvatar(a: Avatar): void {
    // At once: a character still being built for it is disposed when it comes in (Avatar.retired).
    a.retired = true;
    // (Your hidden body, shadow-only: its meshes back on their masks before its character can go into the pool.)
    this.endShadowSelf(a);
    this.maskAvatar(a, -1);
    this.asMade(a);
    if (!perfOn('bodyspread') || this.scene.isDisposed) return this.disposeAvatar(a);
    if (this.fpBody?.a === a) this.dropFpBody();
    this.atmosphere.shadowless.delete(a.root);
    a.root.setEnabled(false);
    a.hitbox?.dispose();
    a.hitbox = undefined;
    a.flash?.material?.dispose();
    a.flash?.dispose();
    a.flash = undefined;
    if (a.flashRig) {
      a.flashRig.dispose();
      a.flashRig = undefined;
      this.remoteRigs--;
    }
    this.dropAvatarPair(a);
    a.ragdoll?.dispose();
    a.ragdoll = undefined;
    this.dropCanopy(a);
    this.retiring.push(
      () => {
        if (a.anim instanceof CharacterAnimator && this.keepBody(a.specKey, a.anim)) a.anim = undefined;
      },
      () => {
        a.anim?.dispose();
        a.anim = undefined;
      },
      () => {
        a.weaponNode?.dispose();
        a.weaponNode = undefined;
        disposeTree(a.root, true);
      },
    );
  }

  private disposeAvatar(a: Avatar): void {
    a.retired = true;
    this.endShadowSelf(a);
    this.asMade(a);
    if (this.fpBody?.a === a) this.dropFpBody();
    a.hitbox?.dispose();
    this.atmosphere.shadowless.delete(a.root);
    // The flash texture is shared by every flash: dispose the material, never the texture.
    a.flash?.material?.dispose();
    a.flash?.dispose();
    if (a.flashRig) {
      a.flashRig.dispose();
      this.remoteRigs--;
    }
    this.dropAvatarPair(a);
    a.ragdoll?.dispose();
    if (a.anim instanceof CharacterAnimator && this.keepBody(a.specKey, a.anim)) a.anim = undefined;
    a.anim?.dispose();
    a.weaponNode?.dispose();
    this.dropCanopy(a);
    disposeTree(a.root, true);
  }

  /** Characters kept for the next avatar of their look (BODY_POOL_PER_LOOK), by spec key. */
  private readonly bodyPool = new Map<string, CharacterAnimator[]>();
  /** Every kept body with its spec key, longest-kept first (bodyPoolTotal). */
  private readonly pooled = new Map<CharacterAnimator, string>();

  /**
   * Whether this match may keep the bigger pool (bodyPool.ts): not on a phone, a tablet or a computer short of memory,
   * nor in Roulette (`auraOf`), where every life is dealt another look and a kept body is rarely taken back.
   */
  private roomyPool(): boolean {
    return perfOn('bodyspare') && !this.auraOf && thisDevice().kind === 'desktop' && !isTouchDevice();
  }

  /** Keep a going avatar's character for reuse (taken off the avatar, hidden, its clips paused); false: pool full. */
  private keepBody(key: string, anim: CharacterAnimator): boolean {
    if (this.scene.isDisposed || anim.firstPerson || anim.ch.root.isDisposed()) return false;
    let list = this.bodyPool.get(key);
    if (!list) this.bodyPool.set(key, (list = []));
    if (list.length >= BODY_POOL_PER_LOOK) {
      bodyPoolStats.refused++;
      return false;
    }
    // Never pooled shadow-only (shadowSelf.ts): the next avatar of its look, a bot's too, was drawn without its body.
    shadowOnlyEnd(anim.ch.root);
    anim.standBy();
    anim.ch.root.parent = null;
    anim.ch.root.setEnabled(false);
    list.push(anim);
    this.pooled.set(anim, key);
    bodyPoolStats.kept++;
    const total = (bodyPoolStats.size = bodyPoolTotal(this.mostPoses, undefined, this.roomyPool()));
    // Over the total: one goes, a look's second before anybody's only one (bodyToDrop; a Map keeps the order they were put in).
    while (this.pooled.size > total) {
      bodyPoolStats.evicted++;
      const oldest = bodyToDrop(this.pooled)!;
      const itsKey = this.pooled.get(oldest)!;
      this.pooled.delete(oldest);
      const its = this.bodyPool.get(itsKey);
      const i = its ? its.indexOf(oldest) : -1;
      if (i >= 0) its!.splice(i, 1);
      if (its && !its.length) this.bodyPool.delete(itsKey);
      oldest.dispose();
    }
    return true;
  }

  // ---------------------------------------------------------------- pickups

  /**
   * A pickup as a match begins. One whose thing the match deals is nothing yet (no item): what the map placed there isn't
   * in the match, and drawn until the host's first word it had guns fetched that nobody could get.
   */
  private addPickup(e: PickupEntity, room = Infinity): void {
    const item = this.pickupsDealt.has(e.id) ? '' : e.item;
    const root = item ? createPickupVisual(this.scene, this.models, item, `pickup_${e.id}`, true, false, this.setLook, room, this.pickupBatch ?? undefined) : new TransformNode(`pickup_${e.id}`, this.scene);
    const baseY = e.position[1] + PICKUP_HOVER;
    root.position.set(e.position[0], baseY, e.position[2]);
    this.pickups.set(e.id, { root, baseY, phase: (e.position[0] * 7 + e.position[2] * 3) % (Math.PI * 2), item, placed: e.item, glowKey: lootGlowKey(item), glow: 0, room });
  }

  /** Tests (the flicker check's ring contrast, the effects checks): no pickup asks for a floor glow while this is set. */
  holdLootGlows = false;
  /** Tests: draw no dark outline under the glows (how they looked before it). */
  lootOutlines = true;
  /** Tests (ring contrast): pickups' own models hidden, their glows and outlines kept. */
  hidePickupModels = false;

  /** The glow's dark outline (lootGlow.ts): as dark as the glow is up, at the floor under the pickup; hidden with no glow. */
  private placeLootOutline(id: string, p: PickupVisual, calm: boolean): void {
    const a = this.lootOutlines && p.glowKey ? lootOutlineAlpha(p.glow, calm) : 0;
    if (a <= 0.005) {
      if (p.outline?.isEnabled()) p.outline.setEnabled(false);
      return;
    }
    if (!p.outline || p.outlineKey !== p.glowKey) {
      p.outline?.dispose(false, false);
      const radii = lootOutlineRadii(p.glowKey!, lastingFx(p.glowKey!)?.scale ?? 1);
      if (!radii) return;
      p.outline = createLootOutline(this.scene, radii[0], radii[1], `lootOutline_${id}`);
      p.outlineKey = p.glowKey!;
    }
    p.outline.setEnabled(true);
    p.outline.position.set(p.root.position.x, p.baseY - PICKUP_HOVER + 0.015, p.root.position.z);
    p.outline.visibility = a;
  }

  /** How many pickups' floor glows are drawn now (tests). */
  pickupGlows(): number {
    let n = 0;
    for (const id of this.pickups.keys()) if (this.lasting.drawn(`loot:${id}`)) n++;
    return n;
  }

  /** The item a pickup is drawn as now (tests: a random pickup shows its roll). */
  pickupItem(id: string): string | undefined {
    return this.pickups.get(id)?.item;
  }

  /**
   * Spin and bob pickups; hide the ones currently taken. `items`: random pickups holding something other than
   * what was placed (the snapshot's `pw`; null before the host's first word); a pickup whose item changed is drawn again
   * as the new one.
   */
  updatePickups(taken: ReadonlySet<string>, now: number, items: ReadonlyMap<string, string> | null): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.pickupsAt) / 1000));
    this.pickupsAt = now;
    const eyes = this.worldEyes();
    const calm = reduceFlashing();
    for (const [id, p] of this.pickups) {
      const want = items ? (items.get(id) ?? p.placed) : p.item;
      if (want !== p.item) {
        const at = p.root.position.clone();
        // Not its materials: they are shared (the model library's, the ring colours' cache), and disposing them
        // drew every other copy of that gun, your own first-person one included, in plain white.
        p.root.dispose(false, false);
        p.root = createPickupVisual(this.scene, this.models, want, `pickup_${id}`, true, false, this.setLook, p.room, this.pickupBatch ?? undefined);
        p.root.position.copyFrom(at);
        p.item = want;
        p.glowKey = lootGlowKey(want);
      }
      p.root.setEnabled(!taken.has(id) && !this.hidePickupModels);
      // The glow on the floor under it while it waits (the nearest few; the rest look as they always did).
      const pos = p.root.position;
      const glowId = `loot:${id}`;
      if (p.glowKey && !this.holdLootGlows && !taken.has(id) && eyeDistance(eyes, { x: pos.x, y: p.baseY, z: pos.z }) < LOOT_GLOW_RANGE) {
        p.glow = lootGlowLevel(p.glow, this.lasting.drawn(glowId), dt, calm);
        this.lasting.want(glowId, p.glowKey, { x: pos.x, y: p.baseY - PICKUP_HOVER + 0.02, z: pos.z }, { level: p.glow, steady: calm });
      } else p.glow = 0;
      this.placeLootOutline(id, p, calm);
      p.root.rotation.y = now * 0.0015 + p.phase;
      p.root.position.y = p.baseY + Math.sin(now * 0.003 + p.phase) * PICKUP_BOB;
    }
    // Far pickups' spin and bob are copied into the batch less often (pickupBatch.ts update): every seat's eye counts.
    this.pickupBatch?.update(this.eyesNow(), this.lodZoom);
  }

  /** Whether a pickup's part (its gun: `_gun`) is drawn now, as a mesh of its own or in the pickups' batch (tests). */
  pickupPartDrawn(id: string, part: string): boolean {
    const p = this.pickups.get(id);
    if (!p) return false;
    if (this.pickupBatch) return this.pickupBatch.draws(p.root, part);
    return p.root.getChildMeshes(false).some((m) => m.name.startsWith(`${p.root.name}${part}`) && m.getTotalVertices() > 0);
  }

  /** The pickups' batch meshes and the parts they draw (tests and the perf probe; null without the batch). */
  pickupBatchStats(): { meshes: number; parts: number } | null {
    return this.pickupBatch?.stats() ?? null;
  }

  /**
   * Weapons dropped by the fallen, as the latest snapshot lists them ([drop ID, item ID, x, y, z, yaw, and for a
   * moment after it landed the height it fell from]): new ones appear and fall to where the server put them (a short
   * fall under gravity, from where their owner died), one whose spot drops (what it lay on gone) falls to it, gone ones
   * are removed. `now`: ms (performance.now()).
   */
  updateDrops(drops: readonly (readonly [number, string, number, number, number, number, number?])[], now = performance.now()): void {
    if (!drops.length && !this.drops.size) return;
    const dt = Math.min(0.1, Math.max(0, (now - this.dropsAt) / 1000));
    this.dropsAt = now;
    const calm = reduceFlashing();
    // (Which of them still lie there is stamped on each: a set of their numbers was made anew in every picture.)
    const seen = ++this.dropsSeen;
    for (const drop of drops) {
      const id = drop[0], item = drop[1], x = drop[2], y = drop[3], z = drop[4], from = drop[6];
      let d = this.drops.get(id);
      if (!d || d.item !== item) {
        // Never the materials: they're shared (see updatePickups).
        d?.root.dispose(false, false);
        const root = createPickupVisual(this.scene, this.models, item, `drop_${id}`, true, true);
        root.rotation.y = drop[5];
        d = { root, item, y: from !== undefined && from > y ? from : y, vy: 0, seen };
        this.drops.set(id, d);
      }
      d.seen = seen;
      // Falling to its spot (DROP_GRAVITY), or lying on it.
      const falling = d.y > y + 0.01;
      dropFall(d, y, dt);
      putAt(d.root.position, x, d.y + DROP_LIE_HEIGHT, z);
      // In the air it wears Loot VFX's floating glow (`loot.air`), fading out just after it lands (decoration: the
      // nearest few; lootGlow.ts airGlowLevel). Reduce flashing: held still and dimmer, as the floor glows.
      if (falling) d.landed = undefined;
      else d.landed ??= now;
      const landed = d.landed === undefined ? null : (now - d.landed) / 1000;
      const level = airGlowLevel(landed, calm);
      const cam = this.nearEye({ x, y: d.y, z });
      if (level > 0 && !this.holdLootGlows && (x - cam.x) ** 2 + (d.y - cam.y) ** 2 + (z - cam.z) ** 2 < LOOT_GLOW_RANGE ** 2) this.lasting.want(`drop:${id}`, 'loot.air', { x, y: d.y + DROP_LIE_HEIGHT, z }, { level, steady: calm });
    }
    this.drops.forEach((d, id) => {
      if (d.seen === seen) return;
      d.root.dispose(false, false);
      this.drops.delete(id);
    });
  }

  /** Dropped weapons' heights drawn now, above the ground they lie on (tests): [drop ID, y]. */
  dropHeights(): [number, number][] {
    return [...this.drops].map(([id, d]) => [id, d.y]);
  }

  /** Dropped weapons drawn now: [drop ID, item ID] (tests). */
  dropsDrawn(): [number, string][] {
    return [...this.drops].map(([id, d]) => [id, d.item]);
  }

  // ---------------------------------------------------------------- projectiles & effects

  /** Breakable props follow the replicated state (already broken when you join). */
  applyPropStates(states: ReadonlyMap<number, readonly [number, number]>): void {
    // (`for (const [i, node] of …)` made an array for each of a map's 1,500 props in every picture.)
    this.props.forEach((node, i) => {
      const s = states.get(i);
      if (s) this.setPropShown(node, s[0] > 0);
    });
    this.breakWalls?.apply(states, this.physics);
  }

  /** Play's breakable walls (breakWallVisuals.ts), drawn apart from the level; null on a map without any. */
  breakWalls: BreakWallVisuals | null = null;

  /** A breakable prop drawn or not: its node, and its copy in a prop batch (PropBatches.shown) when it changes. */
  private setPropShown(node: TransformNode, on: boolean): void {
    if (node.isEnabled(false) === on) return;
    // Broken, or whole again at a new round: no bullet holes either way (propHoles.ts).
    this.impacts.clearPropHoles(node);
    node.setEnabled(on);
    this.propBatches?.shown(node);
  }

  /** Props carried by movers follow them (`tick` fractional, like the blocks they ride). */
  applyMoverProps(movers: Movers, tick: number): void {
    for (const t of movers.propTransforms(tick)) {
      const node = this.props.get(t.prop.i);
      if (!node) continue;
      node.position.set(t.position.x, t.position.y, t.position.z);
      const q = (node.rotationQuaternion ??= new Quaternion());
      q.set(t.rot.x, t.rot.y, t.rot.z, t.rot.w);
    }
  }

  /** A broken prop vanishes (the session adds its debris). */
  breakProp(index: number): void {
    const node = this.props.get(index);
    if (node) this.setPropShown(node, false);
  }

  /** Gravity Inverters lying armed, and those within the first camera's view (a recording's figures: perfRecorder.ts). */
  invertersLying(): { armed: number; inView: number } {
    const { visual, mine } = THROWABLE_DEFS.inverter.projectile;
    const planes = this.scene.frustumPlanes;
    let armed = 0;
    let inView = 0;
    for (const p of this.projectiles.values()) {
      if (PROJECTILE_VISUALS[p.look] !== visual || performance.now() - (p.movedAt ?? p.born) < mine!.armSeconds * 1000) continue;
      armed++;
      if (planes?.length && p.node.getChildMeshes().some((m) => m.isInFrustum(planes))) inView++;
    }
    return { armed, inView };
  }

  /**
   * `localSlot`: yours, so a stream you fire leaves your first-person gun (streamBlend.ts). (Split screen: a further
   * player's leaves the gun in their own hands too; in third person their character's, as anyone's.)
   */
  updateProjectiles(positions: ReadonlyMap<number, ProjectileSample>, localSlot = -1): void {
    const now = performance.now();
    const calm = reduceFlashing();
    for (const [id, pos] of positions) {
      let p = this.projectiles.get(id);
      if (!p) {
        const visual = PROJECTILE_VISUALS[pos[3]] ?? 'grenade';
        // (Whose a swarm rocket is comes first: the launcher's and the Bamboo Rockets' are two bodies.)
        const launched = visual === 'swarm' && !!this.swarmFx && this.swarmLaunched(pos);
        p = { node: noMarks(this.spentShots.take(visual, id, launched) ?? this.createProjectile(id, visual, launched)), look: pos[3], born: now, at: new Vector3(pos[0], pos[1], pos[2]) };
        // Its shadow, near you alone, as a gun's (its model comes later, under the node).
        if (perfOn('shotshadows')) castAsShot(p.node, visual);
        // A stream's own shot (the snapshot names its shooter) leaves the shooter's muzzle as drawn this frame.
        const shooter = pos[4];
        const own = shooter === localSlot ? 0 : this.seats.length > 1 ? this.seatOfSlot(shooter) : -1;
        if (shooter >= 0 && STREAM_VISUALS.has(visual)) p.stream = streamStart({ x: pos[0], y: pos[1], z: pos[2] }, this.muzzleAnchor({ local: own >= 0, slot: shooter, ...(own > 0 ? { seat: own } : {}) }), now);
        if (visual === 'rewind') p.dial = new RewindDial(this.scene, id, p.node);
        this.projectiles.set(id, p);
      }
      // Its heading from where the host had it (a stream piece is drawn off that path for its first moments).
      // (How far it moved since the last sample, in one vector reused for every round: no garbage per round a frame.)
      const moved = MOVED.set(pos[0] - p.at.x, pos[1] - p.at.y, pos[2] - p.at.z);
      p.at.set(pos[0], pos[1], pos[2]);
      p.node.position.copyFrom(p.at);
      const look = PROJECTILE_VISUALS[p.look];
      if (moved.lengthSquared() > 1e-6) {
        p.movedAt = now;
        p.falls = straightDown(moved);
      }
      // A flare is a small fireball in flight (Fire VFX, map.lasting `fire.ball`) and burns where it sticks (Flame FX,
      // `fire.flare`); a molotov flies as a fireball (fireFx.ts). One lasting effect a round.
      if (look === 'flare') {
        const at = { x: pos[0], y: pos[1], z: pos[2] };
        const flying = now - (p.movedAt ?? -Infinity) < FIRE_FX.stuckMs;
        if (flying) this.lasting.want(`proj:${id}`, 'fire.ball', at, ballPlace(moved, calm, p.falls));
        else this.lasting.want(`proj:${id}`, 'fire.flare', at);
        // In flight the fireball stands in for its glow (shown again where it isn't drawn, and where it sticks).
        p.node.setEnabled(!(flying && this.lasting.drawn(`proj:${id}`)));
      } else if (look === 'molotov') this.lasting.want(`proj:${id}`, 'fire.ball', { x: pos[0], y: pos[1], z: pos[2] }, ballPlace(moved, calm));
      if (look === 'flareShot') this.flareShotFx(id, p, pos, now);
      if (this.empFx.times.on(`p${id}`, now)) this.empFx.halo(`p${id}`, { x: pos[0], y: pos[1] + 0.42, z: pos[2] }, 0.13, now);
      if (look && ARSENAL_LOOKS.has(look)) animateArsenalProjectile(p.node, look, now, moved, p.born);
      // Grenades tumble while they fly and lie still where they stop.
      else if (look === 'frag' || look === 'vortexNade' || look === 'smoke') {
        if (moved.lengthSquared() > 1e-6) p.node.rotation.x += 0.3;
      }
      else if (look === 'rocket' || look === 'grenade') {
        // Point the rocket, and the launcher's 40 mm round, along its flight.
        // (Hidden until it has a heading: its first sample has none.)
        const md = (p.node.metadata ??= {}) as { aimed?: boolean };
        if (pointAlong(p.node, moved)) {
          md.aimed = true;
          p.node.setEnabled(true);
        } else if (!md.aimed) p.node.setEnabled(false);
      } else if (look === 'inverter') {
        // Armed (the host's armSeconds after it stopped): clods rise over its reach. No ring and no light of its own.
        const still = now - (p.movedAt ?? p.born);
        const arm = THROWABLE_DEFS.inverter.projectile.mine!.armSeconds * 1000;
        for (const m of p.node.getChildMeshes()) if (m.name.endsWith('_chunks')) inverterChunks(m as Mesh, id, Math.max(0, (still - arm) / 1000), now / 1000);
      } else if (p.dial) {
        // A Rewind Mine: flat as it flies, turning; lying, its dial says how far it is (rewindMine.ts).
        const flying = moved.lengthSquared() > 1e-6;
        if (flying) p.node.rotation.y -= 0.2;
        const still = now - (p.movedAt ?? p.born);
        p.dial.update(flying ? 0 : still, now, calm);
        const step = still < REWIND_ARM_MS ? -1 : Math.floor((still - REWIND_ARM_MS) / 1000);
        if (step > (p.step ?? -1) && p.node.isEnabled()) this.onRewindTick?.({ x: pos[0], y: pos[1], z: pos[2] }, step === 0);
        p.step = step;
      } else if (look === 'mine') {
        // Blink once armed (Reduce flashing: a gentle pulse, once a second at most).
        const light = p.node.getChildMeshes().find((m) => m.name.endsWith('_light'));
        if (light) {
          const blink = indicator(now / 1000, 1000 / 700);
          light.setEnabled(now - (p.armFrom ?? p.born) > 1200 && blink.on);
          light.visibility = blink.level;
        }
      } else p.node.scaling.setAll(1 + Math.sin(now * 0.03) * 0.12);
    }
    for (const [id, p] of this.projectiles) {
      if (!positions.has(id)) {
        // (Where it ended: oil catching fire now caught there.)
        this.zoneVisuals.hint(p.node.position);
        if (p.dial) this.rewinds.gone({ x: p.at.x, y: p.at.y, z: p.at.z });
        if (!this.spentShots.keep(PROJECTILE_VISUALS[p.look] ?? 'grenade', p.node)) p.node.dispose();
        this.projectiles.delete(id);
        this.swarmFx?.gone(id);
        this.empFx.times.drop(`p${id}`);
      }
    }
  }

  /**
   * The Airstrike Flare's shot, in flight and where it lands to mark the strike: the pack's flame as a steady point of
   * light, a thin column of its smoke rising off it, and a few sparks fizzing (Reduce flashing: a steady glow; the sparks
   * fewer and slower, never a flash).
   */
  private flareShotFx(id: number, p: { node: TransformNode; born: number; spark?: number }, pos: readonly number[], now: number): void {
    const at = { x: pos[0]!, y: pos[1]!, z: pos[2]! };
    this.lasting.want(`proj:${id}`, 'fire.flare', at);
    this.lasting.want(`smoke:${id}`, 'smoke.flare', at);
    const every = reduceFlashing() ? 420 : 140;
    if (now - (p.spark ?? 0) >= every) {
      p.spark = now;
      this.impacts.sparkBurst(at, reduceFlashing() ? 1 : 2, 1.6);
    }
  }

  /**
   * A projectile's material, one per name for the scene (`emissive`: a glow of that strength, else a plain solid). A
   * fresh one for every round (each rocket three, each plasma bolt one: 8 a second from one plasma rifle) was never
   * freed with the round and piled up (materials 1,622 to 2,357 over a few seconds of the owner's recording of
   * 2026-12-08), and each one made marks every mesh in the scene for a check as it was set up.
   * `?perfoff=streamfx`: a fresh one each time, as before.
   */
  private projMat(name: string, hex: string, emissive?: number): StandardMaterial {
    if (!STREAM_FX) return emissive === undefined ? solid(this.scene, name, hex) : glow(this.scene, name, hex, emissive);
    let m = this.projMats.get(name);
    if (!m) this.projMats.set(name, (m = emissive === undefined ? solid(this.scene, name, hex) : glow(this.scene, name, hex, emissive)));
    return m;
  }

  private readonly projMats = new Map<string, StandardMaterial>();

  private createProjectile(id: number, look: (typeof PROJECTILE_VISUALS)[number], launched = false): TransformNode {
    if (look === 'spear') return this.spearProjectile(id);
    if (look === 'slime') return this.slimeProjectile(id);
    if (look === 'swarm') return this.swarmProjectile(id, launched);
    const kind = THROWN_KINDS.get(look);
    const thrown = kind ? throwableModel(kind, this.setLook) : null;
    if (thrown) return this.thrownProjectile(id, look, thrown);
    if (ARSENAL_LOOKS.has(look)) return createArsenalProjectile(this.scene, id, look);
    const node = keepSplatsOff(new TransformNode(`proj_${id}`, this.scene));
    const model = look === 'grenade' ? ROUND_40MM_MODEL : null;
    if (model) {
      void this.models.instantiate(model, `${look}_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        m.parent = node;
      }, () => undefined);
    } else if (look === 'rocket') {
      const body = CreateCylinder(`rocket_${id}`, { diameter: 0.14, height: 0.6, tessellation: 10 }, this.scene);
      body.rotation.x = Math.PI / 2;
      body.material = this.projMat('rocketMat', '#6e7a5c');
      body.parent = node;
      const tip = CreateSphere(`rocketTip_${id}`, { diameter: 0.15, segments: 6 }, this.scene);
      tip.position.z = 0.3;
      tip.material = this.projMat('rocketTipMat', '#c8342a');
      tip.parent = node;
      const flame = createRocketFlame(this.scene, `rocketFlame_${id}`, this.projMat('rocketFlameMat', '#ffb347', 1));
      flame.position.z = -0.38;
      flame.parent = node;
      // The owner's PG-7V round (0.7 m, centred, its nose along +z) replaces the coded body once it loads; the flame
      // moves back behind its fins.
      void this.models.instantiateWhole(PG7_ROCKET_MODEL, `rocketModel_${id}`).then((m) => {
        if (node.isDisposed()) return m.dispose();
        m.parent = node;
        body.setEnabled(false);
        tip.setEnabled(false);
        flame.position.z = -0.5;
      }, () => undefined);
    } else if (look === 'mine') {
      const disc = CreateCylinder(`mine_${id}`, { diameter: 0.34, height: 0.09, tessellation: 16 }, this.scene);
      disc.material = this.projMat('mineMat', '#3c4038');
      disc.parent = node;
      // The anti-tank mine model (Guns & Explosives pack, CC0) replaces the plain disc once it loads.
      void this.models.instantiate('guns/at_mine.glb', `mineModel_${id}`).then((model) => {
        if (node.isDisposed()) return model.dispose();
        model.parent = node;
        disc.setEnabled(false);
      }, () => undefined);
      const light = CreateSphere(`mine_${id}_light`, { diameter: 0.07, segments: 6 }, this.scene);
      light.position.y = 0.1;
      light.material = this.projMat('mineLightMat', '#ff3b3b', 1);
      light.parent = node;
      light.setEnabled(false);
    } else if (look === 'frost') {
      // The Freeze Ray's freeze blast: a slow pale ball of cold with a faint shell round it (no glow to speak of: calm).
      const ball = CreateSphere(`frost_${id}`, { diameter: 0.34, segments: 8 }, this.scene);
      ball.material = this.projMat('frostCoreMat', '#e6f8ff');
      ball.parent = node;
      const shell = CreateSphere(`frost_${id}_shell`, { diameter: 0.56, segments: 8 }, this.scene);
      shell.material = this.projMat('frostShellMat', '#9fe8ff', 0.35);
      shell.parent = node;
    } else {
      // Plasma bolt or charged orb: a glowing ball.
      const ball = CreateSphere(`${look}_${id}`, { diameter: look === 'orb' ? 0.55 : 0.2, segments: 8 }, this.scene);
      ball.material = this.projMat(`${look}Mat`, look === 'orb' ? '#9b7dff' : '#7dffb0', 1);
      ball.parent = node;
    }
    for (const m of node.getChildMeshes()) m.isPickable = false;
    return node;
  }

  /**
   * A thrown grenade, in flight and where it lies: its throwable's model (instanced: a bot match throws dozens; whole, as
   * hands and pickups have it, so it catches shadows and its shaders are built by then), the
   * shapes drawn in code until it loads (and if it can't). The sticky grenade keeps its blinking light on top.
   */
  private thrownProjectile(id: number, look: (typeof PROJECTILE_VISUALS)[number], model: string): TransformNode {
    const coded = ARSENAL_LOOKS.has(look);
    const node = keepSplatsOff(coded ? createArsenalProjectile(this.scene, id, look) : new TransformNode(`proj_${id}`, this.scene));
    if (look === 'rewind') plainDisc(this.scene, `rewindDisc_${id}`, node);
    const shapes = node.getChildMeshes().filter((m) => !m.name.endsWith('_light'));
    if (look === 'inverter') {
      // Clods of dirt and grit lifted off the ground inside its reach (owner, 2026-12-17: "chunks of dirt or debris
      // the rise up"): thin instances of one rough stone, one draw a mine (updateProjectiles moves them).
      const chunks = CreateIcoSphere(`inverter_${id}_chunks`, { radius: 1, subdivisions: 1, flat: true }, this.scene);
      chunks.material = this.projMat('inverterChunkMat', INVERTER_CHUNK);
      chunks.isPickable = false;
      chunks.alwaysSelectAsActiveMesh = true;
      const matrices = new Float32Array(16 * INVERTER_CHUNKS);
      chunks.metadata = { castsNoShadow: true, matrices };
      chunks.thinInstanceSetBuffer('matrix', matrices, 16, false);
      chunks.setEnabled(false);
      chunks.parent = node;
    }
    void this.models.instantiateWhole(model, `thrown_${id}`).then(
      (m) => {
        if (node.isDisposed()) return m.dispose();
        // A model drawn at a size no throwable has (a rig whose units were read wrong: the sheep once drew 7 mm tall)
        // is dropped, and the shapes drawn in code stay.
        // (By its longest side: a stick of dynamite is 3 cm tall.)
        const size = m.getHierarchyBoundingVectors(true);
        const longest = Math.max(size.max.x - size.min.x, size.max.y - size.min.y, size.max.z - size.min.z);
        if (!(longest > 0.05 && longest < 5)) return m.dispose();
        m.parent = node;
        // The Ammo Box Kit flies as the small crate it is in the hand (its model is the full-size one).
        if (model === AMMO_BOX_MODEL) m.scaling.setAll(AMMO_BOX_KIT_SCALE);
        // A sheep's position is on the ground (arsenalVisuals SHEEP_LIFT): its model, centred on its bounds, is raised.
        if (look === 'sheep') m.position.y = (THROWABLE_DEFS.sheep.view?.fit ?? 0) / 2;
        // A Gravity Inverter sits on its base (the host has it 6 cm off the surface it stuck to).
        if (look === 'inverter' || look === 'rewind') m.position.y = (size.max.y - size.min.y) / 2 - 0.06;
        for (const s of shapes) s.setEnabled(false);
        if (m.getChildMeshes(false).some((c) => c.skeleton)) this.skinnedThrown.add(m);
        // The sticky grenade's light sits on the model's top (models are built centred on their bounds).
        const light = node.getChildMeshes().find((c) => c.name.endsWith('_light'));
        if (light) {
          const b = m.getHierarchyBoundingVectors(true);
          light.position.y = (b.max.y - b.min.y) / 2 + 0.01;
        }
      },
      () => undefined,
    );
    for (const m of node.getChildMeshes()) m.isPickable = false;
    return node;
  }

  /** How many grenades in flight or lying are drawn with their throwable's model (tests). */
  thrownModelsDrawn(): number {
    let n = 0;
    for (const p of this.projectiles.values()) if (p.node.getChildren((c) => c.name.startsWith('thrown_'), true).length) n++;
    return n;
  }

  /** How tall (m) each grenade in flight or lying is drawn by its throwable's model, by its look (tests). */
  thrownModelSizes(): { look: string; tall: number }[] {
    const out: { look: string; tall: number }[] = [];
    for (const p of this.projectiles.values()) {
      const m = p.node.getChildren((c) => c.name.startsWith('thrown_'), true)[0] as TransformNode | undefined;
      if (!m) continue;
      for (const c of m.getChildMeshes()) if (c.skeleton) c.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
      const b = m.getHierarchyBoundingVectors(true);
      out.push({ look: PROJECTILE_VISUALS[p.look] ?? '?', tall: +(b.max.y - b.min.y).toFixed(3) });
    }
    return out;
  }

  /**
   * A thrown spear, in flight and stuck where it lands: the Spear's own model (instanced: spears-only matches throw
   * dozens), its tip where the plain shapes' tip is (a little ahead of the point the sim moves); the shapes until it loads.
   */
  private spearProjectile(id: number): TransformNode {
    const node = createArsenalProjectile(this.scene, id, 'spear');
    const shapes = node.getChildMeshes();
    void this.models.instantiateWhole(getWeapon('core.spear').view.model, `spearModel_${id}`).then((model) => {
      if (node.isDisposed()) return model.dispose();
      // (At its size in a hand, view.modelScale3p, the tip measured as drawn.)
      scaleWeaponModel(model, getWeapon('core.spear'));
      const tip = model.getHierarchyBoundingVectors(true).max.z;
      model.parent = node;
      model.position.z = SPEAR_TIP_AHEAD - tip;
      for (const m of shapes) m.setEnabled(false);
    }, () => undefined);
    return node;
  }

  /**
   * The Heart Taser's healing slime in flight: its model (the Meshy community slime, guns/slime.glb), a soft pink blob
   * until it loads. Steady, no glow or flicker (Reduce flashing has nothing to calm).
   */
  private slimeProjectile(id: number): TransformNode {
    const node = createArsenalProjectile(this.scene, id, 'slime');
    const shapes = node.getChildMeshes();
    void this.models.instantiateWhole('guns/slime.glb', `slimeModel_${id}`).then((model) => {
      if (node.isDisposed()) return model.dispose();
      model.parent = node;
      for (const m of shapes) m.setEnabled(false);
    }, () => undefined);
    return node;
  }

  /**
   * A Swarm Launcher rocket in flight: the owner's Micro Swarm Rocket model (instanced: a volley is several), its
   * exhaust kept from the shapes drawn in code (steady, no flicker), the coded body until it loads.
   */
  private swarmProjectile(id: number, launched = false): TransformNode {
    const node = createArsenalProjectile(this.scene, id, 'swarm', launched);
    const body = node.getChildMeshes().filter((m) => !m.name.startsWith('swarmFlame_'));
    // (The launcher's own flame and trail are drawn with all the others': swarmFx.ts.)
    if (launched) (node.metadata ??= {} as { launched?: boolean }).launched = true;
    void this.models.instantiateWhole(MICRO_ROCKET_MODEL, `swarmModel_${id}`).then((model) => {
      if (node.isDisposed()) return model.dispose();
      model.parent = node;
      for (const m of body) m.setEnabled(false);
    }, () => undefined);
    return node;
  }

  /**
   * Is a rocket that starts at `from` the Swarm Launcher's? The Bamboo Rockets look the same to the match, and keep the
   * flame they have: the gun in its shooter's hands says (the snapshot names them), or, not one of the two any more,
   * whoever stands nearest with either.
   */
  private swarmLaunched(from: readonly number[]): boolean {
    const by = this.avatars.get(from[4] ?? -1);
    const held = by && by.weaponSlot > 0 ? weaponByCode(by.weaponSlot) : undefined;
    if (held?.projectile?.visual === 'swarm') return held.id === SWARM_LAUNCHER;
    let best = Infinity;
    let launcher = false;
    for (const a of this.avatars.values()) {
      const id = a.weaponSlot > 0 ? weaponByCode(a.weaponSlot)?.id : undefined;
      if (!id || weaponByCode(a.weaponSlot)?.projectile?.visual !== 'swarm') continue;
      const { x, y, z } = a.root.position;
      const d = (x - from[0]!) ** 2 + (y - from[1]!) ** 2 + (z - from[2]!) ** 2;
      if (d < best) (best = d), (launcher = id === SWARM_LAUNCHER);
    }
    for (const seat of this.seats) {
      const def = seat.viewWeapon ? getWeapon(seat.viewWeapon) : undefined;
      if (def?.projectile?.visual !== 'swarm') continue;
      const { x, y, z } = seat.camera.globalPosition;
      const d = (x - from[0]!) ** 2 + (y - from[1]!) ** 2 + (z - from[2]!) ** 2;
      if (d < best) (best = d), (launcher = def.id === SWARM_LAUNCHER);
    }
    return launcher;
  }

  /** A volley leaves the Swarm Launcher whose muzzle is at `at` in `node`'s space: a flame at each of its four tubes. */
  private swarmLeaves(node: TransformNode, at: Vector3, own = false): void {
    const tubes = SWARM_TUBES.map(([x, y]) => [at.x + x, at.y + y, at.z] as const);
    this.swarmFx!.leave(() => (node.isDisposed() || !node.isEnabled() ? null : node.computeWorldMatrix(true)), tubes, performance.now(), reduceFlashing(), own);
  }

  /** How many thrown spears are drawn with their model (tests). */
  spearModelsDrawn(): number {
    let n = 0;
    for (const p of this.projectiles.values()) if (p.node.getChildren((c) => c.name.startsWith('spearModel_'), true).length) n++;
    return n;
  }

  /**
   * How strongly a blast at `at` shows (0..1): 1, or with flashing reduced less the nearer it is to the camera (a blast
   * filling the view is the full-screen flash the setting caps; reduceFlashing.ts blastStrength).
   */
  private blastStrength(at: Vec3, radius: number): number {
    if (!reduceFlashing()) return 1;
    const cam = this.nearEye(at);
    return blastStrength(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z), radius);
  }

  /**
   * How big a blast at `at` is drawn (times its usual): 1, or with flashing reduced smaller the nearer it is to the
   * camera, so the camera never sits inside its fireball (reduceFlashing.ts blastSize).
   */
  private blastSize(at: Vec3, radius: number): number {
    if (!reduceFlashing()) return 1;
    const cam = this.nearEye(at);
    return blastSize(Math.hypot(cam.x - at.x, cam.y - at.y, cam.z - at.z), radius);
  }

  /** The Binbun explosion for a blast (content/vfx.json map.explosions: by weapon, its projectile, the kind), sized to its radius. */
  private blastFx(at: Vec3, radius: number, weapon: string | undefined, kind: string | null, minScale: number): boolean {
    // Nothing under it within a couple of metres: an air burst.
    const airborne = kind !== 'vehicle' && !this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2.2);
    const fx = explosionFor(weapon, airborne ? 'air' : kind, (id) => CORE_WEAPONS[id]);
    const y = airborne ? at.y : at.y - 0.3;
    // Reduce flashing: dimmed and drawn smaller near the camera, and brought up over a few frames instead of popping in white.
    const calm = reduceFlashing() ? { gain: this.blastStrength(at, radius), fadeIn: BLAST_FADE_IN } : {};
    const scale = Math.max(minScale, radius * fx.scale) * this.blastSize(at, radius);
    // (`blast`: every frame in view however far, with fewer, larger particles far off: frameGovernor.ts farBlastShare.)
    const played = this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, y, at.z), { scale, blast: true, ...(fx.tint ? { tint: fx.tint } : {}), ...calm });
    this.heatHaze?.blast({ x: at.x, y, z: at.z }, radius);
    // From inside its smoke the view hazes over a little (updateSmokeFog: a dark grey, eased in and out).
    if (played) this.blastHaze.push({ x: at.x, y: y + scale * 0.6, z: at.z, radius: scale * BLAST_HAZE.reach, born: performance.now() });
    return played;
  }

  /** Blasts whose smoke hazes the view from inside (updateSmokeFog, blastHaze.ts), newest last. */
  private blastHaze: BlastSmoke[] = [];
  /** What blasts leave: scorch, small fires, smoke, debris, dust, bent grass (blastMarks.ts). */
  blastMarks!: BlastMarks;

  /** A blast's weapon sets fire (an incendiary, a molotov, a flare). */
  private incendiary(weapon: string | undefined): boolean {
    if (!weapon) return false;
    const def = CORE_WEAPONS[weapon];
    if (def?.projectile?.ignites || def?.alt?.projectile?.ignites) return true;
    const t = Object.values(THROWABLE_DEFS).find((x) => weapon === x.kind || weapon.endsWith(`.${x.kind}`) || weapon.endsWith(`:${x.kind}`));
    return !!t?.projectile?.ignites;
  }

  /** What a weapon's blast leaves (blastMarks.ts): a fire's mark for what burns and for hot bolts, a rocket's, else a burst's. */
  private blastKind(weapon: string | undefined): BlastKind {
    if (this.incendiary(weapon)) return 'burn';
    const visual = weapon ? CORE_WEAPONS[weapon]?.projectile?.visual : undefined;
    return visual === 'rocket' || visual === 'swarm' ? 'rocket' : visual === 'plasma' || visual === 'vortex' || visual === 'flare' ? 'burn' : 'burst';
  }

  explosion(at: Vec3, radius: number, weapon?: string): void {
    // Goo and acid have their own burst, never a blast (with the streams' splashes switched off they still come here).
    if (chemKindOf(splashSpecOf(weapon, radius, (id) => CORE_WEAPONS[id])?.visual)) {
      this.splash(at, radius, weapon);
      return;
    }
    this.zoneVisuals.hint(at);
    const airborne = !this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: -1, z: 0 }, 2.2);
    this.blastMarks.blast(at, radius, { incendiary: this.incendiary(weapon), airborne, kind: this.blastKind(weapon) });
    this.flashLights.blast(at, radius, reduceFlashing() ? this.blastStrength(at, radius) : 1);
    // A Swarm rocket's adds a few small sparks, near you alone (Reduce flashing: two; Low: none, it keeps to the flames).
    if (this.swarmFx && weapon === SWARM_LAUNCHER && this.atmosphere.quality !== 'low' && Vector3.DistanceSquared(this.nearEye(at), new Vector3(at.x, at.y, at.z)) < 40 * 40) this.impacts.sparkBurst(at, reduceFlashing() ? 2 : 3, 2.4);
    // Binbun's explosion for this blast (godotVfx.ts), sized to it; the plain fireball until its pack is in.
    if (this.blastFx(at, radius, weapon, null, 0.5)) return;
    // The plain fireball: also what a big fight gets once the one-shot effects are at their cap (GodotVfx.play), so it
    // is cheap: a copy of one sphere in one shared material, faded by its own visibility. Built afresh for each blast
    // (a sphere's vertices and a material, which marks every mesh in the scene for a check as it is set up), it took
    // 35-60 ms a blast on CI's software page and fed a garbage collection (perf budget "starting explosion", frost_basin,
    // runs 46102299426 and 46141903583).
    const ball = this.plainBlast().clone('boom');
    ball.setEnabled(true);
    ball.position.set(at.x, at.y, at.z);
    const strength = this.blastStrength(at, radius);
    const size = this.blastSize(at, radius);
    // Reduce flashing: it fades in over the first third of its life instead of starting at full.
    const rise = strength < 1 || reduceFlashing() ? 0.3 : 0;
    const shown = (f: number) => 0.85 * strength * (1 - f) * (rise ? Math.min(1, f / rise) : 1);
    ball.visibility = shown(0);
    this.effects.push({
      mesh: ball,
      born: performance.now(),
      ttl: 380,
      shared: true,
      update: (f) => {
        ball.scaling.setAll(radius * 2 * size * (0.3 + 0.7 * Math.sqrt(f)));
        ball.visibility = shown(f);
      },
    });
  }

  /**
   * A small splash (fxMap.ts smallSplash: a goo blob, an acid bubble's pop, a plasma bolt's):
   * its own small impact (content/vfx.json map.splashes), a minor effect, at most `minScale`. No blast: no fireball, no
   * blast marks or light, nothing thrown, no haze, and past the effects' cap nothing (the round's own look and the
   * zone or status it leaves carry it). Reduce flashing: dimmed and faded in (the session also lets through only one
   * every 0.4 s per shooter).
   */
  splash(at: Vec3, radius: number, weapon: string | undefined): void {
    // (Oil near a flame catches where the flame reached it.)
    this.zoneVisuals.hint(at);
    const fx = splashFor(weapon, radius, (id) => CORE_WEAPONS[id]);
    const calm = reduceFlashing() ? { gain: Math.min(SPLASH_CALM_GAIN, this.blastStrength(at, radius)), fadeIn: BLAST_FADE_IN } : {};
    const scale = Math.max(SPLASH_MIN_SCALE, radius * fx.scale) * this.blastSize(at, radius);
    if (this.vfx.play(fx.pack, fx.effect, new Vector3(at.x, at.y, at.z), { scale, minor: true, ...(fx.tint ? { tint: fx.tint } : {}), ...(fx.anim ? { anim: fx.anim } : {}), ...calm })) this.splashesPlayed++;
    // The Goo Gun's and Acid Blaster's own bursts (chemBurst.ts): goo splats pink and sticks, acid bursts green into its
    // gas cloud. Laid even when the effects are at their cap (the splash above is dropped first), so goo still sticks.
    const spec = splashSpecOf(weapon, radius, (id) => CORE_WEAPONS[id]);
    const chem = chemKindOf(spec?.visual);
    if (chem) this.chemBurst.burst(chem, at, radius, spec?.zone?.radius ?? 0);
  }

  /** The Goo Gun's and Acid Blaster's own bursts (chemBurst.ts). */
  chemBurst!: ChemBursts;

  /** Small splashes drawn (tests: the flicker check's `goostream`). */
  splashesPlayed = 0;

  /** The plain fireball every fallback blast copies (out of the scene's drawing itself), made on first use. */
  private plainBall: Mesh | null = null;

  private plainBlast(): Mesh {
    if (this.plainBall && !this.plainBall.isDisposed()) return this.plainBall;
    const ball = noMarks(CreateSphere('boomBase', { diameter: 1, segments: 12 }, this.scene));
    ball.material = glow(this.scene, 'boomMat', '#ffb347', 1);
    ball.isPickable = false;
    ball.setEnabled(false);
    return (this.plainBall = ball);
  }

  /**
   * A vehicle blowing up, in layers: a white-hot flash, a fireball that
   * swells past the blast radius with smaller balls of flame bursting round
   * it, a shockwave ring racing out along the ground, a spray of sparks,
   * charred chunks thrown out on the effects physics, and a column of black
   * smoke. Nearby cameras shake (the caller does that and the sound).
   */
  vehicleExplosion(at: Vec3, radius: number): void {
    const now = performance.now();
    this.blastFx(at, radius, undefined, 'vehicle', 0.8);
    // What it leaves: a big scorch, its wreck's small fires, smoke, debris and dust (blastMarks.ts).
    this.blastMarks.blast(at, radius, { incendiary: true });
    this.flashLights.blast(at, radius * 1.3, reduceFlashing() ? this.blastStrength(at, radius) : 1);
    // Reduce flashing: no white-hot flash, the fireballs dimmed near the camera and faded in.
    const calm = reduceFlashing();
    const strength = this.blastStrength(at, radius);
    const ball = (name: string, hex: string, centre: Vec3, size: number, delay: number, ttl: number, a0: number) => {
      const alpha = a0 * strength;
      const mesh = CreateSphere(name, { diameter: 1, segments: 10 }, this.scene);
      const mat = glow(this.scene, `${name}Mat`, hex, 1);
      mesh.material = mat;
      mesh.position.set(centre.x, centre.y, centre.z);
      mesh.isPickable = false;
      mesh.scaling.setAll(0.01);
      this.effects.push({
        mesh,
        born: now + delay,
        ttl,
        update: (f) => {
          if (f < 0) return void mesh.scaling.setAll(0.01);
          mesh.scaling.setAll(size * (0.25 + 0.75 * Math.sqrt(f)));
          mesh.position.y = centre.y + f * size * 0.25;
          mat.alpha = alpha * (1 - f) * (1 - f * 0.3) * (calm ? Math.min(1, f / 0.25) : 1);
        },
      });
    };
    if (!calm) ball('boomFlash', '#fff4c8', at, radius * 1.1, 0, 160, 1);
    ball('boomCore', '#ffb347', at, radius * 1.6, 20, 650, 0.9);
    ball('boomOuter', '#e8541c', at, radius * 2.1, 60, 900, 0.55);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.random();
      const d = radius * (0.35 + Math.random() * 0.4);
      ball('boomBurst', i % 2 ? '#ff8a2a' : '#ffcf5a', { x: at.x + Math.cos(a) * d, y: at.y + Math.random() * radius * 0.5, z: at.z + Math.sin(a) * d }, radius * (0.6 + Math.random() * 0.4), 80 + i * 55, 520, 0.85);
    }
    // Shockwave: a flat ring racing out along the ground.
    const { ring, grow } = createBoomRing(this.scene);
    ring.position.set(at.x, at.y - 0.3, at.z);
    this.effects.push({ mesh: ring, born: now, ttl: 480, update: (f) => grow(f, radius, strength) });
    this.impacts.sparkBurst(at, 40, 9);
    vehicleDebris(radius).forEach((b, i) => this.debris(at, i ? '#6b2a12' : '#26221f', b.size, b.count, b.speed));
    for (let i = 0; i < 10; i++) {
      const p = { x: at.x + (Math.random() - 0.5) * radius, y: at.y + Math.random() * radius * 0.6, z: at.z + (Math.random() - 0.5) * radius };
      this.impacts.puff(p, i % 3 ? '#1b1917' : '#3a3633', radius * (0.5 + Math.random() * 0.4), 2.2 + Math.random() * 1.5, 1.6 + Math.random());
    }
  }


  /**
   * You were hit (owner, 2026-11-16): the view kicks a little, up and away from the round (`side`: -1 it came from
   * the left .. 1 the right), by `power` (stopping power times the hit's share). Calmer with Reduce flashing on.
   */
  hitKick(power: number, side: number): void {
    const amount = shakeScale();
    if (amount <= 0) return;
    this.hitKickState = addKick(this.hitKickState, performance.now() / 1000, power, side, reduceFlashing(), amount);
  }


  /** Shake the camera (0..1; explosions and crashes near you, a heavy round leaving the barrel), by the Camera shake setting. */
  shake(amount: number): void {
    // Every source's amount is in cameraShake.ts; Off keeps none (and drops what is still settling).
    this.shakeAmount = addShake(this.currentShake(), amount);
    this.shakeAt = performance.now();
  }

  private currentShake(): number {
    return shakeLeft(this.shakeAmount, performance.now() - this.shakeAt);
  }

  /**
   * A breakable wall giving way (shared sim/breakWalls.ts): chunks in its colour along the hole, low and spread, and
   * the wall's sound from the session. Nothing bright: Reduce flashing has nothing to calm (the chunks are the wall's
   * colour, unlit by the blast). `front`: the colour of the front that goes with it; every other burst is of that.
   */
  wallBreak(wall: WallSection, color: string, front = color): void {
    const b = wall.bounds;
    const alongX = b.half.x >= b.half.z;
    const span = Math.max(0.5, (alongX ? b.half.x : b.half.z) - 0.8);
    const foot = b.center.y - b.half.y;
    const n = Math.max(2, Math.min(5, Math.round(span)));
    for (let k = 0; k < n; k++) {
      const u = n === 1 ? 0 : -span + (2 * span * k) / (n - 1);
      const at = { x: b.center.x + (alongX ? u : 0), y: foot + 1.2, z: b.center.z + (alongX ? 0 : u) };
      this.debris(at, k % 2 ? front : color, 0.6, 7, 1.1);
    }
  }

  /**
   * A worn shield broke (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): it bursts into chunks of its own colour
   * where it was (cosmetic bodies that bounce and settle: debris), sized to it. No flash, no light: Reduce flashing has
   * nothing to calm.
   */
  shieldBreak(at: Vec3, def: WeaponDefinition | undefined): void {
    const size = def?.guard ? Math.max(def.guard.size[0], def.guard.size[1]) * 0.45 : 0.4;
    this.debris(at, shieldDebrisColour(def), size, 14, 1.15);
  }

  /** Small chunks far off have no body (farChunks.ts; `?perfoff=farchunks`). */
  farChunks = perfOn('farchunks');
  private readonly chunkRays = new ChunkRays();

  /** Every view of this page as it is now, its zoom too. */
  private chunkViews(): ChunkView[] {
    const height = this.scene.getEngine().getRenderHeight();
    return this.seats.map(({ camera }) => {
      const p = camera.globalPosition;
      return { x: p.x, y: p.y, z: p.z, height: height * camera.viewport.height, fov: camera.fov };
    });
  }

  /** Chunks flying out of a broken crate, barrel or wall: real little bodies that bounce and settle (falls back to a canned arc without physics). */
  debris(at: Vec3, color: string, size: number, count = 10, speed = 1): void {
    // While the frame governor cuts, a far burst throws fewer chunks that lie a shorter time (frameGovernor.ts
    // governedDebris; near ones as ever). Cosmetic bodies: nothing the game plays by reads them.
    const share = governedDebris(this.nearEye(at), at);
    if (share < 1) count = Math.max(2, Math.round(count * share));
    const life = share < 1 ? Math.max(1.5, DEBRIS_LIFE * share) : undefined;
    const views = this.farChunks && this.physics ? this.chunkViews() : null;
    for (const c of debrisBurst(at, size, count, speed)) {
      const s = c.size;
      const chunk = this.debrisChunk(color, s);
      const v = new Vector3(c.vel.x, c.vel.y, c.vel.z);
      const spin = new Vector3(c.spin.x, c.spin.y, c.spin.z);
      if (views && chunkPixels(c.start, s, views) < FAR_CHUNK_PIXELS) {
        chunk.position.set(c.start.x, c.start.y, c.start.z);
        const arc = new ChunkArc(c.start.x, c.start.y, c.start.z, v.x, v.y, v.z, c.spin, s / 2, at.y);
        this.chunkRays.add(arc);
        this.debrisBodies.push({ mesh: chunk, arc, born: performance.now(), scale: s, ...(life ? { life } : {}) });
        continue;
      }
      if (this.physics) {
        // Out of the ground first: a chunk started under the terrain's surface falls out of the world.
        const p = this.physics.clearOfGround(at, c.start, s / 2);
        const body = this.physics.addBody({ kind: 'box', half: { x: s / 2, y: s / 2, z: s / 2 } }, p, { x: 0, y: 0, z: 0, w: 1 }, 'debris', { vel: v, spin, density: 0.6 });
        chunk.position.set(p.x, p.y, p.z);
        this.debrisBodies.push({ mesh: chunk, body, born: performance.now(), scale: s, ...(life ? { life } : {}) });
        continue;
      }
      const start = new Vector3(c.start.x, c.start.y, c.start.z);
      // The material is the debris box's, shared by every chunk (`shared`: the effect leaves it when it ends).
      this.effects.push({
      mesh: chunk,
      born: performance.now(),
      ttl: 900,
      shared: true,
      update: (f) => {
        const t = f * 0.9;
        chunk.position.set(start.x + v.x * t, Math.max(0.05 + at.y - size, start.y + v.y * t - 10 * t * t), start.z + v.z * t);
        chunk.rotation.set(spin.x * t, spin.y * t, spin.z * t);
        chunk.scaling.setAll(s * (f > 0.7 ? (1 - f) / 0.3 : 1));
      },
    });
    }
    // At most DEBRIS_MAX lie about: a busy fight's blasts (each throws 9-14) went into the hundreds, a body each.
    const over = debrisOverCap(this.debrisBodies, DEBRIS_MAX);
    if (over.length) {
      const gone = new Set(over);
      for (const i of over) {
        const d = this.debrisBodies[i]!;
        d.mesh.dispose();
        if (d.body) this.physics?.remove(d.body);
      }
      this.debrisBodies = this.debrisBodies.filter((_, i) => !gone.has(i));
    }
  }

  /**
   * One debris chunk of `size` m in `color`: an instance of the unit debris box (its colour per instance, as blood's
   * drops are), so every chunk lying about is drawn in one call a pass, not one each with a material of its own.
   */
  private debrisChunk(color: string, size: number): BatchPiece {
    let batch = this.debrisBatch;
    if (!batch || batch.mesh.isDisposed()) {
      const base = noMarks(CreateBox('debris', { size: 1 }, this.scene));
      base.material = solid(this.scene, 'debrisMat', '#ffffff');
      this.debrisBatch = batch = new ThinBatch(base, false, true);
    }
    const chunk = batch.add();
    const c = Color3.FromHexString(color);
    chunk.color[0] = c.r;
    chunk.color[1] = c.g;
    chunk.color[2] = c.b;
    chunk.scaling.setAll(size);
    return chunk;
  }

  /**
   * The loading gate's warm-up (prewarm): the spent cases' and debris' batches as play draws them (thin instances, the
   * debris coloured per piece), one piece of zero size each (nothing on screen) until the returned end. Their first
   * pieces in a fight built these programs (e2e warmvariants2). And a far player's star flash (createStarFlash: the
   * flash a bot's gun shows past the pack's flash range or in a crowd), a speck on the stage, so the first far bot
   * firing doesn't build it (warmStarFlash: kicked, as a fired one is); and your own star as the hip draws it, under the
   * view root's non-uniform scaling (WARM-NUS: a railgun's first shot from the hip built that program in play).
   */
  private warmBatches(stage: TransformNode): () => void {
    const casings = this.casingBatch();
    const shell = casings.add(new Vector3(0, 0, 0));
    const chunk = this.debrisChunk('#ffffff', 0);
    const batches = [casings, this.debrisBatch].filter((b): b is ThinBatch => !!b);
    for (const b of batches) {
      b.flush();
      b.mesh.alwaysSelectAsActiveMesh = true;
    }
    const endStar = warmStarFlash(this.scene, stage, 'prewarm_star_flash', 0.55);
    // Your own star (createMuzzleFlash's, under the view root): at the hip the view root is GUN_LENS larger across the
    // view axis only, so it draws non-uniformly scaled, a program of its own; the uniform one is the far star's above.
    const endOwnStar = warmStarFlash(this.scene, stage, 'prewarm_own_star', 0.32, [GUN_LENS, GUN_LENS, 1]);
    // A vehicle's blast ring, stretched as it is in play (boomRing.ts).
    const endRing = warmBoomRing(this.scene, stage);
    // The ring under the first weapon a fallen player drops (pickupVisuals.ts).
    const endDrop = warmDropRing(this.scene, stage);
    // The first rocket's flame (stretchedWarm.ts).
    const endFlame = warmRocketFlame(this.scene, stage, this.projMat('rocketFlameMat', '#ffb347', 1));
    return () => {
      endStar();
      endOwnStar();
      endRing();
      endDrop();
      endFlame();
      casings.remove(shell);
      this.debrisBatch?.remove(chunk);
      for (const b of batches) {
        if (b.mesh.isDisposed()) continue;
        b.mesh.alwaysSelectAsActiveMesh = false;
        b.flush();
      }
    };
  }

  /** Spent cases: thin instances of one brass case (throwCasing). */
  private casings: ThinBatch | null = null;

  private casingBatch(): ThinBatch {
    if (!this.casings || this.casings.mesh.isDisposed()) {
      const mesh = CreateCylinder('casing', { height: 0.03, diameter: 0.011, tessellation: 6 }, this.scene);
      mesh.material = this.brass;
      this.casings = new ThinBatch(mesh);
    }
    return this.casings;
  }

  /**
   * A pane of glass shattering: flat, see-through shards spread over the
   * pane's whole face (not from one point), falling mostly straight down with
   * a little outward burst, and a glint of sparkle. One shared material.
   */
  glassShards(box: OBox, tint: string): void {
    const h = box.half;
    // The pane's face: its two longer axes; the thin one is its normal.
    const thin = h.z <= h.x && h.z <= h.y ? 'z' : h.x <= h.y ? 'x' : 'y';
    const [ua, va] = thin === 'z' ? (['x', 'y'] as const) : thin === 'x' ? (['z', 'y'] as const) : (['x', 'z'] as const);
    const area = h[ua] * h[va] * 4;
    const count = Math.round(Math.min(16, 6 + area * 3));
    const q = box.rot ? new Quaternion(box.rot.x, box.rot.y, box.rot.z, box.rot.w) : Quaternion.RotationYawPitchRoll(box.yaw, 0, 0);
    const axis = (k: 'x' | 'y' | 'z') => new Vector3(k === 'x' ? 1 : 0, k === 'y' ? 1 : 0, k === 'z' ? 1 : 0).rotateByQuaternionToRef(q, new Vector3());
    const U = axis(ua);
    const V = axis(va);
    const N = axis(thin);
    // Every shard of a tint is a thin instance of one batch (thinBatch.ts): one mesh in the active-mesh walk, one draw.
    const batch = this.shardBatch(tint);
    const centre = new Vector3(box.center.x, box.center.y, box.center.z);
    for (let k = 0; k < count; k++) {
      const w = 0.08 + Math.random() * Math.min(0.3, h[ua] * 0.35);
      const l = 0.06 + Math.random() * Math.min(0.26, h[va] * 0.4);
      const shard = batch.add(new Vector3(w, l, 1));
      const start = centre.add(U.scale((Math.random() * 2 - 1) * h[ua] * 0.9)).add(V.scale((Math.random() * 2 - 1) * h[va] * 0.9));
      const out = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 1.4);
      const v = N.scale(out).add(new Vector3((Math.random() - 0.5) * 0.8, Math.random() * 1.2, (Math.random() - 0.5) * 0.8));
      const spin = new Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      const rot = q.multiply(Quaternion.RotationYawPitchRoll(Math.random() * 0.6, Math.random() * 0.6, Math.random() * Math.PI));
      shard.rotationQuaternion = rot;
      shard.position.copyFrom(start);
      if (this.physics) {
        const body = this.physics.addBody({ kind: 'box', half: { x: w / 2, y: l / 2, z: 0.006 } }, start, { x: rot.x, y: rot.y, z: rot.z, w: rot.w }, 'debris', { vel: v, spin, density: 2.5 });
        this.debrisBodies.push({ mesh: shard, body, born: performance.now(), shared: true });
        continue;
      }
      this.effects.push({
        mesh: shard,
        born: performance.now(),
        ttl: 1200,
        shared: true,
        update: (f) => {
          const t = f * 1.2;
          shard.position.set(start.x + v.x * t, Math.max(box.center.y - h.y - 1, start.y + v.y * t - 10 * t * t), start.z + v.z * t);
          shard.scaling.setAll(f > 0.7 ? (1 - f) / 0.3 : 1);
        },
      });
    }
    // A glitter of tiny sparkles where it burst.
    this.impacts.sparkBurst(box.center, 6, 2);
  }

  /** Broken panes' shards by tint: thin instances of one unit shard (glassShards). */
  private readonly shardBatches = new Map<string, ThinBatch>();

  private shardBatch(tint: string): ThinBatch {
    let b = this.shardBatches.get(tint);
    if (!b) {
      // The unit shard: as thin as a shard always was; each one's width and length are its instance's scale.
      const mesh = CreateBox('glassShard', { width: 1, height: 1, depth: 0.012 }, this.scene);
      mesh.material = (this.scene.getMaterialByName(`glassShardMat_${tint}`) as StandardMaterial | null) ?? glassShardMaterial(this.scene, tint);
      // See-through: written back to front, as the transparent pass sorted them when each was a mesh.
      this.shardBatches.set(tint, (b = new ThinBatch(mesh, true)));
    }
    return b;
  }

  /** Glass shards flying or lying now (tests). */
  glassShardsLive(): number {
    let n = 0;
    for (const b of this.shardBatches.values()) n += b.count;
    return n;
  }

  /** The canvas's width on the page (CSS px), until something resizes it. */
  private pageW = 0;

  /**
   * How wide the canvas is on the page (CSS px). Kept, not asked for with each point: asked while the HUD's markers
   * have just moved, the page lays itself out on the spot. Read again after the engine, the window or the canvas
   * itself was resized.
   */
  private pageWidth(): number {
    const engine = this.scene.getEngine();
    const canvas = engine.getRenderingCanvas();
    if (!canvas) return engine.getRenderWidth();
    if (!perfOn('hudwidth')) return canvas.clientWidth;
    return (this.pageW ||= canvas.clientWidth);
  }

  /** The kept width let go whenever it may have changed (with the scene, the listeners go). */
  private watchPageWidth(engine: AbstractEngine): void {
    const drop = () => void (this.pageW = 0);
    const resized = engine.onResizeObservable.add(drop);
    const canvas = engine.getRenderingCanvas();
    const box = canvas && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(drop) : null;
    if (canvas) box?.observe(canvas);
    const page = typeof window !== 'undefined' && canvas ? window : null;
    page?.addEventListener('resize', drop);
    this.scene.onDisposeObservable.addOnce(() => {
      engine.onResizeObservable.remove(resized);
      box?.disconnect();
      page?.removeEventListener('resize', drop);
    });
  }

  /** Screen position (CSS px) of a world point, or null when it is behind the camera. */
  project(p: Vec3): { x: number; y: number } | null {
    const engine = this.scene.getEngine();
    const w = engine.getRenderWidth();
    const h = engine.getRenderHeight();
    if (this.seats.length > 1) {
      // Split screen: in the current seat's own view, from its box's top left corner (its HUD lives in that box).
      const cam = this.camera;
      const scale = this.pageWidth() / w;
      const m = cam.getViewMatrix(true).multiplyToRef(cam.getProjectionMatrix(true), PROJECT_SCRATCH);
      return projectInView(p, m.m, w * cam.viewport.width * scale, h * cam.viewport.height * scale);
    }
    const v = Vector3.Project(new Vector3(p.x, p.y, p.z), Matrix.IdentityReadOnly, this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(w, h));
    if (v.z < 0 || v.z > 1) return null;
    const scale = this.pageWidth() / w;
    return { x: v.x * scale, y: v.y * scale };
  }

  private readonly mountNodes = new Map<number, TransformNode>();

  /**
   * Turrets, sentries and vehicles at their smoothed poses; turret guns follow the aim. `manned` (the turret you are
   * gunning) is drawn too: you stand behind it and look along its gun, which turns with your own view (not the
   * smoothed aim the match sends back, which would trail your crosshair); ducked below its top it is left out.
   * `mannedBy` (split screen): the turrets the other seats' players gun, by mount index, each with its seat; theirs
   * turn with their own views the same way. With more than one seat a gunner's own placement of their turret (its gun
   * about where they stand, or all of it left out) is their own view's alone: the other views on the screen have it
   * on its tripod, aimed as the match has it (SeatView.ownTurret, beforeSeatDrawn).
   */
  updateMounts(mounts: Iterable<ClientMount>, manned: number | null = null, mannedBy?: ReadonlyMap<number, number>): void {
    let cockpit: { m: ClientMount; node: TransformNode } | null = null;
    const split = this.seats.length > 1;
    if (split) for (const s of this.seats) s.cockpitNow = s.ownTurret = null;
    for (const a of this.avatars.values()) a.mounted = null;
    for (const m of mounts) {
      let node = this.mountNodes.get(m.index);
      if (!node) {
        node = noMarks(createMountNode(this.scene, this.models, m.model, `mount_${m.index}`, m.tint));
        this.mountNodes.set(m.index, node);
      }
      const now = performance.now();
      const fade = m.wreckGoneAt ? (now - m.wreckGoneAt) / (MOUNT_WRECK_FADE_SECONDS * 1000) : 1;
      const shown = m.alive || m.wreck || fade < 1;
      // Your own turret is left out while your eye is below its top (ducked behind it, crouch in a standing place):
      // you would be looking into the back of the gun. Standing, you look over it.
      // (Whose own turret it is, if a player's on this screen: the seat in use, or another seat.)
      const gunner = m.index === manned ? this.seat : mannedBy ? this.seats[mannedBy.get(m.index) ?? -1] : undefined;
      const ducked = !!gunner && gunner.steadyEye.pos.y - m.shown.pos.y < m.def.half[1] * 2 + 0.03;
      // (Split screen: "everyone else" is on this screen too. Their own placement of it, left out or its gun in front
      // of them, is put on as their own view is drawn and taken off after it: beforeSeatDrawn.)
      const own = split && gunner ? (gunner.ownTurret = { node, gun: null, rel: 0, x: 0, z: 0, hide: ducked, world: 0, shown }) : null;
      node.setEnabled(shown && !(ducked && !own));
      // (Gathered first, set once: a parked vehicle told the same place again would be worked out anew, wheels and all.)
      const pose = this.mountPose;
      pose.y = m.shown.pos.y;
      pose.nose = node.rotation.x;
      pose.lean = node.rotation.z;
      this.charMount(m.index, node, !m.alive && shown, m.alive ? 1 : m.wreck ? 1 : Math.max(0, 1 - fade));
      this.mountDamageFx(m, now);
      if (m.off && shown) this.mountOff(m, now);
      if (m.alive && m.def.vehicle && this.liquids.length) this.wake(m, now);
      if (m.def.kind === 'vehicle' && m.alive && !m.def.airplane) this.suspend(m, node, pose);
      if (!m.alive && shown) {
        // The hulk sits low and askew, and sinks away as it fades.
        pose.nose = 0.05;
        pose.lean = 0.07;
        pose.y -= 0.15 + (m.wreck ? 0 : Math.min(1, fade) * 0.9);
      }
      putAt(node.position, m.shown.pos.x, pose.y, m.shown.pos.z);
      putAt(node.rotation, pose.nose, m.shown.yaw, pose.lean);
      if (this.heatHaze && m.def.kind === 'vehicle' && m.alive && shown) this.vehicleExhaust(m, node);
      // (Split screen: every seat's ridden vehicle, each seat's interior in its own view: below.)
      this.cullCockpit(m.index, node, (split ? this.seats.some((s) => s.cockpit === m.index) : m.index === this.cockpit) && m.alive);
      if (m.index === this.cockpit && m.alive && shown && m.index !== manned) cockpit = { m, node };
      if (split) for (const s of this.seats) if (s !== this.seat && s.cockpit === m.index && m.alive && shown) s.cockpitNow = { m, node };
      if (m.def.kind !== 'vehicle') {
        const gun = mountGun(node);
        if (gun) {
          const world = m.shown.aimYaw - m.shown.yaw;
          let rel = world;
          const seat = gunner && m.alive ? m.def.seats[0] : undefined;
          if (seat && gunner) {
            // Your own: with your view, held within the seat's arc as the match holds the aim.
            const arc = seat.arc ?? Math.PI;
            const look = gunner.steadyEye.yaw - m.shown.yaw;
            rel = Math.max(-arc, Math.min(arc, Math.atan2(Math.sin(look), Math.cos(look))));
          }
          // In your own view the gun turns about where you stand (the seat stays put while the aim swings up to its
          // arc), so it stays in front of you like a held gun; everyone else sees it turn on its tripod.
          const [ox, , oz] = seat?.offset ?? [0, 0, 0];
          const x = ox - (ox * Math.cos(rel) + oz * Math.sin(rel));
          const z = oz - (-ox * Math.sin(rel) + oz * Math.cos(rel));
          if (own) {
            Object.assign(own, { gun, rel, x, z, world });
            putAt(gun.rotation, gun.rotation.x, world, gun.rotation.z);
            putAt(gun.position, 0, 0, 0);
          } else {
            putAt(gun.rotation, gun.rotation.x, rel, gun.rotation.z);
            putAt(gun.position, x, 0, z);
          }
        }
      } else if (m.def.turret && m.alive) this.turnTurret(m, node);
      if (m.def.glow) this.arcSentryGlow(m, node, now);
      if (m.alive) this.manGuns(m, node);
    }
    let drive: CockpitDrive | null = null;
    if (cockpit) {
      const { m } = cockpit;
      drive = { steer: this.sprung.get(m.index)?.steer ?? 0, speed: m.vel.x * Math.sin(m.shown.yaw) + m.vel.z * Math.cos(m.shown.yaw) };
    }
    this.cockpitInterior.update(cockpit?.m.index ?? null, cockpit?.node ?? null, cockpit?.m.def ?? null, drive);
    if (!split) return;
    for (const s of this.seats) {
      if (s === this.seat || (!s.cockpitNow && !s.cockpitInteriorRef)) continue;
      const m = s.cockpitNow?.m;
      const d = m ? { steer: this.sprung.get(m.index)?.steer ?? 0, speed: m.vel.x * Math.sin(m.shown.yaw) + m.vel.z * Math.cos(m.shown.yaw) } : null;
      this.withSeat(s, () => this.cockpitInterior.update(m?.index ?? null, s.cockpitNow?.node ?? null, m?.def ?? null, d));
    }
  }

  /** The gunners of a mount whose model draws their gun fire from that gun's barrel (SeatDef.muzzle), not from their hands. */
  private manGuns(m: ClientMount, node: TransformNode): void {
    m.def.seats.forEach((s, i) => {
      const a = s.muzzle ? this.avatars.get(m.seats[i] ?? -1) : undefined;
      if (!a) return;
      a.mounted = mountMuzzle(node, m.def, i, m.shown.aimYaw - m.shown.yaw);
      // (Placed this frame: its flash and rounds are put on it before the frame is drawn.)
      if (a.mounted) node.computeWorldMatrix(true);
    });
  }

  /** A driven vehicle's exhaust shimmers behind it (heatHaze.ts): low at its back, stronger with speed. */
  private vehicleExhaust(m: ClientMount, node: TransformNode): void {
    const driven = m.def.seats.some((s, i) => s.role === 'driver' && (m.seats[i] ?? -1) >= 0);
    if (!driven && !this.heatHaze!.exhaustAll) return;
    const [hx, hy, hz] = m.def.half;
    this.heatHaze!.exhaust(`m${m.index}`, node, [hx * 0.55, hy * 0.5, -hz - 0.25], exhaustHeat(Math.hypot(m.vel.x, m.vel.z)));
  }

  /**
   * A point of a mount (`offset` in its frame: +X right, +Y up, +Z forward) where its model is drawn this frame: its
   * shown pose with the suspension's height, pitch and roll (call after updateMounts). Null: not drawn yet.
   */
  seatPoint(mount: number, offset: readonly [number, number, number]): Vec3 | null {
    const node = this.mountNodes.get(mount);
    if (!node) return null;
    const m = node.computeWorldMatrix(true).m;
    const [x, y, z] = offset;
    return { x: x * m[0]! + y * m[4]! + z * m[8]! + m[12]!, y: x * m[1]! + y * m[5]! + z * m[9]! + m[13]!, z: x * m[2]! + y * m[6]! + z * m[10]! + m[14]! };
  }

  /** Each turning-gun vehicle's drawn turret yaw and barrel pitch (radians, in the vehicle's frame), by mount index. */
  private readonly turretAims = new Map<number, { yaw: number; pitch: number; set?: TransformNode }>();
  /** The vehicle being placed (updateMounts): its height, nose and lean, gathered from its springs before they are set. */
  private readonly mountPose = { y: 0, nose: 0, lean: 0 };

  /**
   * A vehicle that turns its own gun (MountDef.turret, the Tank): the turret follows its seat's aim about the upright,
   * within the seat's arc, and the barrel its pitch within `turret.pitch`; with nobody in that seat both ease back to
   * straight ahead. Eased (TURRET_TURN rad/s), so snapshot steps don't jerk it.
   */
  private turnTurret(m: ClientMount, node: TransformNode): void {
    const parts = mountTurret(node);
    if (!parts) return;
    const spec = m.def.turret!;
    const seat = m.def.seats[spec.seat];
    const gunner = (m.seats[spec.seat] ?? -1) >= 0;
    // A driver alone works the gun of a driverFires seat, within their own arc there.
    const byDriver = !gunner && !!seat?.driverFires && m.def.seats.some((s, i) => s.role === 'driver' && (m.seats[i] ?? -1) >= 0);
    const manned = gunner || byDriver;
    const arc = (byDriver ? (seat?.driverArc ?? seat?.arc) : seat?.arc) ?? Math.PI;
    const rel = Math.atan2(Math.sin(m.shown.aimYaw - m.shown.yaw - (seat?.facing ?? 0)), Math.cos(m.shown.aimYaw - m.shown.yaw - (seat?.facing ?? 0)));
    const [lo, hi] = spec.pitch ?? [-0.5, 0.75];
    const want = manned ? { yaw: (seat?.facing ?? 0) + Math.max(-arc, Math.min(arc, rel)), pitch: Math.max(lo, Math.min(hi, m.shown.aimPitch)) } : { yaw: 0, pitch: 0 };
    let aim = this.turretAims.get(m.index);
    if (!aim) this.turretAims.set(m.index, (aim = { ...want }));
    const now = performance.now();
    const dt = Math.min(0.1, (now - (this.turretAt.get(m.index) ?? now)) / 1000);
    this.turretAt.set(m.index, now);
    const step = TURRET_TURN * dt;
    const { yaw: yawWas, pitch: pitchWas } = aim;
    // The short way round (a turret that turns the full circle crosses straight behind).
    const turn = Math.atan2(Math.sin(want.yaw - aim.yaw), Math.cos(want.yaw - aim.yaw));
    aim.yaw += Math.max(-step, Math.min(step, turn));
    aim.pitch += Math.max(-step, Math.min(step, want.pitch - aim.pitch));
    // (Standing as it did: nothing to set. The first time there is no turn on it of ours yet.)
    if (parts.turret.rotationQuaternion && aim.yaw === yawWas && aim.pitch === pitchWas && aim.set === parts.turret) return;
    aim.set = parts.turret;
    // The parts sit inside the glTF import's mirrored root (x flipped): a turn about the upright reads the other way
    // round there, a pitch about x the same way; + pitch (up) is a turn of the barrel's nose up, -x in Babylon's frame.
    parts.turret.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), -aim.yaw);
    if (parts.barrel) parts.barrel.rotationQuaternion = Quaternion.RotationAxis(Vector3.Right(), -aim.pitch);
  }
  private readonly turretAt = new Map<number, number>();

  /** Arc sentries' charge orbs (over the gun, where their arc starts), by mount index: the plain sphere stands in when the pack's ball can't play. */
  private readonly chargeOrbs = new Map<number, Mesh>();
  /** Arc sentries' balls of lightning (Electric FX, content/vfx.json map.lasting `charge.<mount>`) and their drawn size, by mount index. */
  private readonly chargeBalls = new Map<number, { fx: VfxHandle | null; size: number }>();

  /**
   * An arc sentry's tell: its body glows brighter through a wind-up and a ball of its colour grows over the gun
   * (where the arc will start), then both hold, flickering, while the arc is locked on. Idle: a faint glow, no ball.
   * Reduce flashing: no flicker, and the plain ball of light instead of the pack's crackling one.
   */
  private arcSentryGlow(m: ClientMount, node: TransformNode, now: number): void {
    const glow = m.def.glow!;
    const windUp = (m.def.sentry?.arc?.windUpSeconds ?? 0.75) * 1000;
    const calm = reduceFlashing();
    const flicker = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.045);
    const charge = m.alive && m.charging ? Math.min(1, (now - m.charging) / windUp) : 0;
    const level = !m.alive || m.off ? 0 : m.arcing ? 0.8 + 0.2 * flicker : charge ? charge * (0.75 + 0.25 * flicker) : 0;
    setMountGlow(node, glow, level);
    let orb = this.chargeOrbs.get(m.index);
    if (!orb) {
      orb = CreateSphere(`charge_${m.index}`, { diameter: 1, segments: 8 }, this.scene);
      const mat = new StandardMaterial(`charge_${m.index}`, this.scene);
      mat.disableLighting = true;
      mat.emissiveColor = Color3.FromHexString(glow);
      mat.alpha = 0.75;
      orb.material = mat;
      orb.isPickable = false;
      this.chargeOrbs.set(m.index, orb);
    }
    const size = m.arcing ? 0.3 + 0.08 * flicker : charge ? 0.08 + 0.32 * charge : 0;
    const shown = size > 0 && node.isEnabled();
    const at = new Vector3(m.shown.pos.x, m.shown.pos.y + m.def.half[1] * 2 + 0.2, m.shown.pos.z);
    // The pack's ball of lightning grows with the charge and crackles through the lock (the same size as the orb it
    // replaces: the tell's timing and reach are the game's); it fades out when the sentry lets go.
    let ball = this.chargeBalls.get(m.index);
    if (!ball) this.chargeBalls.set(m.index, (ball = { fx: null, size: 0 }));
    const ref = calm ? null : lastingFx(`charge.${m.def.id}`);
    if (shown && ref && (!ball.fx || ball.fx.done)) ball.fx = this.vfx.start(ref.pack, ref.effect, at, { scale: size * ref.scale });
    else if ((!shown || !ref) && ball.fx) {
      ball.fx.stop();
      ball.fx = null;
    }
    if (ref) ball.fx?.move(at, { scale: size * ref.scale });
    ball.size = shown ? size : 0;
    // The plain orb stays under the pack's ball, fainter: the tell reads as a solid ball of its colour from afar.
    orb.setEnabled(shown);
    (orb.material as StandardMaterial).alpha = ball.fx ? 0.35 : 0.75;
    if (size > 0) {
      orb.scaling.setAll(size);
      orb.position.copyFrom(at);
    }
  }

  /** What starting each lasting effect costs (tools/perf/perf96.mjs): each started at `at` and stopped at once, in ms. */
  lastingProbe(at: Vec3): Record<string, number> {
    const out: Record<string, number> = {};
    for (const key of lastingKeys()) {
      const ref = lastingFx(key)!;
      const t0 = performance.now();
      const h = this.vfx.start(ref.pack, ref.effect, new Vector3(at.x, at.y, at.z), { scale: ref.scale });
      out[`lasting ${key}`] = Math.round((performance.now() - t0) * 10) / 10;
      h?.stop();
    }
    return out;
  }

  /** An arc sentry's charge orb as drawn now (tests): its size (0: hidden), or null (not an arc sentry). */
  chargeOrb(index: number): number | null {
    const ball = this.chargeBalls.get(index);
    return ball ? ball.size : null;
  }

  private get cockpitInterior(): CockpitInterior {
    return (this.cockpitInteriorRef ??= new CockpitInterior(this.scene));
  }

  /** Whether a vehicle's cockpit interior is drawn now (tests: shown in the cockpit view, never in the chase view). */
  cockpitInteriorShown(): boolean {
    return this.cockpitInteriorRef?.isShown() ?? false;
  }

  /** The cockpit drawn now (tests): triangles, the steering wheel's turn (radians), needle readings, body cut. */
  cockpitInteriorState(): ReturnType<CockpitInterior['state']> {
    return this.cockpitInteriorRef?.state() ?? null;
  }

  private readonly culled = new Map<number, { mesh: AbstractMesh; mat: Material | null }[]>();

  /**
   * A mount's meshes given other materials (cullCockpit, charMount), or none once its model has been drawn anew (the
   * right one, in after its stand-in): what is left of the old ones gets its own material back, and it is done again.
   */
  private stillDrawn(of: Map<number, { mesh: AbstractMesh; mat: Material | null }[]>, index: number): { mesh: AbstractMesh; mat: Material | null }[] | undefined {
    const list = of.get(index);
    if (!list?.some((e) => e.mesh.isDisposed())) return list;
    for (const { mesh, mat } of list) if (!mesh.isDisposed()) mesh.material = mat;
    of.delete(index);
    return undefined;
  }

  private readonly cullMats = new Map<Material, Material>();

  /** Set (or clear) the vehicle the cockpit view looks out of; applied with the next updateMounts. */
  setCockpit(index: number | null): void {
    this.cockpit = index;
  }

  /**
   * Most vehicle models are drawn double-sided, so from a seat inside a closed
   * body you would look at the inside of its roof and doors. In the cockpit
   * the ridden vehicle gets one-sided copies of its materials (shared per
   * source material): the hood, bonnet and frame in front of you still show,
   * the shell around your head doesn't. Put back when you leave the cockpit.
   */
  private cullCockpit(index: number, node: TransformNode, on: boolean): void {
    const done = this.stillDrawn(this.culled, index);
    if (!on) {
      if (!done) return;
      for (const { mesh, mat } of done) mesh.material = mat;
      this.culled.delete(index);
      return;
    }
    if (done) return;
    const meshes = node.getChildMeshes().filter((mesh) => !('sourceMesh' in mesh) && mesh.material);
    // The model is still loading: try again next frame.
    if (!meshes.length) return;
    const list = meshes.map((mesh) => ({ mesh, mat: mesh.material }));
    for (const { mesh, mat } of list) {
      if (!mat || mat.backFaceCulling) continue;
      let one = this.cullMats.get(mat);
      if (!one) {
        one = mat.clone(`${mat.name}_cockpit`) ?? mat;
        one.backFaceCulling = true;
        this.cullMats.set(mat, one);
      }
      mesh.material = one;
    }
    this.culled.set(index, list);
  }

  /** A vehicle's drawn tilt (its model's rotation.x, + nose down, and rotation.z), for the cockpit camera. */
  mountTilt(index: number): { pitch: number; roll: number } {
    const node = this.mountNodes.get(index);
    return node ? { pitch: node.rotation.x, roll: node.rotation.z } : { pitch: 0, roll: 0 };
  }

  /** A point in a mount's own frame (+Z forward), where its model is drawn now (tilt and springs included). */
  mountPoint(index: number, local: readonly [number, number, number]): Vec3 | null {
    const node = this.mountNodes.get(index);
    if (!node) return null;
    const p = Vector3.TransformCoordinates(new Vector3(local[0], local[1], local[2]), node.computeWorldMatrix(true));
    return { x: p.x, y: p.y, z: p.z };
  }

  /** Each charred mount's meshes and the materials they had (put back when it respawns). */
  private readonly charred = new Map<number, { mesh: AbstractMesh; mat: Material | null }[]>();
  private readonly charMats = new Map<Material, Material>();

  /**
   * Burn a wreck black: every mesh swaps to a darkened copy of its material
   * (shared per source material, so other vehicles of the model keep their
   * paint), and `visibility` fades it out. Undone when the mount is back.
   */
  private charMount(index: number, node: TransformNode, on: boolean, visibility: number): void {
    const done = this.stillDrawn(this.charred, index);
    if (!on) {
      if (!done) return;
      for (const { mesh, mat } of done) {
        mesh.material = mat;
        mesh.visibility = 1;
      }
      this.charred.delete(index);
      return;
    }
    let list = done;
    if (!list) {
      // Instances share their source's material: leave those be.
      const meshes = node.getChildMeshes().filter((mesh) => !('sourceMesh' in mesh));
      if (!meshes.length) return;
      list = meshes.map((mesh) => ({ mesh, mat: mesh.material }));
      for (const { mesh, mat } of list) {
        if (!mat) continue;
        let dark = this.charMats.get(mat);
        if (!dark) {
          dark = mat.clone(`${mat.name}_charred`) ?? mat;
          const d = dark as Material & { albedoColor?: Color3; diffuseColor?: Color3; emissiveColor?: Color3; metallic?: number | null; roughness?: number | null };
          d.albedoColor?.scaleInPlace(0.12);
          d.diffuseColor?.scaleInPlace(0.12);
          d.emissiveColor?.scaleInPlace(0);
          if (d.roughness !== undefined) d.roughness = 1;
          this.charMats.set(mat, dark);
        }
        mesh.material = dark;
      }
      this.charred.set(index, list);
    }
    for (const { mesh } of list) mesh.visibility = visibility;
  }

  private readonly mountFxAt = new Map<number, number>();
  private readonly wakeAt = new Map<number, number>();

  /**
   * A vehicle moving at the surface of water or swamp (riding on it, or
   * wading through the shallows) throws white spray off its stern and
   * sides, more the faster it goes. Drawing only.
   */
  private wake(m: ClientMount, now: number): void {
    if ((this.wakeAt.get(m.index) ?? 0) > now) return;
    const p = m.shown.pos;
    const top = floatSurface(this.liquids, p, 0.6);
    if (top === null || p.y < top - 1.2) return;
    const speed = Math.hypot(m.vel.x, m.vel.z);
    if (speed < 3) return;
    const [hx, , hz] = m.def.half;
    const f = { x: Math.sin(m.shown.yaw), z: Math.cos(m.shown.yaw) };
    const r = { x: f.z, z: -f.x };
    const k = Math.min(1, speed / 25);
    const at = (along: number, side: number) => ({ x: p.x + f.x * along + r.x * side, y: top + 0.05, z: p.z + f.z * along + r.z * side });
    this.impacts.puff(at(-hz * 0.95, (Math.random() - 0.5) * hx), '#e4f0ee', 0.5 + k * 0.9, 0.7, 0.6);
    const s = Math.random() < 0.5 ? -1 : 1;
    this.impacts.puff(at(hz * (0.2 + Math.random() * 0.5), s * hx * 1.05), '#f4faf9', 0.35 + k * 0.5, 0.45, 1.2);
    this.wakeAt.set(m.index, now + 110 - k * 60);
  }

  /** A mount an EMP has switched off: the halo that goes out as its time runs, and on a vehicle a spark now and then. */
  private mountOff(m: ClientMount, now: number): void {
    const [hx, hy, hz] = m.def.half;
    const p = m.shown.pos;
    this.empFx.halo(`m${m.index}`, { x: p.x, y: p.y + hy * 2 + 0.55, z: p.z }, m.def.kind === 'vehicle' ? Math.max(0.35, Math.min(0.55, Math.min(hx, hz) * 0.5)) : 0.3, now);
    // One spark now and then off a stopped vehicle, never more than one a second.
    if (m.def.kind !== 'vehicle' || now - (this.offSparkAt.get(m.index) ?? -Infinity) < 1100) return;
    this.offSparkAt.set(m.index, now);
    this.impacts.sparkBurst({ x: p.x + (Math.random() - 0.5) * hx, y: p.y + hy * 1.6, z: p.z + (Math.random() - 0.5) * hz }, 1, 0.9);
  }
  private readonly offSparkAt = new Map<number, number>();

  /**
   * Damage you can read from across the map: light grey smoke under 60%
   * health, thick black smoke and sparks under 35%, flames under 15% (or set
   * alight); the wreck smoulders black. Drawing only.
   */
  private mountDamageFx(m: ClientMount, now: number): void {
    const state = m.wreck ? 'wreck' : m.alive ? mountDamageState(m.health / 100, m.burning) : 'gone';
    if (state === 'intact' || state === 'gone') return;
    const [hx, hy, hz] = m.def.half;
    const p = m.shown.pos;
    // Burning, and the wreck smouldering: the pack's fire on top (Flame FX, map.lasting `fire.vehicle` / `fire.wreck`),
    // sized to the vehicle; the plain flame puffs only where it isn't drawn.
    let fire = false;
    if (state === 'burning' || state === 'wreck') {
      const id = `mount:${m.index}`;
      this.lasting.want(id, state === 'burning' ? 'fire.vehicle' : 'fire.wreck', { x: p.x, y: p.y + hy * 2 - 0.25, z: p.z }, { size: Math.max(0.8, Math.min(2.2, (hx + hz) * 0.6)) });
      fire = this.lasting.drawn(id) || this.lasting.pending(id);
    }
    // Heavy damage, burning and the wreck: Smoke VFX's column over it (map.lasting `smoke.wreck`), in place of the black puffs.
    // On the frame each is first asked for it is `pending` (its place comes at the next update): no plain look then, or
    // one black puff rose over the column for seconds, a dark disc in the sky.
    let smoke = false;
    if (state === 'heavy' || state === 'burning' || state === 'wreck') {
      const id = `mountSmoke:${m.index}`;
      this.lasting.want(id, 'smoke.wreck', { x: p.x, y: p.y + hy * 2, z: p.z }, { size: Math.max(0.8, Math.min(2.2, (hx + hz) * 0.6)) });
      smoke = this.lasting.drawn(id) || this.lasting.pending(id);
    }
    if ((this.mountFxAt.get(m.index) ?? 0) > now) return;
    const spot = (spread: number) => ({ x: p.x + (Math.random() - 0.5) * hx * spread, y: p.y + hy * 2 - 0.1, z: p.z + (Math.random() - 0.5) * hz * spread });
    const size = Math.max(0.8, Math.min(2, (hx + hz) * 0.5));
    if (state === 'smoking') {
      this.impacts.smoke(spot(0.8), VEHICLE_SMOKE, size * 0.8, 1.8, 1.6);
      this.mountFxAt.set(m.index, now + 240);
    } else if (state === 'heavy') {
      if (!smoke) this.impacts.puff(spot(0.9), '#2a2725', size * 1.2, 2.2, 2);
      if (Math.random() < 0.3) this.impacts.sparkBurst(spot(1.4), 6, 2.5);
      this.mountFxAt.set(m.index, now + 120);
    } else if (state === 'burning') {
      if (!fire) {
        this.impacts.puff(spot(1.1), '#ff7a1a', size * 0.7, 0.45, 1.8, true);
        this.impacts.puff(spot(0.8), Math.random() < 0.5 ? '#ffb347' : '#e8541c', size * 0.5, 0.35, 2.2, true);
      }
      if (!smoke) this.impacts.puff(spot(0.9), '#151312', size * 1.5, 2.6, 2.4);
      if (Math.random() < 0.35) this.impacts.sparkBurst(spot(1.2), 8, 3);
      this.mountFxAt.set(m.index, now + 70);
    } else {
      // The wreck: a column of black smoke and the last licks of flame.
      if (!smoke) this.impacts.puff(spot(0.7), '#151312', size * 1.4, 3.2, 2.2);
      if (!fire && Math.random() < 0.4) this.impacts.puff(spot(1), '#ff6a14', size * 0.4, 0.4, 1.2, true);
      this.mountFxAt.set(m.index, now + 160);
    }
  }

  /** Per vehicle: drawn tilt, landing bounce and the last pose (to read speed, acceleration and turning). */
  private suspension = new Map<number, { pitch: number; roll: number; bounce: number; bounceVel: number; pos: Vec3; yaw: number; speed: number; accel: number; t: number; air: boolean }>();

  /**
   * Visual suspension: the body settles to the slope under its wheels (or
   * pads), squats when it accelerates and dives when it brakes, leans out of
   * turns, and bounces on its springs when it lands. Drawing only; the
   * simulation's collision box stays level.
   */
  private suspend(m: ClientMount, node: TransformNode, pose: GameView['mountPose']): void {
    if (m.susp) {
      this.suspendSprung(m, node, pose);
      return;
    }
    this.sprung.delete(m.index);
    const now = performance.now();
    const p = m.shown.pos;
    let st = this.suspension.get(m.index);
    if (!st) this.suspension.set(m.index, (st = { pitch: 0, roll: 0, bounce: 0, bounceVel: 0, pos: { ...p }, yaw: m.shown.yaw, speed: 0, accel: 0, t: now, air: false }));
    const dt = Math.min(0.1, Math.max(0.001, (now - st.t) / 1000));
    const fwd = { x: Math.sin(m.shown.yaw), z: Math.cos(m.shown.yaw) };
    // Speed, turn rate and fall from the mount's velocity and spin, measured on the server's clock (ticks), not from
    // how far the drawn pose moved since the last frame: that eases toward each snapshot as it arrives, so frame to
    // frame it surges and stalls, and reading acceleration off it shook the body (and the cockpit view) at speed.
    const speed = m.vel.x * fwd.x + m.vel.z * fwd.z;
    // Acceleration low-passed: the velocity steps once per snapshot, so its frame-to-frame change spikes.
    st.accel += ((speed - st.speed) / dt - st.accel) * Math.min(1, dt * 4);
    const accel = st.accel;
    const yawRate = m.spin;
    const fell = -m.vel.y;
    // Ground under the four corners.
    const [hx, , hz] = m.def.half;
    const side = { x: Math.cos(m.shown.yaw), z: -Math.sin(m.shown.yaw) };
    const groundAt = (f: number, r: number) => {
      const o = { x: p.x + fwd.x * f + side.x * r, y: p.y + 1.5, z: p.z + fwd.z * f + side.z * r };
      const hit = this.raycastLevel(o, { x: 0, y: -1, z: 0 }, 4);
      return hit ? o.y - hit.dist : null;
    };
    const front = groundAt(hz * 0.8, 0);
    const back = groundAt(-hz * 0.8, 0);
    const left = groundAt(0, -hx * 0.8);
    const rightG = groundAt(0, hx * 0.8);
    const under = groundAt(0, 0);
    const air = !m.def.vehicle?.hover && (under === null || p.y - under > 0.35);
    let pitch = 0;
    let roll = 0;
    if (!air) {
      if (front !== null && back !== null) pitch = -Math.atan2(front - back, hz * 1.6);
      if (left !== null && rightG !== null) roll = Math.atan2(rightG - left, hx * 1.6);
    } else pitch = st.pitch * 0.98;
    // Squat under power, dive under brakes, lean out of the turn; hovercraft bank into it instead.
    const hover = !!m.def.vehicle?.hover;
    const fly = !!m.def.vehicle?.fly;
    pitch += Math.max(-0.08, Math.min(0.08, -accel * 0.006));
    // Flyers bank harder and raise the nose to climb (lower it to dive): their attitude, which the cockpit view follows.
    if (fly) pitch += Math.max(-0.25, Math.min(0.25, -m.vel.y * 0.04));
    const bank = fly ? 0.3 : 0.12;
    roll += Math.max(-bank, Math.min(bank, yawRate * speed * (hover ? (fly ? -0.012 : -0.006) : 0.004)));
    // Springs: landing compresses them, then it rocks back.
    if (st.air && !air) st.bounceVel -= Math.min(4, Math.max(1, fell * 0.25));
    st.bounceVel += (-st.bounce * 90 - st.bounceVel * 9) * dt;
    st.bounce += st.bounceVel * dt;
    const k = Math.min(1, dt * 10);
    st.pitch += (pitch - st.pitch) * k;
    st.roll += (roll - st.roll) * k;
    pose.nose = st.pitch;
    pose.lean = st.roll;
    pose.y += Math.max(-0.25, Math.min(0.15, st.bounce)) + (hover ? Math.sin(now / 260 + m.index) * 0.04 : 0);
    st.pos = { ...p };
    st.yaw = m.shown.yaw;
    st.speed = speed;
    st.t = now;
    st.air = air;
    this.turnWheels(m, node, dt, null);
  }

  /** Per vehicle with server suspension: the drawn (eased) body and wheels, the wheels' roll, and when it was drawn. */
  private sprung = new Map<number, { p: number; r: number; steer: number; wheel: number[]; t: number }>();

  /**
   * The body as the simulation's raycast suspension holds it (snapshot `ms`: height, pitch, roll, steering and each
   * wheel's spring), eased toward the latest values like the pose is (nothing here reads frame-to-frame movement). Its
   * height is the pose's own (ClientMount.rideY).
   */
  private suspendSprung(m: ClientMount, node: TransformNode, pose: GameView['mountPose']): void {
    const now = performance.now();
    const want = m.susp!;
    let st = this.sprung.get(m.index);
    if (!st) this.sprung.set(m.index, (st = { p: want.p, r: want.r, steer: want.steer, wheel: [...want.wheel], t: now }));
    const dt = Math.min(0.1, Math.max(0.001, (now - st.t) / 1000));
    st.t = now;
    const k = Math.min(1, dt * 18);
    // The short way round (a rigid vehicle rolling over goes from +π to -π).
    st.p += Math.atan2(Math.sin(want.p - st.p), Math.cos(want.p - st.p)) * k;
    st.r += Math.atan2(Math.sin(want.r - st.r), Math.cos(want.r - st.r)) * k;
    st.steer += (want.steer - st.steer) * k;
    want.wheel.forEach((w, i) => (st.wheel[i] = (st.wheel[i] ?? w) + (w - (st.wheel[i] ?? w)) * k));
    // Babylon: rotation.x + is nose down, rotation.z + lifts the right side.
    pose.nose = -st.p;
    pose.lean = -st.r;
    pose.y = m.rideY;
    this.turnWheels(m, node, dt, st);
  }

  /** Each wheel's roll angle (radians) per vehicle. */
  private wheelRoll = new Map<number, number>();

  /**
   * Drawn wheels (MountDef.wheels, or a model's own on a vehicle with suspension): they roll with the vehicle's
   * speed (its tick-based velocity), the front ones steer, and each rides its spring (the body's height and tilt
   * are on the parent already, so a wheel's offset is along the body's up).
   */
  private turnWheels(m: ClientMount, node: TransformNode, dt: number, st: { steer: number; wheel: number[] } | null): void {
    const wheels = wheelsOf(node);
    if (!wheels.length) return;
    const setup = suspensionOf(m.def);
    // The drawn tire's radius where the def gives it (it rolls without slipping), else the hub's height.
    const radius = m.def.wheels?.radius ?? setup?.hubY ?? m.def.wheels?.at[0]?.[1] ?? 0.4;
    const speed = m.vel.x * Math.sin(m.shown.yaw) + m.vel.z * Math.cos(m.shown.yaw);
    const roll = ((this.wheelRoll.get(m.index) ?? 0) + (speed * dt) / radius) % (Math.PI * 2);
    this.wheelRoll.set(m.index, roll);
    const lock = setup?.steer ?? 0;
    for (const w of wheels) {
      putAt(w.pivot.rotation, roll, w.front && st ? st.steer * lock : 0, w.pivot.rotation.z);
      putAt(w.pivot.position, w.pivot.position.x, w.rest + (st && w.slot >= 0 ? (st.wheel[w.slot] ?? 0) : 0), w.pivot.position.z);
    }
    // Each wheel presses the grass under it (environment/grassBend.ts): a track that springs back behind the vehicle.
    const bend = grassBendIn(this.scene);
    if (bend?.treads) {
      for (const w of wheels) {
        const at = w.pivot.getAbsolutePosition();
        bend.tread(at.x, at.z, Math.max(TREAD.wheel, radius));
      }
    }
  }

  /** Ground hazards and fields from the latest snapshot. */
  updateZones(zones: readonly ZoneSnapshot[] | undefined, now: number): void {
    this.zoneVisuals.apply(zones, now);
    this.smoke = this.zoneVisuals.smokeClouds();
  }

  /** The smoke clouds drawn now (smoke grenades): enemy markers behind one aren't drawn; inside one, grey fog. */
  private smoke: SmokeCloud[] = [];

  /**
   * Inside a smoke cloud you see a couple of metres (the match's sight checks let a body SMOKE.opaque m off show):
   * the scene's fog turns a steady mid grey and thickens as your eye goes deeper, eased in and out over about two
   * thirds of a second. No flash, no white-out and no flicker. Under water, the water's fog wins.
   */
  private updateSmokeFog(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - (this.smokeFogAt || now)) / 1000);
    this.smokeFogAt = now;
    let deep = 0;
    const eye = this.camera.position;
    for (const c of this.smoke) {
      const dx = (eye.x - c.x) / c.radius;
      const dy = (eye.y - c.y) / (c.radius * SMOKE.squash);
      const dz = (eye.z - c.z) / c.radius;
      deep = Math.max(deep, Math.min(1, (1 - Math.sqrt(dx * dx + dy * dy + dz * dz)) * 2.5));
    }
    // A blast's smoke from inside (blastFx): a lighter haze in a darker grey, never more than BLAST_HAZE.max.
    if (this.blastHaze.length) this.blastHaze = this.blastHaze.filter((b) => now - b.born < BLAST_HAZE.seconds * 1000);
    const blast = this.blastHaze.length ? blastHazeDepth(eye, this.blastHaze, now) : 0;
    if (blast > deep) this.smokeBlast = 1;
    else if (deep > 0) this.smokeBlast = 0;
    deep = Math.max(deep, blast);
    // (Eased in and out: never a step. With Reduce flashing on a blast's haze comes up slower.)
    const rise = blast >= deep && reduceFlashing() ? BLAST_HAZE.calmRise : 1.5;
    this.smokeFog += Math.max(-dt * 1.5, Math.min(dt * rise, deep - this.smokeFog));
    if (this.underLiquid) return;
    if (this.smokeFog < 0.005) {
      this.smokeFog = 0;
      if (this.smokeDryFog) {
        this.putFog(this.smokeDryFog.mode, this.smokeDryFog.color, this.smokeDryFog.density, true);
        this.smokeDryFog = null;
      }
      this.smokeSkyBack();
      this.seat.skyFade = null;
      return;
    }
    this.smokeDryFog ??= { mode: this.scene.fogMode, color: this.scene.fogColor.clone(), density: this.scene.fogDensity };
    const dry = this.smokeDryFog;
    const grey = Math.min(1, this.smokeFog * 1.5);
    const fogColor = Color3.Lerp(dry.color, this.smokeBlast ? BLAST_FOG : SMOKE_FOG, grey);
    this.putFog(2, fogColor, dry.density + (SMOKE_FOG_DENSITY - dry.density) * this.smokeFog);
    // The sky draws without fog (backdrop.ts): it fades to the same grey, or the skyline, and anyone against it,
    // would show through the haze. Its brightness and glow are uniforms: no shader is built for it.
    if (this.seats.length > 1) {
      // (Split screen: faded for this seat's view only, while it is drawn: beforeSeatDrawn.)
      this.seat.skyFade = { grey, color: fogColor };
      return;
    }
    const sky = this.scene.getMaterialByName('backdrop_skyMat');
    if (sky instanceof StandardMaterial && sky.reflectionTexture) {
      if (this.smokeSky?.mat !== sky) {
        this.smokeSkyBack();
        this.smokeSky = { mat: sky, level: sky.reflectionTexture.level, glow: sky.emissiveColor.clone() };
      }
      sky.reflectionTexture.level = this.smokeSky.level * (1 - grey);
      sky.emissiveColor = Color3.Lerp(this.smokeSky.glow, fogColor, grey);
    }
  }


  /** The sky back as it was, out of the smoke. */
  private smokeSkyBack(): void {
    const s = this.smokeSky;
    if (!s) return;
    this.smokeSky = null;
    if (s.mat.reflectionTexture) s.mat.reflectionTexture.level = s.level;
    s.mat.emissiveColor = s.glow;
  }

  /** Whether smoke hides a point from your eye (tests, and enemy markers). */
  smokeHides(at: Vec3): boolean {
    if (!this.smoke.length) return false;
    const e = this.camera.position;
    return smokeBlocks({ x: e.x, y: e.y, z: e.z }, at, this.smoke);
  }

  /** A solid beam (lasers, rails, freeze rays) that thins away; `anchor`: its start stays on that gun's muzzle (muzzleAnchor.ts). */
  addBeam(from: Vec3, to: Vec3, color: string, width = 0.05, ttlMs = 110, anchor?: MuzzleAnchor | null): void {
    const mesh = createBeam(this.scene, color, width);
    const start = following(from, anchor);
    layBeam(mesh, start(), to);
    if (anchor) {
      const lay = () => (mesh.isDisposed() ? this.onMuzzle.delete(lay) : layBeam(mesh, start(), to));
      this.onMuzzle.add(lay);
    }
    this.effects.push({
      mesh,
      born: performance.now(),
      ttl: ttlMs,
      update: (f) => {
        mesh.scaling.x = mesh.scaling.z = 1 - f * 0.8;
      },
    });
  }

  /** Where the last rope (a grapple's) started when it was first drawn, world, and whether that was a gun's muzzle (tests). */
  lastRope: { from: Vec3; muzzle: boolean } | null = null;

  /**
   * A grapple's rope from a gun's muzzle to the hook, kept on the muzzle as it moves (you're pulled in along it).
   * `from` gives the muzzle each frame (null while no gun is drawn: then `fallback`, where the shot left). `to` is the
   * hook, or (a harpoon's line, the Harpoon Bolter's reel) where the one reeled in is each frame, kept where it last
   * was while that gives null. Returns a function that takes the rope away early (the reel ended).
   */
  addRope(from: () => Vec3 | null, fallback: Vec3, to: Vec3 | (() => Vec3 | null), color: string, width: number, ttlMs: number, hook?: string): () => void {
    const mesh = CreateCylinder('rope', { diameter: width, height: 1, tessellation: 6 }, this.scene);
    const mat = new StandardMaterial('ropeMat', this.scene);
    mat.emissiveColor = Color3.FromHexString(color);
    mat.diffuseColor = Color3.Black();
    mat.disableLighting = true;
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.rotationQuaternion = Quaternion.Identity();
    const end = typeof to === 'function' ? to : null;
    const first = end ? (end() ?? fallback) : (to as Vec3);
    const b = new Vector3(first.x, first.y, first.z);
    let last = fallback;
    const place = () => {
      last = from() ?? last;
      const e = end?.();
      if (e) b.set(e.x, e.y, e.z);
      const a = new Vector3(last.x, last.y, last.z);
      const d = b.subtract(a);
      const len = Math.max(0.01, d.length());
      mesh.position.copyFrom(a.add(b).scale(0.5));
      mesh.scaling.y = len;
      Quaternion.FromUnitVectorsToRef(Vector3.Up(), d.scale(1 / len), mesh.rotationQuaternion!);
    };
    const muzzle = from();
    place();
    this.lastRope = { from: { ...last }, muzzle: !!muzzle };
    // The claw (view.hookModel) where it bites: its tip (+z, 0.3 m ahead of its middle) a little into the surface, its
    // cable trailing back along the rope; gone with the rope.
    if (hook) {
      const dir = b.subtract(new Vector3(last.x, last.y, last.z)).normalize();
      void this.models.instantiate(hook, 'grapple_hook').then(
        (node) => {
          if (mesh.isDisposed()) return node.dispose();
          node.position.copyFrom(b.subtract(dir.scale(0.27)));
          node.rotationQuaternion = Quaternion.FromLookDirectionLH(dir, Math.abs(dir.y) > 0.98 ? Vector3.Forward() : Vector3.Up());
          mesh.onDisposeObservable.addOnce(() => node.dispose());
        },
        () => undefined,
      );
    }
    // On the muzzle as drawn this frame (followMuzzles).
    const follow = () => (mesh.isDisposed() ? this.onMuzzle.delete(follow) : place());
    this.onMuzzle.add(follow);
    const fx: Fx = {
      mesh,
      born: performance.now(),
      ttl: ttlMs,
      update: (f) => {
        mesh.scaling.x = mesh.scaling.z = 1 - f * 0.6;
      },
    };
    this.effects.push(fx);
    // (Ended early: gone with the next frame's effects, as if its time were up.)
    return () => {
      fx.born = -Infinity;
    };
  }

  /**
   * Chain lightning through the points it jumped: a bolt of Binbun's Electric FX along each jump, rooted where it
   * lands, and a crackle where the last one lands (content/vfx.json map.arcs, by source: an arc sentry, an electric
   * fence or a gun). Each bolt plays a few times faster than the pack's, to last about as long as the game's gap
   * between arcs. Where the pack can't play (not in yet, or too many effects at once) the plain jagged line does.
   */
  addArc(pts: readonly Vec3[], color = '#9fd8ff', source: 'mount' | 'fence' | 'default' = 'default', key?: string, anchor?: MuzzleAnchor | null): void {
    // A gun's lightning leaves its muzzle (the event's first point is the shooter's eye on the host, a moment ago).
    const muzzle = anchor?.();
    if (muzzle && pts.length > 1) pts = [muzzle, ...pts.slice(1)];
    // Reduce flashing: one steady beam per source instead of a new crackling bolt each arc (steadyArcs.ts), its
    // start kept on the gun's muzzle.
    if (reduceFlashing()) {
      const first = pts[0];
      this.steadyArcs.hit(key ?? (source === 'fence' && first ? `fence:${Math.round(first.x)},${Math.round(first.z)}` : source), pts, color, undefined, anchor ?? null);
      return;
    }
    const fx = arcFx(source);
    const plain: Vec3[][] = [];
    let drawn = 0;
    const eyes = this.worldEyes();
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const d = new Vector3(a.x - b.x, a.y - b.y, a.z - b.z);
      const len = d.length();
      // Far off the plain line reads as well and costs less.
      const ok =
        !!fx &&
        len > 0.2 &&
        eyeDistance(eyes, b) <= ACCENT_RANGE * 2 &&
        this.vfx.play(fx.zap.pack, fx.zap.effect, new Vector3(b.x, b.y, b.z), {
          scale: fx.zap.scale,
          up: d.scale(1 / Math.max(len, 1e-3)),
          speed: fx.speed,
          only: ZAP_PARTS,
          stretch: { nodes: ZAP_TUBES, by: len / (ZAP_LENGTH * fx.zap.scale) },
        });
      if (ok) drawn++;
      else plain.push([a, b]);
    }
    const end = pts[pts.length - 1];
    if (drawn && fx?.hit && end) this.accent(fx.hit, end);
    for (const seg of plain) {
      this.effects.push({ mesh: createArc(this.scene, seg, color), born: performance.now(), ttl: 140 });
      this.effects.push({ mesh: createArc(this.scene, seg, '#ffffff'), born: performance.now(), ttl: 70 });
    }
  }

  /** A shot's trail: beam weapons draw beams (kept on `anchor`'s muzzle), everything else tracers. */
  addShot(def: WeaponDefinition | undefined, from: Vec3, to: Vec3, color: string, ttlMs = 90, anchor?: MuzzleAnchor | null, charge?: number): void {
    if (def?.charge) {
      // A charge weapon (the Hyper Lumen): a trace that lingers, wider and longer the fuller the charge (a tap: thin and
      // brief), with a pale core at a full charge. Reduce flashing: no core, the trace at 60 % brightness.
      const c = Math.min(1, Math.max(0, charge ?? 1));
      const calm = reduceFlashing();
      this.chargedTraces++;
      this.addBeam(from, to, calm ? dimHex(def.view.tracer, 0.6) : def.view.tracer, 0.025 + 0.085 * c, 220 + 780 * c, anchor);
      if (!calm && c > 0.5) this.addBeam(from, to, '#efe6ff', 0.02 + 0.02 * c, 200, anchor);
    } else if (def?.id === 'core.railgun') {
      // A thick glowing rail that lingers, with a hot white core that snaps off first.
      this.addBeam(from, to, def.view.tracer, 0.14, 750, anchor);
      this.addBeam(from, to, '#ffffff', 0.04, 220, anchor);
    } else if (def?.view.beam) this.addBeam(from, to, def.view.tracer, 0.04, 90, anchor);
    else this.addTracer(from, to, color, ttlMs);
  }

  addTracer(from: Vec3, to: Vec3, color: string, ttlMs = 90): void {
    const mesh = CreateLines('tracer', { points: [new Vector3(from.x, from.y - 0.08, from.z), new Vector3(to.x, to.y, to.z)] }, this.scene);
    mesh.color = Color3.FromHexString(color);
    mesh.isPickable = false;
    this.effects.push({ mesh, born: performance.now(), ttl: ttlMs });
  }

  /** The engine's draw-call counter (Babylon only resets it per frame when asked: `countDraws`). */
  private get drawCounter(): PerfCounter | undefined {
    return (this.scene.getEngine() as unknown as { _drawCalls?: PerfCounter })._drawCalls;
  }

  /** Other players and NPCs drawn as characters (for the performance report). */
  get avatarCount(): number {
    return this.avatars.size;
  }

  /** Shader programs the engine has built so far (one built mid-match is a first-sight stall; perfRecorder). */
  shaderCount(): number {
    const fx = (this.scene.getEngine() as unknown as { _compiledEffects?: Record<string, unknown> })._compiledEffects;
    return fx ? Object.keys(fx).length : 0;
  }

  /** Start counting this frame's draw calls (before `render`), for the performance overlay. */
  countDraws(): void {
    this.drawCounter?.fetchNewFrame();
    this.camCounts.length = 0;
  }

  /** This frame's cameras in order: draws and active meshes each (filled while the probe is on; countDraws empties it). */
  private readonly camCounts: { draws: number; meshes: number }[] = [];
  private camDrawsAt = 0;

  /** What the frame just rendered drew, for the performance overlay (after `countDraws` and `render`). */
  perfCounts(): { draws: number; meshes: number; casters: number; characters: number; effects: number; cameras: { draws: number; meshes: number }[] } {
    const counter = this.drawCounter;
    counter?.addCount(0, true);
    let characters = 0;
    for (const a of this.avatars.values()) if (a.anim && !a.culled) characters++;
    // (`meshes`: the last camera's active meshes, as ever; `cameras` has each one's.)
    return { draws: counter?.current ?? 0, meshes: this.scene.getActiveMeshes().length, casters: this.atmosphere.casterCount, characters, effects: this.vfx.count + this.effects.length + this.zoneVisuals.effectCount(), cameras: this.camCounts.slice() };
  }

  /** Beams laid from a gun's muzzle again each frame (addBeam with an anchor); each goes with its mesh. */
  private readonly onMuzzle = new Set<() => void>();
  /** Scratch point for stream pieces (followMuzzles). */
  private readonly streamAt: Vec3 = { x: 0, y: 0, z: 0 };

  /**
   * Everything drawn on a gun's muzzle, placed where the guns are this frame: beams (addBeam's, and the steady ones
   * of Reduce flashing) and other players' flashes. Run just before the frame is drawn (the scene's before-render),
   * once the camera, your first-person gun and the characters' held guns have all been placed: the characters put
   * the gun in their hands after their animations, inside the scene's render. Run earlier (with the effects'
   * physics, in setCamera) it used the guns of the frame before, and a beam's start lagged behind the muzzle.
   */
  private followMuzzles(now: number): void {
    for (const lay of this.onMuzzle) lay();
    this.impacts.settleStarts(this.scene.getFrameId());
    // Stream pieces in their first moments: off the muzzle, blending into the host's path.
    for (const [id, p] of this.projectiles) {
      if (p.stream) {
        const at = streamPoint(p.stream, p.at, now, this.streamAt);
        p.node.position.set(at.x, at.y, at.z);
        if (now - p.stream.born > 1000) p.stream = undefined;
      }
      // A Swarm rocket's flame is behind it where it is drawn, not where the host has it.
      if (this.swarmFx && (p.node.metadata as { launched?: boolean } | null)?.launched) {
        if (p.movedAt === undefined) SWARM_WAY.setAll(0);
        else p.node.getDirectionToRef(AHEAD, SWARM_WAY);
        this.swarmFx.fly(id, p.node.position, SWARM_WAY, now);
      }
    }
    this.steadyArcs.update(now);
    for (const a of this.avatars.values()) {
      this.followFlash(a, now);
      if (a.pair) this.followFlash(a.pair, now);
    }
  }

  /** A character's gun's flash kept on its muzzle as drawn this frame (followMuzzles). */
  private followFlash(a: GunFx, now: number): void {
    if (a.flashRig?.update(now)) this.placeRemoteFlash(a);
    if (!a.flash) return;
    // Without a muzzle this frame, the shot's star waits a few frames for it rather than being used up (starFlashOn).
    const from = firingMuzzle(a);
    const on = starFlashOn(a, now, !!from);
    a.flash.setEnabled(on);
    if (on && from) {
      from.node.computeWorldMatrix(true);
      a.flash.position.copyFrom(Vector3.TransformCoordinates(from.local, from.node.getWorldMatrix()));
    }
  }

  /** Rooms without lamp light (phones on Low): see render. */
  indoorFill: IndoorFill | null = null;
  /** The sky's reflections on metal and glossy surfaces (Medium and High; skyEnvironment.ts). */
  skyEnvironment: SkyEnvironment | null = null;

  /** The loading screen is up (the session says so). */
  behindVeil = false;
  private readonly veilDraws = new VeilDraws();
  /** Characters are built one a frame (buildTurns.ts). */
  private readonly turns: BuildTurns;
  /** How many wait for frames to be drawn (afterFrames): meanwhile none is put off. */
  private framesWanted = 0;

  render(): void {
    const now = performance.now();
    // The level's walls, gathered over the first pictures after a load (about 2 ms each).
    if (this.walls && !this.walls.ready) this.walls.gather(2);
    const split = this.seats.length > 1;
    // Split screen: each seat's own things in its own view only, and its character in the others' (viewSeats.ts).
    if (split) this.maskSeats();
    // Prop batches' levels of detail (and small props' near shadows) follow the camera (split screen: the nearest seat's).
    const cam = this.scene.activeCamera;
    if (this.propBatches && cam) {
      if (split) this.propBatches.update(cam.globalPosition, now, this.eyesNow());
      else this.propBatches.update(cam.globalPosition);
    }
    // Phones on Low draw no lamp light: rooms get a brighter sky light under a roof instead (indoorFill.ts).
    if (this.scenario.lampsDropped && this.hemi && cam) {
      this.indoorFill ??= new IndoorFill(this.hemi, () => {
        const at = cam.globalPosition;
        return !!this.physics?.raycast({ x: at.x, y: at.y + 0.2, z: at.z }, { x: 0, y: 1, z: 0 }, 40);
      });
      this.indoorFill.update(now);
    }
    this.skyEnvironment?.update(now);
    this.rewinds.update(now);
    this.empFx.update(now);
    this.swarmFx?.update(now, this.atmosphere.quality !== 'low');
    // (Closed up in place: a new list for every picture was 1.7 % of what a fight throws away.)
    let live = 0;
    for (let i = 0; i < this.effects.length; i++) {
      const fx = this.effects[i]!;
      const f = (now - fx.born) / fx.ttl;
      if (f >= 1) {
        if (!fx.shared) fx.mesh.material?.dispose();
        fx.mesh.dispose();
        continue;
      }
      fx.update?.(f);
      this.effects[live++] = fx;
    }
    this.effects.length = live;
    // Batched pieces (glass shards, debris, spent cases) where their bodies and arcs put them this frame.
    for (const b of this.shardBatches.values()) b.flush(cam?.globalPosition);
    this.debrisBatch?.flush();
    this.casings?.flush();
    // Eye adaptation (eyeAdaptation.ts): the exposure eases toward how bright the view is.
    this.heatHaze?.update(now);
    if (cam && this.physics) (this.eye ??= this.makeEye()).update(now, cam);
    // Split screen: the other seats' eyes, each from its own camera; a lift goes on only while its view is drawn.
    if (split && this.eye && this.physics) {
      this.seatEyes.length = Math.min(this.seatEyes.length, this.seats.length - 1);
      for (let i = 1; i < this.seats.length; i++) {
        const e = (this.seatEyes[i - 1] ??= this.makeEye());
        e.apply = false;
        e.enabled = this.eye.enabled;
        e.update(now, this.seats[i]!.camera);
      }
    }
    // Behind the loading screen drawing makes room for the files that are still coming (veilDraws.ts).
    if (!this.veilDraws.due(now, this.behindVeil && !this.framesWanted, this.scene.getWaitingItemsCount())) {
      // (A body a frame is built as before: they don't wait for the drawing.)
      this.turns.between();
      return;
    }
    this.veilDraws.draws(performance.now());
    this.placeFallen();
    try {
      this.scene.render();
    } catch (e) {
      // A render target High's ambient occlusion couldn't make (an iPad's Safari out of video memory, crash reports
      // 2026-12-02): that effect goes, the next frame is drawn without it, the match goes on. Anything else is thrown.
      if (!this.atmosphere.renderFailed(e)) throw e;
      this.scene.getEngine().restoreDefaultFramebuffer();
    }
    // Split screen: between frames the scene's camera is the first seat's again (it is left on the last one drawn),
    // so the world's work that asks for "the camera" always gets the same one.
    if (split && this.scene.activeCamera !== this.seats[0]!.camera) this.scene.activeCamera = this.seats[0]!.camera;
    // (And the world's exposure the first seat's: its eye's lift, left on the last view's by beforeSeatDrawn.)
    if (split) this.eye?.wear();
  }

  /** A view's eye adaptation (eyeAdaptation.ts) on the physics world and the match's time of day. */
  private makeEye(): EyeAdaptation {
    return eyeFor(this.scene.imageProcessingConfiguration, () => this.physics, () => ({ cycle: this.dayCycle, backdrop: this.backdropVisuals }), this.atmosphere.quality);
  }

  /**
   * The match's weather (map/weather.ts matchWeather: the host's choice, else the map's), fixed while it plays.
   * `quality`: draw it as another graphics setting would (the flicker check draws High's on its Low page).
   */
  /** The match's day cycle (session: from the rules and the map; null: the time fixed). Set before buildMap. */
  private dayCycleSetup: { start: number; minutes: number } | null = null;
  /** The day cycle at work (dayCycleView.ts), once the map is built under one. */
  dayCycle: DayCycleView | null = null;
  /** Eye adaptation (eyeAdaptation.ts; tests and the pictures read it): see render. */
  eye: EyeAdaptation | null = null;
  /** Split screen: the other seats' eyes (seat 2's first), each worn while its own view is drawn (beforeSeatDrawn). */
  seatEyes: EyeAdaptation[] = [];
  /** The backdrop of the map built last (the day cycle moves its sky). */
  backdropVisuals: BackdropVisuals | null = null;

  setDayCycle(setup: { start: number; minutes: number } | null): void {
    this.dayCycleSetup = setup && setup.minutes > 0 ? setup : null;
  }

  /** The day cycle's parts and the map they were built for (buildMap), for changeDayCycle. */
  private cycleParts: DayCycleParts | null = null;
  private cycleDoc: MapDocument | null = null;

  /**
   * The match's day cycle changed on the map already built: the host's Host tab or Match setup changed it for the next
   * match on this map (a restart or the next round: no new welcome, no new build). Before this the sun stayed put
   * (owner, 2026-12-01: "i set the map to 24 min day cycle and nothing seemed to move"). Another length goes on from
   * the same clock; off holds the start time; on over a map built without a cycle, the sun, moon, sky, light and haze
   * move from now (the sky's two kept boxes made now), while lit windows and outdoor lamps keep the look they were
   * built with until the next map. The clock is still the match's tick, so every player sees the same time.
   */
  changeDayCycle(setup: { start: number; minutes: number } | null): void {
    const next = setup && setup.minutes > 0 ? setup : null;
    const parts = this.cycleParts;
    const doc = this.cycleDoc;
    if (!parts || !doc || !this.backdropVisuals) {
      this.setDayCycle(next);
      return;
    }
    const cur = this.dayCycle;
    const change = dayCycleChange(cur, next);
    if (change === 'none') return;
    this.dayCycleSetup = next;
    if (cur) {
      cur.dispose();
      this.dayCycle = null;
    }
    if (change === 'off' || !next) {
      // Off: back to the start time and held there.
      const start = cur!.start;
      const sky = parts.setTime(start, start);
      if (sky) parts.relight(sky);
      parts.sunTurned();
      parts.setGlow(lightsOnAt(start) ? 1 : 0);
      return;
    }
    this.backdropVisuals.startCycling();
    this.dayCycle = new DayCycleView(parts, next.start, next.minutes, doc);
  }

  setWeather(w: MapWeather, quality?: GraphicsQuality): void {
    this.weather.set(w, this.weatherSky, this.weatherGround, quality);
  }

  dispose(): void {
    this.leave();
    // (The downloads still waiting hold the scene.)
    this.loadOrder.dispose();
    this.retiring.flush();
    this.flashLights.dispose();
    this.glowLights.dispose();
    this.dayCycle?.dispose();
    this.dayCycle = null;
    this.weather.dispose();
    setCharacterLodCrowd(false);
    this.charTextures?.dispose();
    uploadSpread.setActive(false);
    lateImages.flush();
    for (const list of this.bodyPool.values()) for (const anim of list) anim.dispose();
    this.bodyPool.clear();
    this.pooled.clear();
    this.atmosphere.dispose();
    this.skyEnvironment?.dispose();
    this.skyEnvironment = null;
    this.heatHaze?.dispose();
    this.heatHaze = null;
    this.propBatches?.dispose();
    this.pickupBatch?.dispose();
    this.blood.dispose();
    this.splats.dispose();
    this.impacts.dispose();
    this.environment?.dispose();
    const engine = this.scene.getEngine();
    this.scene.dispose();
    // The engine's shader cache would keep this scene reachable through the effects it compiled (effectScrub.ts).
    scrubCompiledEffects(engine);
    this.physics?.free();
    this.physics = null;
  }
}

/**
 * Browser tests hold flashes still to look at them (window.__flashHold = ms after the shot). Defined once, out here:
 * defined in the view's constructor its two arrows held that view (and its whole scene) after the match ended.
 */
let flashHoldInstalled = false;
function installFlashHold(): void {
  if (flashHoldInstalled) return;
  flashHoldInstalled = true;
  Object.defineProperty(window, '__flashHold', { configurable: true, set: (v: number | undefined) => (MuzzleFlashRig.hold = v), get: () => MuzzleFlashRig.hold });
}

/**
 * The render parts of the performance split (perfProbe.SYS): spans inside `scene.render()` between Babylon's
 * own observables, first in each list so they bracket everyone else's. Off: one boolean check per observable.
 * Animation runs from before the clips to before the render (the clips, then the after-animation aim and grip);
 * mesh evaluation leaves out the skinning inside it (CharacterAnimator times that); render targets are the
 * shadow maps and the mist's depth map; post-processing from the end of the draw to the end of the camera.
 */
function instrumentRender(scene: Scene): void {
  const skin = (t0: number) => {
    perfProbe.add(SYS.skin, t0);
    perfProbe.n[COUNT.skinned]!++;
  };
  scene.onBeforeAnimationsObservable.add(() => void (CharacterAnimator.skinProbe = perfProbe.on ? skin : null), undefined, true);
  scene.onDisposeObservable.addOnce(() => void (CharacterAnimator.skinProbe = null));
  let anim = 0;
  let cull = 0;
  let skin0 = 0;
  let targets = 0;
  let post = 0;
  const on = () => perfProbe.on;
  scene.onBeforeAnimationsObservable.add(() => void (anim = on() ? performance.now() : 0), undefined, true);
  scene.onBeforeRenderObservable.add(() => {
    if (anim && on()) perfProbe.add(SYS.anim, anim);
    anim = 0;
  }, undefined, true);
  scene.onBeforeActiveMeshesEvaluationObservable.add(() => {
    cull = on() ? performance.now() : 0;
    skin0 = perfProbe.sys[SYS.skin]!;
  }, undefined, true);
  scene.onAfterActiveMeshesEvaluationObservable.add(() => {
    if (!cull || !on()) return;
    perfProbe.add(SYS.cull, cull);
    // Skinning ran inside: it is counted on its own.
    perfProbe.sys[SYS.cull]! -= perfProbe.sys[SYS.skin]! - skin0;
    cull = 0;
  }, undefined, true);
  scene.onBeforeRenderTargetsRenderObservable.add(() => void (targets = on() ? performance.now() : 0), undefined, true);
  scene.onAfterRenderTargetsRenderObservable.add(() => {
    if (targets && on()) perfProbe.add(SYS.shadow, targets);
    targets = 0;
  }, undefined, true);
  scene.onAfterDrawPhaseObservable.add(() => void (post = on() ? performance.now() : 0), undefined, true);
  scene.onAfterCameraRenderObservable.add(() => {
    if (post && on()) perfProbe.add(SYS.post, post);
    post = 0;
  }, undefined, true);
}

/** Exported for test/cloudReadyView.test.ts. */
export function solid(scene: Scene, name: string, hex: string): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.1, 0.1, 0.1);
  // WARM-CLOUD-2: made mid-match too (a late avatar, a projectile, a blast, debris): the cloud shadow at once.
  cloudReady(m);
  return m;
}

function glow(scene: Scene, name: string, hex: string, strength = 1): StandardMaterial {
  const m = solid(scene, name, hex);
  m.emissiveColor = Color3.FromHexString(hex).scale(strength);
  return m;
}

/** See-through shards of a broken pane (one per tint, shared by every shard). */
export function glassShardMaterial(scene: Scene, tint: string): StandardMaterial {
  const m = new StandardMaterial(`glassShardMat_${tint}`, scene);
  m.diffuseColor = Color3.FromHexString(tint);
  m.emissiveColor = Color3.FromHexString(tint).scale(0.15);
  m.specularColor = new Color3(1, 1, 1);
  m.specularPower = 200;
  m.alpha = 0.55;
  m.backFaceCulling = false;
  cloudReady(m);
  return m;
}

/** What a player's gun is built with: its optic and its attachments (the gun in their hands is built again when it changes). */
function avatarOpticKey(def: WeaponDefinition, slot: number): string {
  return `${opticFor(def, slot)?.id ?? ''}|${attachmentSig(def, slot)}`;
}

/** A hex colour at `k` of its brightness (Reduce flashing's calmer traces). */
function dimHex(hex: string, k: number): string {
  const c = Color3.FromHexString(hex);
  return new Color3(c.r * k, c.g * k, c.b * k).toHexString();
}

/** A character's world matrices worked out again now, its root and everything under it (GameView.shiftBodies). */
function placeNow(root: TransformNode): void {
  root.computeWorldMatrix(true);
  for (const n of root.getDescendants(false)) (n as TransformNode).computeWorldMatrix?.(true);
}
