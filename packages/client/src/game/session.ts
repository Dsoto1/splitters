import { altWord } from './altHint.ts';
import { OwnSwings, eventClip, isSwing, type ActedEvent } from './eventClip.ts';
import { endedReaders } from './endedHooks.ts';
import { attachPropShots } from './propShotMeshes.ts';
import { tapPropModels } from './propShotModels.ts';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { crashContext } from '../crashReport.ts';
import { targetLabel } from './targetLabel.ts';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import {
  SHOT_TRIGGER,
  BUILT_MOUNT_BASE,
  CLASS_DEFS,
  CLASS_IDS,
  classesInPlay,
  QUICK_MESSAGES,
  RECAP_SECONDS,
  PING_KINDS,
  ORDER_KINDS,
  REFUSALS,
  REFUSAL_TEXT,
  orderSay,
  type OrderKind,
  withTrackVehicles,
  CHUTE,
  CHUTE_GLIDER,
  heightAboveGround,
  matchStats,
  CORE_WEAPONS,
  type MatchSummary,
  gunplayOf,
  bulletPhysics,
  traceBullet,
  mapLadders,
  mapZiplines,
  grabZipline,
  oneHanded,
  mapPortals,
  mapPads,
  LUNAR_PAD_BOOST,
  TINY_SIZE,
  FX_JACKPOT,
  FX_PROTECTED,
  SHIELD_ZONE,
  STATUS_FROZEN,
  HARPOON_PULL_MAX_SECONDS,
  type MatchAward,
  type GameEvent,
  rouletteOn,
  builtInLook,
  viewDirection,
  thirdPersonCamera,
  type ZoneSnapshot,
  BUTTON_FIRE,
  BUTTON_MELEE,
  UNARMED,
  stoppingPower,
  unarmedStrike,
  BUTTON_RELOAD,
  BUTTON_STEER_LOOK,
  BUTTON_THIRD_PERSON,
  BUTTON_AUTO_RELOAD,
  PhysicsWorld,
  SPEED_BOOST,
  TICK_DT,
  rigidOf,
  tippedOver,
  TICK_RATE,
  akimboOf,
  akimboRaise,
  HOLD_KINDS,
  HOLD_LABEL,
  HOLD_CANCEL_TEXT,
  type HoldKind,
  type CarryOver,
  weaponByCode,
  fireModeCount,
  DESTRUCTIBLE_SPECS,
  glassAt,
  cachedWallSections,
  resolveSurface,
  wallSectionAt,
  NPC_ROLES,
  NPC_ROLE_SPECS,
  isCreature,
  zombieLook,
  ZOMBIE_LOOKS,
  waveEnemies,
  waveLook,
  waveTitle,
  matchPhysics,
  combatRulesOf,
  matchTeams,
  type Vec3,
  type WeaponDefinition,
  sideShield,
  npcLookRole,
  type CreatureModel,
  OBJECTIVE_STATES,
  mapFactions,
  mapTeams,
  hasSides,
  turnedOn,
  matchName,
  careerSummary,
  MODE_LABELS,
  NPC_ID_BASE,
  matchRankPoints,
  RANK_POINTS,
  type MatchProgress,
  type NpcSnapshot,
  type PlayerSnapshot,
  buildMapGeometry,
  mapLiquids,
  mapGravityZones,
  JET,
  getItem,
  setPickupPool,
  setSpawnWeapons,
  setThrowables,
  setWeaponsInPlay,
  weaponSetInPlay,
  matchWeather,
  withClouds,
  isWeatherChoice,
  matchDayCycle,
  cycleStartHours,
  cricketsAt,
  seesInDark,
  resolveBackdrop,
  heldModel,
  throwableModel,
  getMountDef,
  airCraftDef,
  getWeapon,
  loadMap,
  pickUsable,
  type MapDocument,
  type ModeSnapshot,
  type MatchPhase,
  type PlayerInput,
  type ScoreEntry,
  type RosterEntry,
  type ServerMessage,
  type ServerStats,
  type MatchRules,
  PLAYER,
  STANCES,
  getProp,
  mapTerrainMesh,
  environmentShapes,
  mountDamageState,
  rulesForAgain,
  rulesForTravel,
  rulesFromSetup,
  type MatchSetup,
  mapPlayerCaps,
  travelNotice,
  withPending,
  nextMapLine,
  validateRotation,
  type GameMode,
  type HostState,
  type MapRotation,
  type RotationCommand,
  type RotationLookup,
  mapIdentity,
  WEAPONS_BY_SLOT,
  parseVoteState,
  pickVoteOptions,
  VOTE_RESULT_SECONDS,
  type VoteCandidate,
  type VoteState,
  propBreakLook,
  AMMO_BOX_MODEL,
  isAmmoBoxPickup,
  inHand,
  weaponCode,
  NPC_LOOKS as CARD_NPC_LOOKS,
  vouchLine,
  MATCH_MIN_SECONDS,
  getLook as cardLook,
  DEFAULT_LOOK,
  raisableShield,
} from '@tiletrigger/shared';
import { uavEnemyBlips } from './uavBlips.ts';
import { portraitsFirst } from './unlockPicture.ts';
import { LEAN, PROJECTILE_VISUALS, leanShift, dodgeTicks } from '@tiletrigger/shared';
import { targetReadout } from './targetReadout.ts';
import { MapVoteHud } from './mapVoteHud.ts';
import { myParty } from './party.ts';
import { GameplayFxWatch } from './gameplayFxWatch.ts';
import type { AudioSystem } from '../audio/audio.ts';
import { BLOOD_PREF_KEY } from './bloodVisuals.ts';
import { frontColour } from './breakWallVisuals.ts';
import { badMapExit, welcomeRefusal } from './rejoinPolicy.ts';
import { cleanStart } from './cleanStart.ts';
import { loadingFadeMs } from '../loadingScreen.ts';
import { REDUCE_FLASHING_EVENT, reduceFlashing, reduceFlashingSetting, saveReduceFlashing, setCalmViews } from './reduceFlashing.ts';
import { visionTeams } from './teamColours.ts';
import { setTeamEmblems } from './teamSymbols.ts';
import { SoundCaptions, type CaptionEar, type Relation } from './soundCaptions.ts';
import { syncPrefs } from './prefSync.ts';
import { RANKS_EVENT, ranksOn, saveRanksOn } from './ranksSetting.ts';
import { COMBAT_PREFS_EVENT, combatPrefs, saveCombatPrefs, type AimMode, type ShakeLevel } from './combatPrefs.ts';
import { blastReached } from './blastCue.ts';
import { CRASH_REACH, blastReach, blastShake, crashShake, rollScale } from './cameraShake.ts';
import { blastRumble, fireRumble, hitRumble, rumble, vibrationSupported } from './rumble.ts';
import { ROOM_LIGHTS_EVENT, roomLightsOn, saveRoomLights } from './roomLights.ts';
import { BULLET_SPEED } from './impactVisuals.ts';
import { bindFullscreenButton, browserTookEscape, dropLateMouse, isFullscreen, pageHoldsEscape, releasePointer, requestMouse, toggleFullscreen } from '../fullscreen.ts';
import { testMode } from '../testMode.ts';
import { frameBudgetMs, governor } from './frameGovernor.ts';
import { doorSoundIds } from './doorSounds.ts';
import { EventFx, fxBudgetFrom } from './eventFx.ts';
import { PAD, hintMode, lastPadIndex, onPadPress, setFirstPad } from '../inputMode.ts';
import type { RendererKind } from '../engine.ts';
import { Hud, deathCause, waitLabelOf, weaponLabel } from './hud.ts';
import { blockedSlots, protectedSlots } from './hitMarks.ts';
import { cuts, drawnZone } from './hitLook.ts';
import { Seat } from './seat.ts';
import { type PadChoice, defaultPads, padWords, seatPad, splitScreenOffered, standardPads } from '../seatPad.ts';
import { PadOwners } from './padOwners.ts';
import { SeatPlayer, type SeatHost } from './seatPlayer.ts';
import { takeLifeFacing } from './lifeFacing.ts';
import { loadDeathRecap, loadGunsmithPanel, loadRangePicker } from './lazyChunks.ts';
import { SEAT_COLORS, layTwoHuds, splitHud, type CouchPanel } from './couch.ts';
import { TWO_LAYOUTS, TWO_LAYOUT_EVENT, TWO_LAYOUT_LABELS, loadTwoLayout, saveTwoLayout, sideBySide, type TwoLayout } from './twoLayout.ts';
import { shorterHalfTan } from './viewsProbe.ts';
import { fourStrip, panelHtml, threeStrip, type StripInput } from './fourStrip.ts';
import { dealtPickups } from './matchPreload.ts';
import { mapsAtStart, mapsHint, nextMaps, quarterView } from './mapToggle.ts';
import { couchLineup, couchSeats, lineupPads, seatName, seatSecond, unseatSecond } from '../couchSeats.ts';
import { couchLineOf, couchLineShown } from './couchJoin.ts';
import { type HeldChange, HeldPicture, type Programs } from './heldPicture.ts';
import { reloadShown } from './reloadShown.ts';
import { DamageNumbers, SprayReadout, autoReloadOn } from './combatReadouts.ts';
import { noticedCueOn } from './combatReadoutPrefs.ts';
import { NoticedCue, type NoticedEntry } from './noticedCue.ts';
import { MountState, type ClientMount } from './mountState.ts';
import { usePrompt, type UseWorld } from './usePrompt.ts';
import { RiderPlacement } from './riderPlacement.ts';
import { Shoulder, loadShoulderPrefs, saveShoulderPrefs } from './shoulder.ts';
import { TP_CLOSE, cameraRoom, cameraSpace, ownAim, ownBodyDrawn, ownPose } from './ownBody.ts';
import { LocalTransport } from './localTransport.ts';
import { START_CANCELLED, slowStartBack, startStageLine, watchSlowStart } from './startProgress.ts';
import { BotDebugView, botDebugWanted } from './botDebugView.ts';
import { SYS, netProbe, perfProbe } from './perfProbe.ts';
import { perfOn } from './perfSwitches.ts';
import { SPAWN_GATE_CAP_MS, SpawnGate, spawnGateLine, teamSpawns } from './spawnView.ts';
import { uploadSpread } from './charWarmup.ts';
import { PerfOverlay, loadPerfOverlay, savePerfOverlay } from './perfOverlay.ts';
import { loadHitboxOverlay } from './hitboxPrefs.ts';
import type { GodotVfx } from './godotVfx.ts';
import { CompareRun } from './compareRun.ts';
import { GpuTimes } from './gpuTimes.ts';
import { PerfRecorder, captureTrace, downloadJson, fileStamp, type RecorderContext } from './perfRecorder.ts';
import { NetTransport } from './netTransport.ts';
import { HostPanel, type SetupView } from './hostPanel.ts';
import { LIVE_IDS, setupOfMatch } from './hostSetup.ts';
import { loadSignaling, type HostLink } from './transport.ts';
import { loadRelay, relayParams } from './relay.ts';
import { ROTATION_PRESETS, inSuite } from '../playlists.ts';
import { PauseMenu } from './pauseMenu.ts';
import type { ScreenMarker } from './hud.ts';
import { PingBoard } from './pings.ts';
import { CHAT_WHEEL_TYPE, LATCHED_HINT, chatEntries, orderEntries, orderOfPick, pingEntries, squadCallout } from './sayWheels.ts';
import type { BoardData } from './scoreBoard.ts';
import { CoverState } from './coverState.ts';
import { FOAM_COLOR } from './foamWall.ts';
import { IceBlocks } from './iceBlocks.ts';
import { AmmoBoxState } from './ammoBoxState.ts';
import { FortsClient } from './fortsClient.ts';
import { HOSTAGE_SLOT_BASE, ModeHud } from './modeHud.ts';
import { RING, type MapArrow, type MinimapBlip } from './minimap.ts';
import { mapBlips } from './empOut.ts';
import { SQUAD_COLOR, SquadHud } from './squadHud.ts';
import { RouletteHud } from './rouletteHud.ts';
import { AwardsHud } from './awardsHud.ts';
import { ProgressScreen, type AfterAction } from './progressScreen.ts';
import { afterChoices, cardResult, nextPoolMap, type AfterChoice } from './afterMatch.ts';
import { CardTurn, PROGRESS_BOARD_MS } from './cardTurn.ts';
import { CareerTally, endReason, matchResult, type EndReason } from './careerTally.ts';
import { ProfileCard, type ProfileCardData } from './profileCard.ts';
import { PlayerCardView, type PlayerCardAction, type PlayerCardSubject } from './playerCard.ts';
import { loadCard, sendVouch } from '../profile.ts';
import { LobbyAdvertiser, builtHub, hubAddress, hubSetting } from './hub.ts';
import { myRegion } from '../profile.ts';
import { currentAccount } from '../account.ts';
import { mapFileOf, sendPlayReport } from '../communityMaps.ts';
import { pickFile } from './communityPlays.ts';
import { statusColor } from './arsenalVisuals.ts';
import { InputState, saveMousePrefs } from './input.ts';
import { saveSeatStickPrefs, type SeatStickPrefs } from './mousePrefs.ts';
import { stickFeelOf } from './stickFeel.ts';
import { loadGuests, newcomer, rememberSeatControls, rememberSeatPicks } from '../couchGuests.ts';
import { ASSIST_CONE, aimAssistChoice, aimAssistIn, aimAssistPull, onTargetCone, saveSeatAimAssist, stickSlowdown } from './aimAssist.ts';
import { CATEGORY_ACTIONS, hintKey, touchHints } from './keyBindings.ts';

import { TouchControls, type TouchContext } from './touchControls.ts';
import { CategoryWheel, WeaponWheel, wheelEntries } from './weaponWheel.ts';
import { ChatBox } from './chatBox.ts';
import { chatHears } from '@tiletrigger/shared/chat';
import { MuteList } from './chatMute.ts';

import { WeaponRequest } from './weaponRequest.ts';
import { CategoryPicks, WHEEL_CATEGORIES, type WheelCategory, byCategory, categoryKeyPick, categoryOrder } from './wheelCategories.ts';
import { isTouchDevice } from '../touchDevice.ts';
import { CoachHud } from './coachHud.ts';
import { TipBook, waitsForRound, type TipId } from './tips.ts';
import { KeyCardHud, KeyCardTimer, keyCardDue, loadKeyCard, saveKeyCard } from './keyCard.ts';
import { Tutorial, setTutorialState } from './tutorial.ts';
import { zoomLookScale } from './lookFilter.ts';
import { OpticEye } from './opticEye.ts';
import { holdoverFor } from './holdover.ts';
import { stepZoom, zoomSteps } from './scopeFeel.ts';
import { ScopeHold } from './scopeHold.ts';
import type { GlintSource } from './scopeGlint.ts';
import { plantHintFor } from './plantHint.ts';
import { markerSetting } from './crosshair.ts';
import { Interpolator, spawnedIn, type RemotePose } from './interpolation.ts';
import { LocalPlayer } from './prediction.ts';
import { TriggerLatch, shotDelay } from './triggerLatch.ts';
import { HandSigns } from './handSign.ts';
import { awayLine, isPerson, ownName } from './person.ts';
import { OwnRounds, settleLate, shotStops } from './ownRounds.ts';
import { drawOwnShot, hitKickOf, nearness } from './ownShot.ts';
import { VehiclePrediction, predictVehicles } from './vehiclePrediction.ts';
import { FOAM_SOUNDS, SessionAudio } from './sessionAudio.ts';
import type { Ear } from '../audio/ears.ts';
import { topScorer } from '../audio/announcer.ts';
import { ownLine, streakLine } from './ownLines.ts';
import { RespawnWait } from './respawnWait.ts';
import { abilityButton, endsCloak, statusLines } from './statusLines.ts';
import { aimThrow } from './throwArc.ts';
import { streakLabel } from './streakLabel.ts';
import { Dive } from './dive.ts';
import { LowHealthWarning } from './lowHealth.ts';
import { NIGHT_CUE_SOUNDS, nightCueVoice } from './nightSightCue.ts';
import { WeatherAudio } from './weatherAudio.ts';
import { ActiveSounds, AmbienceBed, ENGINE_SOUNDS, EngineSounds } from './loopAudio.ts';
import { MapSounds } from './mapSounds.ts';
import { ListenerRoom, ROOM, RoomCache } from '../audio/roomEcho.ts';
import { grazeOf, lineClear } from '../audio/nearMiss.ts';
import { Surroundings } from '../audio/surroundings.ts';
import { footstepSoundId, impactSoundId, impactStyle, rangeEffects, smallSplash } from './fxMap.ts';
import { SplashMerge } from './splashMerge.ts';
import { BarrelGive, BarrelLead } from './barrelGive.ts';
import { ScenarioState, type BarrelPose } from './scenarioState.ts';
import { VISUAL_EVENTS, lateEvents } from './snapshotMerge.ts';
import type { Transport } from './transport.ts';
import { BODIES_PREF_KEY, DEFAULT_FOV, GameView, slotColor } from './view.ts';
import type { AvatarSpec } from '../content/creatures.ts';
import { ADS_FOV } from './sightPose.ts';
import { hasPicks } from './gunPieces.ts';
import { eyepieceOf, opticFor, ownOpticsChanged, picksFor, seatPicks, setRosterOptics } from './optics.ts';
import { myOpticFor, myOptics, onOpticsChange, picksRuleChanged, setMyOptic } from '../opticPrefs.ts';
import { ATTACHMENT_SLOT_NAMES, attachmentKey, attachmentRoom } from '@tiletrigger/shared/attachments';
import { loadGraphicsQuality, currentFrameCap, loadFirstPersonMode, setRenderRatioCap } from './graphicsSettings.ts';
import { FLOOR_RATIO, FloorWatch } from './floorScale.ts';
import { bothGunsFired, gunPan, reloadDipAmount, shotGun } from './pairView.ts';
import { VehicleCamera } from './vehicleCamera.ts';
import { rideCast, rideFrame, seatHands, vehicleBars } from './rideSeat.ts';
import { clawed } from './claws.ts';
import { defeatLine, matchGoal } from './matchGoal.ts';
import { TAB_SLOWING_TEXT, TabToll } from './tabToll.ts';
import { CardStay, KILL_CAM_SECONDS, SpectatorCam, followable, freeCamBounds, spectateRule, watchHint, type CameraPose, type FreeBounds, type SpectateRule } from './spectatorCam.ts';

/** Small splashes drawn as their own impacts (`?perfoff=streamfx`: every splash a blast, as before). */
const STREAM_FX = perfOn('streamfx');
const weaponDef = (id: string) => CORE_WEAPONS[id];



/** The four move keys as a hint reads them ("WASD"). */
const moveKeys = (): string => {
  if (touchHints()) return 'the pad';
  if (hintMode() === 'pad') return 'the left stick';
  const k = ['forward', 'left', 'back', 'right'].map((a) => hintKey(a));
  return k.every((x) => x.length === 1) ? k.join('') : k.join('/');
};

/** Somebody who sat down in the match and isn't alive after this waits for a round: their view is as good as it gets. */
const SAT_MS = 700;
/** How near (m) your middle comes to a prize bubble's to find it. */
const PRIZE_REACH = 1.1;
/** The view's roll at a full lean (rad, about 4°; Camera shake scales it: lean view in session.ts leanView). */
const LEAN_VIEW_ROLL = 0.07;
/**
 * First person through a dodge-step or a combat roll (sim/moves.ts DODGE, ROLL): never a flip. The eye drops to the
 * crouch's height for a roll (the stance's own eased drop) and the view banks at most this far toward a sideways step or
 * roll, most at its middle (rad: about 2° and 3.5°), scaled by Camera shake like the lean's roll, none with reduce-motion.
 */
const DODGE_VIEW_ROLL = 0.035;
const ROLL_VIEW_ROLL = 0.06;
/** How long a board that has just joined the loading screen stays before the countdown (ms). */
const LOADING_BOARD_HOLD_MS = 1600;
/**
 * How long after the welcome other downloads may be held behind the characters' (content/loadOrder.ts: only while
 * character files are on their way, and two at a time even then, so nothing starves). On a 3 Mbit line the bots'
 * bodies take most of a minute; a 20 s cap let sixty guns in beside them, and they took half a minute more.
 */
const MATCH_CHARACTERS_FIRST_MS = 90000;
/** The longest the load waits for your team to come with the roster (ms, from the load's start: prepareMatch). */
const ROSTER_TEAM_WAIT_MS = 4000;
/** A slow load puts the board on the loading screen this long after the files start coming in (ms), half way or not. */
const LOADING_STAGE_AFTER_MS = 4000;

export interface SessionOptions {
  engine: AbstractEngine;
  rendererKind: RendererKind;
  canvas: HTMLCanvasElement;
  transport: Transport;
  audio: AudioSystem;
  /** Label for the pause menu's exit button ("Back to MapMaker", "Leave match"). */
  exitLabel: string;
  showStats: boolean;
  /** F5 leaves the match (MapMaker TEST toggles with F5). */
  exitOnF5: boolean;
  /**
   * MapMaker's Play from here: the facing the host starts this player with. The look starts there, so the inputs sent
   * before the first snapshot shows the player alive don't turn them back to yaw 0 (the host takes each input's look).
   */
  startLook?: { yaw: number; pitch: number };
  /** The same match going on in a new session (its host changed, a link came back): the view this player had in it. */
  onFoot?: OnFootView;
  /** An in-browser match friends can be let into (pause menu → Host game). */
  hostable?: boolean;
  /**
   * Called when the player leaves or the transport closes. `reason` is set for unexpected closes.
   * `travel`: a scenario chain moves on (a won co-op map with a next map, or the server changing map).
   */
  /** `how`: lost (the connection to a match we were playing dropped: worth reconnecting), rejected (the server refused or removed us). */
  /** `end`: how the match stood when it ended for us (the standings, map and rules), once it had taken us in. */
  onExit: (reason?: string, travel?: Travel, how?: 'lost' | 'rejected', end?: SessionEnd) => void;
  /** Local matches in a playlist: a co-op win moves on even without a "Next map" link. */
  chain?: boolean;
  /** Called once the map is loaded and the first frame can render. */
  onReady?: () => void;
  /** Your character's portrait for the HUD (rendered by the menus). */
  portrait?: Promise<string>;
  /** Any look's portrait (the menus' renderer): the HUD follows your body when Random characters gives you a new one. */
  portraitOf?: (look: string) => Promise<string>;
  /** Host game across a map change: the join code already open (friends come back to it), and the game browser listing's name when it was listed. */
  hosting?: { peer: HostLink; listing?: string };
  /**
   * Host online from the start (Match setup's Host online; Host this map, after a host left): the same as the Host
   * tab's Host online, without its restart: a join code, and listed in the game browser when there's a hub.
   */
  autoHost?: boolean;
  /** A line to show as the match starts ("Host left: Ann is taking over"). */
  greeting?: string;
  /** The map picker for the host's Change map (pause menu → Match): the front end's map cards. `title`: its heading and button. */
  mapPicker?: (o: { mode: GameMode; current: string; suiteOnly: boolean; title?: string; onPick: (map: MapDocument, mode: GameMode) => void; onClose: () => void }) => HTMLElement;
  /**
   * Match Setup's own tabs for the Host tab (the front end's FrontEnd.pauseSetup): `live` the controls that apply now.
   * Null where Match Setup doesn't list the map.
   */
  setupPanel?: (o: { setup: MatchSetup; map: MapDocument; max: number; live: readonly string[]; onChange: (s: MatchSetup) => void }) => SetupView | null;
  /**
   * The map rotation this browser keeps across map changes (offline and Host game; main.ts holds it):
   * after each match the next of its maps instead of a replay. `load` fetches a map of our suite;
   * `info` is a map's name and the modes it plays (null: not one of ours).
   */
  rotation?: {
    list: MapRotation;
    load(id: string): Promise<MapDocument | null>;
    info: RotationLookup;
    /** Our suite's maps that play `mode`, each with its player cap for it (the next-map vote's ballot: sim/mapVote.ts). */
    pool(mode: GameMode): VoteCandidate[];
    /** The host's "Vote on the next map" setting (on by default; kept by the page). */
    vote: { get(): boolean; set(on: boolean): void };
  };
  /** A Story stage (main.ts storyRun): played alone it ends on the post-match card, with no vote on ordinary maps. */
  story?: boolean;
  /** A suite map's picture by ID (the vote's cards), or null. */
  mapPicture?: (id: string) => string | null;
  /** P5: MapMaker on the map played, from the post-match card (Edit a copy in MapMaker; your own map: Edit). */
  editMap?: { kind(id: string): 'copy' | 'edit' | null; open(id: string): void };
  /** Joined a friend's game by its code (Join by code, an invite link): the pause menu offers an invite link to it. */
  joinCode?: string;
  /** The tutorial (tutorial.ts): its step card over the match, Skip in it and in the pause menu (back to the menu). */
  tutorial?: boolean;
  /** First-time tips (tips.ts); off in the tutorial and in browser tests (main.ts). */
  tips?: boolean;
  /** The first match's key card (keyCard.ts, P4); off in the tutorial, a range and browser tests (main.ts). */
  keyCard?: boolean;
  /**
   * Test my loadout (the Armory; main.ts playRange): the Training Range alone, no scorebar, and Back
   * from the pause menu's top (Esc again, controller B) leaves, as the exit button does, back to the loadout.
   */
  range?: boolean;
  /** The pause menu's Back label on a range (absent: Loadout; the Practice range from Quick Play: Menu). */
  rangeBack?: string;
  /** A range from the Armory's Try it: the weapon in your hands from the start. */
  rangeHand?: string;
  /** A range, as it ends: the weapon in your hands then (the Armory opens on it). */
  rangeHeld?: (weapon: string | null) => void;
  /**
   * Your career (careerStats.ts, docs/PLAYER_PROFILES_PLAN.md): each match you play to the end is summed into it, and
   * your profile card shows under the scoreboard. main.ts leaves it out for MapMaker TEST and the tutorial.
   */
  career?: { /** Add the match to your career; its progress for the post-match screen (progressScreen.ts), if it counts. `waves`: a wave mode's waves survived. */ record(m: MatchSummary, waves?: number, /** Prize bubbles found this match (unlock keys). */ found?: string[]): MatchProgress | void; /** Your prize finds (net/unlocks.ts): those bubbles aren't drawn for you. */ finds?(): string[]; /** You walked into a prize bubble: keep its find (true when it's new). */ find?(key: string): boolean; card(): ProfileCardData; /** Your career's rank points (careerStats.ts myRankPoints; Ranks & badges). */ points?(): number; /** Your favourite class (a ClassId): picked for you as you join a match with classes. */ favClass(): string | null };
}

/** How a match stood when it ended for this player: the last standings, and enough to host the same match again. */
export interface SessionEnd {
  /** The final scoreboard as this player last saw it. */
  board: BoardData;
  /** The map as the match sent it, and the rules it played. */
  map: MapDocument;
  rules: MatchRules;
  /** Players in the match then (people and bots): roughly the bot fill to host it again. */
  fill: number;
  /** Their view on foot then: kept where the same match goes on (a change of host, a reconnect). */
  onFoot: OnFootView;
}

/** How a player looks on foot: in third person or not, over the left shoulder or the right. */
export interface OnFootView {
  thirdPerson: boolean;
  left: boolean;
}

/** Where a scenario chain goes next: a suite map ID (local "Next map"), or the server's new map (its name). */
export interface Travel {
  id?: string;
  map?: string;
  carry?: CarryOver;
  /** The host changed map (offline, Host game): play `map` with these rules, players and bot skill. */
  host?: { map: MapDocument; rules: MatchRules; fill: number; skill: HostState['skill']; botSet?: HostState['botSet'] };
  /** The card's Play again: the match just played once more (a Story stage is still that stage: main.ts). */
  again?: boolean;
  /** Host game: the join code, handed on to the next match (friends were sent `travel` and rejoin it). */
  hosting?: { peer: HostLink; listing?: string };
}

const $ = (id: string) => document.getElementById(id)!;
/** The mode's name in the match. */
const modeTitle = (rules: MatchRules): string => (rules.mode === 'core.coop' ? 'Co-op Mission' : rouletteOn(rules) && rules.mode !== 'core.roulette' ? `Roulette: ${MODE_LABELS[rules.mode]}` : matchName(rules));

/**
 * One match from the player's point of view: transport messages in, predicted
 * local movement, interpolated remote players, HUD. The same class serves
 * online play, offline bot matches and MapMaker TEST.
 */
export class GameSession {
  readonly view: GameView;
  /** The local players on this screen (seat.ts; split screen): one today. */
  readonly seats: Seat[] = [new Seat(0)];
  /** Seat 0: the session's own HUD, input, slot and predicted player are its. */
  private get playerSeat(): Seat {
    return this.seats[0]!;
  }
  private get hud(): Hud {
    return this.playerSeat.hud;
  }
  /** Damage numbers and the spray pattern (combatReadouts.ts; HUD options, off by default). */
  private readonly damageNumbers = new DamageNumbers(document.getElementById('damage-numbers')!);
  /** The noticed cue (noticedCue.ts): bots whose notice meter on you is filling, from the match's private state `nb`. */
  private readonly noticedCue = new NoticedCue();
  private noticedBy: [number, number][] = [];
  private noticedAt = performance.now();
  /** The flicker check's `noticed` moment: entries shown instead of the match's (null: the match's). */
  private noticedTest: NoticedEntry[] | null = null;
  private readonly spray = new SprayReadout(document.getElementById('spray-readout')!);
  private get input(): InputState {
    return this.playerSeat.input;
  }
  /** The weapon wheel by category (hold Q, hold a controller's Y, or the Weapons button on a phone). */
  private readonly wheel = new CategoryWheel(document.getElementById('hud')!);
  /** Each weapon category's last pick (the wheel's quick flick and the category keys come back to it). */
  private readonly categoryPicks = new CategoryPicks();
  /** The weapon last told to categoryPicks. */
  private notedHeld = 0;
  /** Fireteams: the order wheel (hold B, hold a controller's d-pad up, or the Orders button on a phone). */
  private readonly orderWheel = new WeaponWheel(document.getElementById('hud')!, 'order-wheel');
  /** The quick-chat wheel (the controller's d-pad up held; touch's Chat button): the quick messages on a ring. */
  private readonly chatWheel = new WeaponWheel(document.getElementById('hud')!, 'chat-wheel');
  /** The ping wheel (the ping key held, the controller's d-pad up held, touch's Ping): Mark and the callouts. */
  private readonly pingWheel = new WeaponWheel(document.getElementById('hud')!, 'ping-wheel');
  /** Text chat and quick messages, bottom left (chatBox.ts); the box opens with Enter or the team chat key. */
  private readonly chatBox = new ChatBox(document.getElementById('hud')!);
  /** Players muted on this device (chatMute.ts): their chat and quick messages are not shown. */
  private readonly mutes = new MuteList();
  /** The host relays text chat (its welcome said `ch`). */
  private chatHost = false;
  /** Chat lines that came (shown or muted), for the tests. */
  private chatHeard = 0;
  /** The chat box opened with the mouse locked: losing the lock (Esc) closes it. */
  private chatLocked = false;
  /** Fireteams' squad HUD: your squad's portraits, health and order; its minimap markers and colour (Part 2). */
  private readonly squadHud = new SquadHud(document.getElementById('hud')!, (look) => this.opts.portraitOf?.(look) ?? Promise.reject(new Error('no portraits')));
  /** Fireteams: you lead a squad now (its id), and its current order (the HUD's line); null: you lead none. */
  private squadLed: number | null = null;
  private squadOrder: OrderKind | null = null;
  /** Phones and tablets: the on-screen controls (null with a mouse). */
  private touch: TouchControls | null = null;
  private readonly interp = new Interpolator();
  private readonly sfx: SessionAudio;
  /** Sound captions (Options → Accessibility; soundCaptions.ts): idle while the setting is off. */
  private readonly captions: SoundCaptions;
  /** The weather's rain and wind (weatherAudio.ts), and the weather last shown. */
  private readonly weatherSound: WeatherAudio;
  /** Looped sounds (sound pass 2, loopAudio.ts): zones and burning flares, vehicle engines, the map's ambience bed. */
  private readonly activeSound: ActiveSounds;
  private readonly engineSound: EngineSounds;
  private ambience: AmbienceBed | null = null;
  /** What stands on the map and sounds: tower clocks, flags, birds in the trees (mapSounds.ts). */
  private mapSounds: MapSounds | null = null;
  /** The listener's room and the rooms sounds come from (audio/roomEcho.ts): the indoor bed and the room echoes. */
  readonly listenerRoom = new ListenerRoom((at) => this.view.roomShape(at));
  /** A shared screen's other players' indoor levels, for the map's beds only (SS-BEDS); the room echo stays the first player's. */
  private readonly seatRooms: ListenerRoom[] = [];
  /** Tests: hear the room from here instead of from the camera (the e2e flow walks the ear in and out of a room). */
  roomEar: Vec3 | null = null;
  private readonly rooms = new RoomCache((at) => this.view.roomShape(at));
  /** What a gun outdoors echoes off, by place (audio/surroundings.ts). */
  private readonly surroundings = new Surroundings((from, dir, max) => this.view.raycastLevel(from, dir, max));
  /** The day cycle's start hour (null: no cycle) and whether its bed is the night's now (null: no cycle). */
  private dayStart: number | null = null;
  private ambienceDark: boolean | null = null;
  private weatherKey = '';
  private readonly abort = new AbortController();
  private get slot(): number {
    return this.playerSeat.slot;
  }
  private set slot(v: number) {
    this.playerSeat.slot = v;
  }
  private get local(): LocalPlayer | null {
    return this.playerSeat.local;
  }
  private set local(v: LocalPlayer | null) {
    this.playerSeat.local = v;
  }
  /** Ends bullets' shot shapes for your prediction's physics (game/propShotMeshes.ts). */
  private detachShots: (() => void) | null = null;
  /** Your prediction's physics world (M01d): freed once, last, when the session closes or the next map's world replaces it. */
  private predictWorld: PhysicsWorld | null = null;
  /** This player has had a life in this match (the first one may start looking up or down: Play from here). */
  private livedBefore = false;
  /** Spawns, portals, jump pads and ziplines read off movement, for their effects (gameplayFxWatch.ts). */
  private fxWatch: GameplayFxWatch | null = null;
  private map: MapDocument | null = null;
  private scenario: ScenarioState | null = null;
  /** Physics barrels as drawn this frame (reused: ScenarioState.barrelPoses). */
  private readonly barrelPoses = new Map<number, BarrelPose>();
  private barrelLead = new BarrelLead();
  /** When each objective last changed state, for fading out finished ones on the HUD. */
  private objectiveChanged = new Map<number, number>();
  private phase: MatchPhase = 'playing';
  private timeLeft = 0;
  private scores: ScoreEntry[] = [];
  private serverStats: ServerStats | null = null;
  private winner: string | null = null;
  /** What broke the tie, when a tie-break decided the match (round_end `why`), or that nobody won. */
  private winWhy: EndReason | null = null;
  /** Last known health fraction of every player and NPC, for the target bar. */
  private readonly hp = new Map<number, number>();
  private rules: MatchRules | null = null;
  /** Out of play: the kill cam, following someone and the free camera (spectatorCam.ts). */
  private readonly specCam = new SpectatorCam();
  /** Your trigger and sprint before each input goes out (triggerLatch.ts). */
  private readonly triggerLatch = new TriggerLatch();
  /** Your rounds as drawn, settled by the match's word on where they went (ownRounds.ts: one shot, one hole). */
  /** What the match's messages start on screen (flashes, tracers, holes, blood, blasts), run on the frame's time (eventFx.ts). */
  readonly eventFx = new EventFx({
    budgetMs: fxBudgetFrom(typeof location === 'undefined' ? '' : location.search, !!testMode() || (typeof navigator !== 'undefined' && navigator.webdriver === true)),
    passThrough: () => typeof document !== 'undefined' && document.hidden,
  });
  readonly ownRounds = new OwnRounds({ removeHole: (r) => this.view.impacts.removeHole(r), moveHole: (r, by) => this.view.impacts.moveHole(r, by) });
  /** The frame time, smoothed (s): how far a slow frame's shots are spread back to their ticks (shotDelay). */
  private frameEwma = 1 / 60;
  /** Spectating by choice (the roster marks you `sp`): out of the match until you join again. */
  private spectator = false;
  /** Your match for your career (careerTally.ts) and your profile card under the scoreboard (profileCard.ts): with `opts.career` only. */
  private careerTally: CareerTally | null = null;
  private profileCard: ProfileCard | null = null;
  /** Another player's card, opened from a scoreboard row (playerCard.ts). */
  private playerCard: PlayerCardView | null = null;
  /** The host lets players spectate by choice (welcome `spectate`). */
  private canSpectate = false;
  /** The host lets players switch team mid-match (welcome `ts`) and this is a team mode. */
  private canSwitchTeam = false;
  /** The host says teams are locked for the rest of this match (snapshot `tw.tl`): no switching, the pause menu says so. */
  private teamsLocked = false;
  /** Out of play this frame: spectating, or dead in a running match. */
  private outOfPlay = false;
  /** Something to use in reach (the use prompt's own test, updateScenarioHud): touch's Use button shows. */
  private useHere = false;
  /** The latest shot that hit you: who fired it and from where (the kill cam looks there when the killer isn't in view). */
  private lastHitBy: { slot: number; from: Vec3; at: number } | null = null;
  /** Where the free camera may fly. */
  private freeBounds: FreeBounds | null = null;
  /** The view angles sent last tick (turning while watching counts as activity). */
  private readonly handSigns = new HandSigns();

  /** The name shown for whoever you just hit (targetLabel: in Roulette, with the character they wear this life). */
  private targetLabel(target: number): string {
    const name = this.hud.name(target);
    if (target >= NPC_ID_BASE) return name;
    return targetLabel(name, builtInLook(this.looks.get(target))?.name, !!this.rules && rouletteOn(this.rules));
  }

  /** Whose side a sound's maker is on, from the player in `me` (Sound captions: a teammate's caption as friendly). */
  private relationOf(me: () => number): Relation {
    return (slot) => {
      if (this.allied) return slot < NPC_ID_BASE ? 'friend' : 'enemy';
      const mine = this.hud.team(me());
      return mine && mine.id === this.hud.team(slot)?.id ? 'friend' : 'enemy';
    };
  }

  /** The drag a weapon's rounds fly with under this match's ballistics, so drawn rounds slow as the host's do. */
  private dragOf(def: WeaponDefinition | undefined): number {
    const b = def ? gunplayOf(def).ballistic : null;
    return b ? bulletPhysics(b, this.rules ?? {}).drag : 0;
  }

  /** A round of `def` fired from `from` hit you: the view's hit kick (view.hitKick), a pellet its share of the blast. */
  private kickMe(def: WeaponDefinition | undefined, from: { x: number; z: number }): void {
    if (!def) return;
    // (ownShot.ts: one rule for every player on the screen.)
    const k = hitKickOf(def, from, this.view.cameraPosition(), this.input.yaw);
    this.view.hitKick(k.power, k.side);
    rumble(hitRumble(k.rumble), this.input.padActive, this.input.padChoice);
  }

  /** Who your shot hit, by name and health (`hud`: whose shot it was; split screen: a further player's own). Its marker: hud.hitEvent. */
  private hitFeedback(hits: readonly (number | null)[], hud: Hud = this.hud): void {
    const target = hits.find((h): h is number => h !== null && h !== undefined);
    if (target === undefined) return;
    hud.showTarget(this.targetLabel(target), this.hp.get(target) ?? 1, target >= NPC_ID_BASE ? '#e74c3c' : (hud.team(target)?.color ?? '#ff8a3d'), target >= NPC_ID_BASE ? -1 : hud.teamIndex(target));
  }
  /** Players under spawn protection in the last snapshot (FX_PROTECTED): your hits on them ping and strike as on a shield. */
  private shieldedSlots = new Set<number>();
  private readonly guarded = (slot: number): boolean => this.shieldedSlots.has(slot);
  /** Those and players in Overdrive: your hits on them show the ring. */
  private blockedHits = new Set<number>();
  private readonly blocked = (slot: number): boolean => this.blockedHits.has(slot);
  /** Held weapon, life and seat last frame: a change lets a toggled aim go. */
  private aimState = '';
  private outcome: 'victory' | 'defeat' | null = null;
  /** Role and faction of each NPC seen, for names and looks. */
  private npcInfo = new Map<number, { role: number; faction: number; size: number }>();
  /** Character look of each player slot (from the roster). */
  private looks = new Map<number, string>();

  /** Tests (the flashing flow's jackpot moment): Roulette's jackpot card and glow, as a jackpot life shows them, in any match. */
  private testJackpot(): void {
    if (!this.map) return;
    this.rouletteHud ??= new RouletteHud(this.hud, this.input, this.map, () => this.rules, () => this.slot, this.opts.portraitOf);
    this.rouletteHud.spawned(this.looks.get(this.slot) ?? DEFAULT_LOOK, 1);
  }

  /** A player plays another look from now (Random characters): their body, size, portrait and arms follow. */
  private relook(slot: number, look: string): void {
    this.looks.set(slot, look);
    const entry = this.lastRoster?.find((p) => p.slot === slot);
    if (entry) {
      entry.look = look;
      this.hud.setRoster(this.lastRoster!);
    }
    for (const o of this.others) if (o.slot === slot) o.showLook(look);
    if (slot === this.slot) {
      this.view.setLocalLook(look);
      if (this.local) this.local.scale = this.sizeOf(slot);
      this.showPortrait(look);
    }
    this.view.characters.preload({ look });
  }
  /**
   * The HUD's portrait, and your profile card's, is the body you play now, not the one picked in the menu: a dealt one, or
   * the one you have while somebody else plays your pick (sim/oneOfEach.ts), which the roster alone says as you join.
   */
  private showPortrait(look: string): void {
    if (look === this.portraitLook || !this.opts.portraitOf) return;
    this.portraitLook = look;
    void this.opts.portraitOf(look).then((src) => this.portraitLook === look && this.putPortrait(src), () => undefined);
  }
  private putPortrait(src: string): void {
    this.portraitShown = src;
    this.hud.setPortrait(src);
    this.profileCard?.setPortrait(src);
  }
  /** The portrait the HUD has: for a profile card made after it came. */
  private portraitShown: string | null = null;
  /** Your profile card under the scoreboard (profileCard.ts), kept with the character you play, its name too: what draws it afresh. */
  private ownCard(card: ProfileCard, of: () => ProfileCardData): (final: boolean) => void {
    this.profileCard = card;
    if (this.portraitShown) card.setPortrait(this.portraitShown);
    return (final) => {
      const look = this.looks.get(this.slot);
      const d = of();
      card.update(look ? { ...d, character: cardLook(look).name } : d, this.spectator ? null : this.careerTally, final);
    };
  }
  /** The look the HUD portrait is (being) shown for: a late portrait for an earlier body doesn't replace a newer one. */
  private portraitLook: string | null = null;

  /** A player's body scale: their look's size (class, or its own size stat), as the match plays it (Character sizes and stats). */
  private sizeOf(slot: number): number {
    const size = matchStats(this.looks.get(slot), this.rules ?? {}).size;
    // Roulette's tiny roll: smaller still, as the match plays it.
    return this.rlTiny.has(slot) ? size * TINY_SIZE : size;
  }
  /** The newest message's players, for the display's list of what the bots are at (F3), worded only as it is written. */
  private newest: readonly PlayerSnapshot[] = [];
  /** The bot debug view (`?botdebug=1`, host or offline: botDebugView.ts), when asked for. */
  private botDebug: BotDebugView | null = null;
  private outbox: PlayerInput[] = [];
  /** The whole-map canvas (M). */
  private readonly bigMap = document.getElementById('bigmap') as HTMLCanvasElement | null;
  private showStats: boolean;
  private closed = false;
  /** Pickups currently taken (hidden until they respawn). */
  private taken = new Set<string>();
  /** Random weapon pickups holding something other than what was placed (snapshot `pw`). */
  /** What each pickup holds that isn't what the map placed there; null until the host's first word in this match. */
  private pickupItems: Map<string, string> | null = null;
  /** Weapons the fallen dropped, lying now (snapshot `dw`). */
  private drops: readonly (readonly [number, string, number, number, number, number, number?])[] = [];
  /** The weapon the player asked for, until the host has switched to it (weaponRequest.ts). */
  private readonly weaponAsk = new WeaponRequest();
  /** Ground hazards from the latest snapshot, and your own status effects. */
  private zones: ZoneSnapshot[] = [];
  /** Turrets, sentries and vehicles, and your seat in one: [mount entity index, seat, gun heat %]. */
  private mounts?: MountState;
  /** Where riders are drawn (on their seats, see riderPlacement.ts). */
  private readonly riderPlacement = new RiderPlacement();
  private covers?: CoverState;
  private ammoBoxes?: AmmoBoxState;
  /** Freeze blasts' blocks of ice (snapshot `ic`): drawn, and solid in the prediction physics. */
  private ice?: IceBlocks;
  /** Seconds of UAV sweep left for your side: enemies show on the minimap. */
  private uav = 0;
  /** H: a camera over your shoulder, to see your own character. */
  private thirdPerson = false;
  /** Its shoulder (shoulder.ts), and whether the host knows the left one (the welcome's `sh`). */
  readonly shoulder = new Shoulder(loadShoulderPrefs(), saveShoulderPrefs);
  knowsShoulder = false;
  /** What you carried when the kept first-person guns were last trimmed (View.trimViewmodels): the map and its codes. */
  private carriedInventory: unknown = null;
  private carried = '';
  /** Third person: your own gun's last turn from the view onto the crosshair point (tests: `__cs.tpAim()`). */
  private tpAim: { yaw: number; pitch: number } | null = null;
  /** Riding: the cockpit or chase camera (H switches while driving, remembered per ground / air). */
  private readonly vehicleCam = new VehicleCamera();
  /** The riding view this frame (cockpit, chase or a rider's seat), null on foot: for tests. */
  private rideView: 'cockpit' | 'chase' | 'seat' | null = null;
  /** The join code's registration while this match is hosted for friends. */
  private peerHost?: HostLink;
  /** The pause menu's Match section (bots, map, restart, end) and the match's settings while you run it. */
  private hostPanel: HostPanel;
  private hostState: HostState | null = null;
  private mapPicker: HTMLElement | null = null;
  /** The pause menu's tabs, keys and controller. */
  private readonly pauseMenu: PauseMenu;
  /** When the pause menu's scores were last drawn. */
  private pauseDrawnAt = 0;
  /** The host has a relay set up (Options → Relay), for the game browser's badge. */
  private relayOn = false;
  private tpClose = false;
  /** Your position as drawn this frame (blended between prediction ticks). */
  private drawnPos: Vec3 = { x: 0, y: 0, z: 0 };
  /** Smoothed ground speed of drawnPos (m/s). */
  private drawnSpeed = 0;
  /** Seconds your minimap stays jammed (enemy Counter-UAV), and your kill streak. */
  private jam = 0;
  /** Seconds until the respawn key works again (PrivateState `rw`: an enemy just hit you), 0: it does; the line says so once it is pressed. */
  private respawnIn = 0;
  private readonly respawnWait = new RespawnWait();
  private streak = 0;
  /** Classes: whether the match has them, every player's class (CLASS_IDS index), and your own class state (PrivateState.cl). */
  private classesOn = false;
  private classOf = new Map<number, number>();
  private myClass: readonly number[] | null = null;
  /** Disc Arena: your power disc and throws left (PrivateState.dp). */
  private myDisc: readonly number[] | null = null;
  /** Team pings on screen: where, who (an enemy when `target` is set), until when. */
  private readonly pings = new PingBoard();
  private seat: [number, number, number] | [number, number, number, number] | null = null;
  private localStatus = 0;
  /** Harpoon lines drawn now (the `reel` event), by the one reeled in: each takes its rope away. */
  private readonly reels = new Map<number, () => void>();
  /** Your worn shield's health left (whole percent, your snapshot's `sw`; undefined: whole or none): the bar and its wear. */
  private localShieldLeft: number | undefined;
  private lastWeapon = 0;

  /**
   * Quick melee pressed: a melee weapon in hand swings (its kick and sound
   * here; the server lands it); otherwise a punch, or a kick moving forward or
   * straight after a punch (the server's rule, sim UNARMED), shown at once.
   */
  private localStrike(def: WeaponDefinition | undefined, forward: number, now: number): void {
    if (def?.kind === 'melee') {
      this.view.kick(def);
      this.sfx.localShot(def);
      return;
    }
    // Disc Arena has no fists (nobody takes damage there).
    if (now < this.meleeReadyAt || def?.projectile?.disc) return;
    const kind = unarmedStrike(forward, ((now - this.punchedAt) / 1000) * TICK_RATE);
    this.meleeReadyAt = now + (UNARMED[kind].cooldownTicks / TICK_RATE) * 1000;
    this.punchedAt = kind === 'punch' ? now : -1e9;
    this.view.localStrike(kind, this.jabNext);
    if (kind === 'punch') this.jabNext = !this.jabNext;
    this.sfx.localStrike();
  }

  /** The weapons you carry (the shield arm: shared sim/offhand.ts), kept while your inventory is the same. */
  private carriedDefsOf?: { inv: unknown; defs: WeaponDefinition[] };
  private carriedDefs(inv: ReadonlyMap<number, unknown>): WeaponDefinition[] {
    if (this.carriedDefsOf?.inv !== inv) {
      this.carriedDefsOf = { inv, defs: [...inv.keys()].map((c) => weaponByCode(c)).filter((d): d is WeaponDefinition => !!d) };
      // A shield that plants: its planted model loaded ahead, so it stands drawn the moment it goes down.
      for (const d of this.carriedDefsOf.defs) {
        if (d.deploy) this.covers?.warm(d.deploy.model);
        if (d.projectile?.cover) this.covers?.warmFoam();
      }
    }
    return this.carriedDefsOf.defs;
  }

  /** A remote player's next punch: jab and cross in turn. */
  private nextPunch(slot: number): 'jab' | 'melee' {
    const jab = this.punches.get(slot) ?? true;
    this.punches.set(slot, !jab);
    return jab ? 'jab' : 'melee';
  }
  /** Your own swings drawn on your body as you made them, until the match's word on each. */
  private readonly ownSwings = new OwnSwings();
  /** The motion of a swing, punch, kick, throw or shield plant on the body of the one who did it (eventClip.ts). */
  private actOut(ev: ActedEvent): void {
    const clip = eventClip(ev, this.slot, this.ownSwings, performance.now(), (slot) => this.nextPunch(slot));
    if (clip) this.view.avatarAction(ev.s, clip);
  }
  /** Quick melee, as you see it: the key held last input, when the next strike is ready, the last punch (ms), and jab or cross next. */
  private meleeHeld = false;
  private meleeReadyAt = 0;
  private punchedAt = -1e9;
  private jabNext = true;
  /** Remote players' next punch: jab or cross, alternating. */
  private readonly punches = new Map<number, boolean>();
  /** Capture the Flag, King of the Hill, Elimination: flags, hill, status line, markers, announcer. */
  private modeHud: ModeHud | null = null;
  /** The end-of-match awards and the revenge and nemesis callouts (awardsHud.ts), every mode. */
  private awardsHud: AwardsHud | null = null;
  /** The post-match screen (progressScreen.ts): after the scoreboard, your XP and level; never during play. */
  private progressScreen: ProgressScreen | null = null;
  /** This match's progress, and when (performance.now ms) the screen may take over from the scoreboard. */
  private progress: { p: MatchProgress; result: MatchSummary['result']; turn: CardTurn } | null = null;
  /**
   * The post-match card's choice is awaited (P5; offline, this browser's own match): the intermission is held and the
   * rotation's own move-on waits, until Play again, Next map, Edit a copy or Menu.
   */
  private cardHold = false;
  /** The rotation's next match is loaded and its time came while the post-match card held: it goes when the card does. */
  private travelWaiting = false;
  /** The post-match card put away (Ready, or Vote: the vote's cards instead), until the next match. */
  private cardAway = false;
  /** The card's choices are on screen (the mouse is free to pick one; Esc asks for the pause menu, as over the vote). */
  private cardUp = false;
  /** The map's prize bubbles you haven't found (net/unlocks.ts; map v58): where, and the unlock each holds. */
  private prizes: { at: [number, number, number]; key: string }[] = [];
  /** Prize bubbles found this match (unlock keys): the post-match screen's Unlocked row shows what they gave. */
  private matchFinds: string[] = [];
  /** A wave mode's last [wave, left, seconds to the next, best] (Zombies, Horde): for the waves survived. */
  private lastWaves: [number, number, number, number] | null = null;
  /** Between matches: the vote on the next map (mapVoteHud.ts), and whether Esc asked for the pause menu over it. */
  private voteHud: MapVoteHud | null = null;
  private votePause = false;
  private voteTravelling = false;
  /** Kills in this life by slot (the kill-streak burst at 3, 5, 10...: content/vfx.json map.gameplay streak). */
  private readonly lifeKills = new Map<number, number>();

  /** A kill: the killer's streak this life, and its burst over them at 3, 5, 7, 10, 15, 20... */
  private streakMoment(ev: Extract<GameEvent, { e: 'kill' }>, poses: () => ReturnType<Interpolator['sample']>): void {
    this.lifeKills.delete(ev.victim);
    if (ev.killer === null || ev.killer === undefined || ev.killer === ev.victim) return;
    // A team kill ends the killer's streak (no burst, no "in a row").
    if (ev.tk) return void this.lifeKills.delete(ev.killer);
    const n = (this.lifeKills.get(ev.killer) ?? 0) + 1;
    this.lifeKills.set(ev.killer, n);
    if (!(n === 3 || n === 5 || n === 7 || (n >= 10 && n % 5 === 0)) || document.hidden) return;
    // Over them for everyone else; yours shows on the HUD (the burst would be round your own head).
    if (ev.killer === this.slot && !this.thirdPerson) return void this.hud.showMessage(`${n} kills in a row!`, 1.5);
    const p = ev.killer === this.slot && this.local ? this.local.state.pos : poses().find((x) => x.slot === ev.killer);
    if (p) {
      const at = this.view.towardCamera({ x: p.x, y: p.y + 2.1, z: p.z }, 0.3);
      this.view.playGameplayFx('streak', at, { calmable: true, size: this.view.farSize(at) });
    }
  }

  /** Elimination and Bomb: the round now (its `elim` start event). */
  private elimRound = 0;
  /** The leader's score at the last snapshot (the winner's, at the end), for a comeback's line. */
  private leadScore = 0;

  /**
   * The announcer's snapshot lines (docs/AUDIO_MUSIC_ANNOUNCER_PLAN.md): the clock's last minute, the leader 10 from
   * the score limit (kill modes), you or your team taking the lead, and being the last one standing on your team in
   * Elimination and Bomb.
   */
  private announceSnapshot(timeLeft: number, players: readonly { s: number; alive: 0 | 1 }[], md?: ModeSnapshot): void {
    const a = this.sfx.announcer;
    const now = performance.now() / 1000;
    const mode = this.rules?.mode;
    // Waves, overtime, and the round that decides it (every side a round short).
    const short = (this.rules?.scoreLimit ?? 0) - 1;
    const rounds = mode === 'core.elim' || mode === 'core.bomb' || mode === 'core.hostage';
    a.mode({ overtime: !!md?.ft, wave: md?.zb ? md.zb[2] <= 0 : null, deciding: rounds && short > 0 && !!md && md.ts.length > 1 && md.ts.every((n) => n === short) }, now);
    if (!mode || this.allied) return;
    a.clock(timeLeft, now);
    // (Rounds win it: the most kills are no lead.)
    if (mode === 'core.lastman') return;
    const totals = this.hud.teamTotals(this.scores);
    const team = this.hud.team(this.slot)?.id;
    let leader: number;
    let iLead: boolean;
    let own: number;
    if (totals.size && team) {
      const mine = totals.get(team) ?? 0;
      const rivals = [...totals].filter(([id]) => id !== team).map(([, n]) => n);
      leader = Math.max(mine, ...rivals);
      iLead = rivals.every((n) => mine > n);
      own = mine;
    } else {
      const mine = this.scores.find((x) => x.s === this.slot)?.k ?? 0;
      const others = this.scores.filter((x) => x.s !== this.slot).map((x) => x.k);
      leader = Math.max(mine, ...others);
      iLead = others.every((n) => mine > n);
      own = mine;
    }
    const killScored = mode === 'core.deathmatch' || mode === 'core.tdm' || mode === 'core.roulette';
    a.scores(leader, killScored ? (this.rules?.scoreLimit ?? 0) : 0, iLead, now, own);
    this.leadScore = leader;
    if ((mode === 'core.elim' || mode === 'core.bomb') && team) {
      const mates = players.filter((p) => this.hud.team(p.s)?.id === team);
      const meAlive = mates.some((p) => p.s === this.slot && p.alive === 1);
      const others = mates.filter((p) => p.s !== this.slot);
      const enemiesUp = players.some((p) => p.alive === 1 && this.hud.team(p.s)?.id !== team);
      if (meAlive && others.length > 0 && others.every((p) => p.alive !== 1) && enemiesUp) a.lastAlive(this.elimRound, now);
    }
  }

  /** A hit worth showing (the `hurt` event): armour breaking, a heavy hit (and, if it was you, the screen's edge). */
  private hurtMoment(ev: Extract<GameEvent, { e: 'hurt' }>): void {
    const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
    const me = ev.s === this.slot;
    if (me && ev.a === 'big') this.hud.heavyHit(ev.n ?? 50);
    // Not on yourself in first person (it would be round the camera).
    if (me && !this.thirdPerson) return;
    // On the body's near side, toward the camera: from its middle the burst would be hidden inside the body.
    const near = this.view.towardCamera(at, 0.5);
    this.view.playGameplayFx(ev.a === 'armor' ? 'armor.break' : 'hit.big', near, { calmable: true, size: this.view.farSize(near) });
  }

  /** Spawn protection on you: a line under the crosshair until it drops (firing ends it). */
  private shieldNote(on: boolean): void {
    if (on) this.tips?.trigger('shield', performance.now() / 1000);
    let el = document.getElementById('shield-note');
    if (!on) {
      if (el) el.hidden = true;
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'shield-note';
      el.textContent = 'Spawn protection: firing ends it';
      (document.getElementById('hud') ?? document.body).append(el);
    }
    el.hidden = false;
  }

  /** Roulette (rouletteHud.ts): the spawn card, the death screen's pick and reroll, the storm, the awards. */
  private rouletteHud: RouletteHud | null = null;
  /** Roulette: players on a tiny roll this life (drawn and predicted smaller), on a jackpot (a gold glow); the cards coming up (preloaded). */
  private rlTiny = new Set<number>();
  private rlJackpot = new Set<number>();
  private readonly rlUpcoming = new Set<string>();
  /** Roulette: cards further ahead, loaded once the match has started (the loading gate waits only for the next ones). */
  private rlLater: string[] | null = [];
  private readonly rlLoaded = new Set<string>();
  /** Fort Wars: pieces, the build-phase barrier, the Builder's ghost and panel. */
  private forts: FortsClient | null = null;

  // Frame timing / instrumentation.
  private acc = 0;
  private last = performance.now();
  private frames = 0;
  private fps = 0;
  private fpsAt = performance.now();
  private frameMs = 0;
  /** The worn-down tab's toll each frame (fix 3d): two clock reads a frame. */
  readonly toll = new TabToll();
  /** The performance overlay's measurements (on while it shows). */
  private readonly perf = new PerfOverlay();
  /** The match recording while "Record performance" is on (perfRecorder.ts). */
  private recorder: PerfRecorder | null = null;
  /** What a recording (and a trace's header) needs to know about the moment. */
  private recorderContext(): RecorderContext {
    const cam = this.view.cameraPosition();
    return {
      map: this.map?.metadata.name ?? '?',
      mode: this.rules?.mode ?? '?',
      players: this.view.avatarCount + 1,
      match: this.opts.transport.label,
      renderer: this.opts.rendererKind,
      pos: this.local ? [this.local.state.pos.x, this.local.state.pos.y, this.local.state.pos.z] : [cam.x, cam.y, cam.z],
      server: this.serverStats,
      shaders: this.view.shaderCount(),
      outsideMs: this.toll.lastSecondMs,
      seats: 1 + this.others.length,
      renderSize: [this.opts.engine.getRenderWidth(), this.opts.engine.getRenderHeight()],
      scaling: Math.round(this.opts.engine.getHardwareScalingLevel() * 1000) / 1000,
      weaponSet: this.rules && this.map ? (weaponSetInPlay(this.rules, this.map)?.id ?? null) : null,
      inverters: this.view.invertersLying(),
      gpuTimer: !!this.opts.engine.getCaps().timerQuery,
      ubo: this.opts.engine.supportsUniformBuffers,
      sound: this.opts.audio.delay(),
      overlay: this.showStats,
      pending: [this.local?.pendingCount ?? 0, ...this.others.map((o) => o.seat.local?.pendingCount ?? 0)],
      roster: this.serverStats ? { humans: this.serverStats.humans, bots: this.serverStats.bots } : null,
      teamSizes: this.rules?.teamSizes ? [...this.rules.teamSizes] : null,
      // (High's pipeline is the atmosphere's own; read here for the recording only.)
      samples: ((a) => (a.pipeline ? { chosen: a.highEffects?.samples ?? a.pipeline.samples, pipeline: a.pipeline.samples } : null))(this.view.atmosphere as unknown as { pipeline: { samples: number } | null; highEffects: { samples: number } | null }),
      // Body readiness (bodyReadiness.ts): read here, for the recording only, once a second while it runs.
      bodies: this.view.bodyReadiness(),
      // The shader programs built since the last read, named (shaderNames.ts), for the recording only.
      newShaders: (seen: Set<string>, t: number) => this.view.newShaders(seen, t),
      warmUp: ((w) => ({
        ms: this.view.prewarmed?.ms ?? null,
        beforePlay: w.doneAt === null ? (w.playAt === null ? null : false) : w.playAt === null || w.doneAt <= w.playAt,
        afterPlayMs: w.doneAt === null || w.playAt === null ? null : Math.max(0, Math.round(w.doneAt - w.playAt)),
      }))(this.warmTimes),
    };
  }
  /** The comparison of High's passes while it runs (compareRun.ts). */
  private comparing: CompareRun | null = null;
  /** Start it (standing still, once the menu is closed), or say why it can't. */
  private startComparing(): string {
    if (this.recorder) return 'Stop the recording first: both time the graphics chip.';
    if (this.view.seatCount > 1) return 'One player only: the comparison looks at one view.';
    if (loadGraphicsQuality() !== 'high') return 'This compares the passes of High: set Graphics to High first.';
    const effects = (this.view as unknown as { vfx: Pick<GodotVfx, 'drawnWith'> }).vfx;
    const run = new CompareRun(this.view.scene, () => effects.drawnWith(), () => this.recorderContext(), reduceFlashing(), (file, whole) => {
      this.comparing = null;
      if (file) downloadJson(`tiletrigger-passes-${fileStamp(this.map?.metadata.name ?? 'match')}.json`, file);
      const said = file ? `${whole ? 'Comparison done' : 'Comparison stopped early'}: saved to your downloads.` : 'Comparison stopped.';
      $('perf-record-note').textContent = said;
      if (!this.closed) this.hud.showMessage(said, 5);
    });
    this.comparing = run;
    return `Close this menu and stand still for ${run.seconds} seconds: parts of the picture go off and on in turns, then a file is saved. Opening the menu stops it.`;
  }
  /** Stop the recording and download it. */
  private stopRecording(): void {
    const r = this.recorder;
    if (!r) return;
    this.recorder = null;
    downloadJson(`tiletrigger-perf-${fileStamp(this.map?.metadata.name ?? 'match')}.json`, r.finish());
  }
  private lastCorrections = 0;
  private correctionsPerSec = 0;
  private bytesInAt = 0;
  /** Your scope: its sway, your breath and its shadow (each other player here has their own: seatPlayer.ts). */
  private readonly scopeHold = new ScopeHold();
  /** Smoothed eye height above the feet (crouching and prone lower it). */
  private eyeOffset: number | null = null;
  /** First-person roll riding a zipline (eased in and out). */
  private zipRoll = 0;
  /** The lean (peek), eased between ticks: how far the eye is out to the side (m, + right), and the view's roll. */
  private leanSide = 0;
  private leanRoll = 0;

  /**
   * The lean's sideways eye offset (eased; the eye's drop is in eyeOffset) and a gentle roll of the view with it. The
   * roll is comfort, not aim: at most LEAN_VIEW_ROLL, eased in, scaled by Camera shake (Off: none) and none with the
   * system's reduce-motion setting; the eye's move out to the side is the lean itself and always happens.
   */
  private leanView(local: LocalPlayer, dt: number): { side: number; roll: number } {
    const lean = local.alive && !this.seat ? (local.state.lean ?? 0) : 0;
    const stance = (local.state.stance ?? 0) as 0 | 1 | 2;
    const side = leanShift(lean, stance, STANCES[stance].eye, local.scale).side;
    const calm = rollScale();
    let roll = -(lean / LEAN.steps) * LEAN_VIEW_ROLL * calm;
    // A dodge banks the view a little toward a sideways move (its push, across the view's right), most at its middle.
    const d = local.alive && !this.seat ? local.state : null;
    if (d?.dodge) {
      const kind = d.roll ? 2 : 1;
      const across = Math.max(-1, Math.min(1, ((d.vx ?? 0) * Math.cos(this.input.yaw) - (d.vz ?? 0) * Math.sin(this.input.yaw)) / Math.max(1, Math.hypot(d.vx ?? 0, d.vz ?? 0))));
      roll -= across * Math.sin(Math.PI * Math.min(1, d.dodge / dodgeTicks(kind, TICK_DT))) * (kind === 2 ? ROLL_VIEW_ROLL : DODGE_VIEW_ROLL) * calm;
    }
    const k = Math.min(1, dt * 18);
    this.leanSide += (side - this.leanSide) * k;
    this.leanRoll += (roll - this.leanRoll) * Math.min(1, dt * 10);
    if (Math.abs(this.leanSide) < 1e-4) this.leanSide = 0;
    if (Math.abs(this.leanRoll) < 1e-4) this.leanRoll = 0;
    return { side: this.leanSide, roll: this.leanRoll };
  }

  /**
   * Riding a zipline the view banks with the ride: leaning into the line's
   * sideways run across your view, and swaying a little on the cable, more
   * the faster you go. Level again once you let go.
   */
  private zipLean(local: LocalPlayer, dt: number, now: number): number {
    const line = local.alive && local.state.zip !== undefined ? local.ziplines[local.state.zip] : undefined;
    let target = 0;
    if (line) {
      const v = local.state.zv ?? 0;
      const k = Math.min(1, Math.abs(v) / 15);
      // Sideways component of the motion across your view (right positive).
      const across = (Math.cos(this.input.yaw) * line.dir.x - Math.sin(this.input.yaw) * line.dir.z) * Math.sign(v || 1);
      target = -across * 0.12 * k + Math.sin(now / 1000 * 1.9) * 0.025 * k;
    }
    // Comfort, not aim: Camera shake scales the roll and its sway on the cable (cameraShake.ts; Off: none).
    target *= rollScale();
    this.zipRoll += (target - this.zipRoll) * Math.min(1, dt * 4);
    return Math.abs(this.zipRoll) < 1e-4 ? 0 : this.zipRoll;
  }
  /** Camera field of view now (eases for aiming down the sights), the scope's zoom level, and how far the gun is up to the eye. */
  private fov = DEFAULT_FOV;
  private zoomLevel = 0;
  private scopedNow = false;
  /** Your eye on a real optic (opticEye.ts). */
  private readonly opticEye = new OpticEye();
  private adsAmount = 0;
  private readonly markers = markerSetting();
  /** Health and armour last frame, and where the latest shot at you (or blast) came from, for the damage flash. */
  private lastHealth = 100;
  /** The hold to use in progress, as the last snapshot gave it (PrivateState `hu`), and when it came. */
  private holdUse: { kind: HoldKind; done: number; total: number; at: number } | null = null;
  /** The low-health warning (lowHealth.ts). */
  private readonly lowHealth = new LowHealthWarning();
  /** Your head under water: the air, the muffled ears, the breaths (dive.ts). */
  private readonly dive = new Dive();
  private lastArmor = 0;
  private hurtFrom: { x: number; z: number; at: number } | null = null;
  /** Small splashes drawn per shooter, a stream's merged (splashMerge.ts). */
  private readonly splashMerge = new SplashMerge();
  private kibPerSec = 0;

  constructor(private readonly opts: SessionOptions) {
    this.view = new GameView(opts.engine);
    // Each prop model the match's renderer loads goes to bullets' shot shapes (game/propShotModels.ts), never the menu's.
    tapPropModels(this.view.models);
    // Show hitboxes (dev and test setting): every body's hit shapes drawn over it.
    this.view.showHitboxes = loadHitboxOverlay();
    // A soldier's marker is their rank badge (insignia.ts), players only (the roster has their look and name).
    // With Ranks & badges on, a player's marker is their rank badge (hud.rank; the roster has their look and name).
    this.view.insigniaOf = (slot) => (slot < NPC_ID_BASE ? this.hud.insignia(slot) : null);
    this.view.sideColorOf = (slot) => this.hud.team(slot)?.plate;
    this.hud.onRankUp = (slot) => this.view.rankUp(slot);
    this.hud.rankPoints = () => opts.career?.points?.() ?? 0;
    // The bot debug view (`?botdebug=1`): only where the match runs in this browser (offline, MapMaker TEST, Host game).
    if (botDebugWanted() && opts.transport instanceof LocalTransport) {
      const v = (this.botDebug = new BotDebugView(this.view.scene, () => this.view.scene.activeCamera, (slot) => this.hud.name(slot)));
      opts.transport.botDebug((f) => v.update(f));
    }
    this.playerSeat.input = new InputState(opts.canvas);
    this.held = new HeldPicture(opts.canvas, $('pause'), () => (this.view.scene.getEngine() as unknown as { _compiledEffects?: ReturnType<Programs> })._compiledEffects, () => this.viewsReady());
    if (opts.onFoot) {
      this.thirdPerson = opts.onFoot.thirdPerson;
      this.shoulder.left = opts.onFoot.left;
    }
    if (opts.startLook) {
      this.input.yaw = opts.startLook.yaw;
      this.input.pitch = opts.startLook.pitch;
    }
    this.input.onNotice = (text) => this.hud.showMessage(text, 6);
    this.hud.categoryKeys = CATEGORY_ACTIONS.map((a) => hintKey(a));
    this.sfx = new SessionAudio(opts.audio, () => this.slot);
    this.view.onRewindTick = (at, first) => this.sfx.rewindTick(at, first);
    this.sfx.shielded = (slot) => (slot === this.slot ? (this.localStatus & FX_PROTECTED) !== 0 : this.guarded(slot));
    // A teammate's sounds caption as friendly (co-op: every player); free-for-all and NPCs are anyone else's.
    this.captions = new SoundCaptions(opts.audio, this.relationOf(() => this.slot), undefined, undefined, { self: () => this.slot });
    if (testMode()) this.captions.log = [];
    // Signed in: this browser's Sound captions in step with the account's before the match (prefSync.ts).
    syncPrefs();
    this.weatherSound = new WeatherAudio(opts.audio);
    this.activeSound = new ActiveSounds(opts.audio);
    this.engineSound = new EngineSounds(opts.audio);
    // The performance overlay: ?stats, F3 or Options; remembered.
    this.showStats = opts.showStats || loadPerfOverlay();
    this.input.onToggle.set('F3', () => this.setShowStats(!this.showStats));
    // The big map (M): the whole map, larger, in the middle of the screen (again to put it away).
    // With more than one player on this screen M steps through minimap, big map, nothing (three and four start with
    // nothing: mapToggle.ts).
    this.input.onAction.set('bigMap', () => {
      if (!this.bigMap) return;
      const next = nextMaps({ mini: this.hud.minimap.shown, big: !this.bigMap.hidden }, this.others.length > 0);
      this.hud.minimap.show(next.mini);
      this.bigMap.hidden = !next.big;
      const hint = mapsHint(next, this.others.length > 0, hintKey('bigMap'));
      if (hint) this.hud.pickup(hint);
    });
    if (opts.exitOnF5) this.input.onToggle.set('F5', () => this.exit());
    // Watching: the camera key (Space) switches between following someone and the free camera (or skips the kill cam).
    this.input.onAction.set('specCamera', () => {
      if (this.outOfPlay || this.spectator || (this.local && !this.local.alive && this.phase === 'playing')) this.input.toggleSpectateCamera();
    });
    // Spectating by choice: the join key (J) joins the game again.
    this.input.onAction.set('joinGame', () => {
      if (this.spectator) this.setSpectating(false);
    });
    // Switch team (O) at your next respawn (again: stay).
    this.input.onAction.set('switchTeam', () => this.switchTeam());
    // In a vehicle the camera key (H) switches the driver between the cockpit and the chase camera; on foot (and in a
    // plane) the third-person key (H) switches first and third person.
    const ride = () => {
      const r = this.seat && this.local?.alive ? this.mounts?.mounts.get(this.seat[0]) : undefined;
      return r && r.def.kind === 'vehicle' && !r.def.airplane ? r : undefined;
    };
    this.input.onAction.set('vehicleCamera', () => {
      const r = ride();
      if (!r) return;
      const k = hintKey('vehicleCamera');
      if (VehicleCamera.drives(r.def, this.seat![1])) {
        const view = this.vehicleCam.toggle(r.def);
        this.hud.pickup(view === 'chase' ? `Chase camera (${k} for the cockpit)` : `Cockpit view (${k} for the chase camera)`);
      } else this.hud.pickup('Riders look out from their seat (the driver can use the chase camera)');
    });
    this.input.onAction.set('thirdPerson', () => {
      if (ride()) return;
      this.thirdPerson = !this.thirdPerson;
      this.hud.pickup(this.thirdPerson ? `Third-person view (${hintKey('thirdPerson')} to go back)` : 'First-person view');
    });
    // Swap its shoulder (J; LT + L3 on a controller).
    this.input.onAction.set('shoulder', () => {
      if (ride()) return;
      this.hud.pickup(this.shoulder.press(this.thirdPerson, this.knowsShoulder, { swap: hintKey('shoulder'), view: hintKey('thirdPerson') }));
    });
    this.input.onAction.set('lastWeapon', () => {
      if (this.lastWeapon && this.local?.inventory.has(this.lastWeapon)) this.requestWeapon(this.lastWeapon);
    });
    // The wheel pointed or picked by a finger (it's drawn on top of everything else in play).
    this.wheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.wheel.onTouchPick = () => this.input.closeWheel(true);
    this.wheel.onTouchCancel = () => this.input.closeWheel(false);
    this.orderWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.orderWheel.onTouchPick = () => this.input.closeWheel(true);
    this.orderWheel.onTouchCancel = () => this.input.closeWheel(false);
    this.pingWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.pingWheel.onTouchPick = () => this.input.closeWheel(true);
    this.pingWheel.onTouchCancel = () => this.input.closeWheel(false);
    this.chatWheel.onPoint = (x, y) => this.input.aimWheel(x, y);
    this.chatWheel.onTouchPick = () => this.input.closeWheel(true);
    this.chatWheel.onTouchCancel = () => this.input.closeWheel(false);
    // Text chat: Enter (the last channel) or the team chat key (I); the box has the keyboard while it's open.
    this.input.onAction.set('chat', () => this.openChat());
    this.input.onAction.set('teamChat', () => this.openChat(true));
    // (Whoever writes is there: the idle rule hears of it with the next input, and an away player is back.)
    this.chatBox.onSend = (text, team) => {
      this.input.noteHand();
      this.opts.transport.sendChat?.(text, team);
    };
    this.chatBox.onOpen = (on) => {
      this.input.noteHand();
      this.input.setTyping(on);
      this.chatLocked = on && this.input.locked;
    };
    // Phones and tablets: on-screen controls instead of pointer lock (touchControls.ts).
    if (isTouchDevice()) {
      this.touch = new TouchControls(this.input, $('hud'), { pause: () => this.input.setTouchEngaged(false), tips: this.opts.tips !== false });
      this.input.onEngage = () => {
        this.touch?.setActive(this.input.touchEngaged);
        this.updatePause();
      };
    }
    this.hud.reset();
    // The loading screen from the start: nothing is drawn until the map is in (drawFrame). Start match showed the map's
    // card from its click (main.ts); otherwise it says Loading until the welcome names the map.
    const fresh = $('loading-screen').hidden;
    this.hud.showLoading(fresh ? { name: 'Loading', mode: '', picture: null } : null, 0.1);
    this.hud.setLoadingCard({ goal: '' });
    this.setUpCoach();

    const signal = this.abort.signal;
    // Your optic choices changed (Profile, or the pause menu's Settings → Optic): drawn at once, and the host told.
    const offOptics = onOpticsChange((op) => {
      ownOpticsChanged();
      this.opts.transport.sendOptics?.({ ...op });
    });
    signal.addEventListener('abort', offOptics);
    // (The weapon table is in now: the gun items earned with a class of guns count from here.)
    picksRuleChanged();
    const lock = () => {
      opts.audio.unlock();
      // (Whoever asks for play is there: the idle rule hears of it with the next input.)
      this.input.noteHand();
      // Under a held picture the menu stays up until the views are there: nobody plays blind (viewsReady). The mouse is
      // taken all the same, while the browser gives it for this press.
      if (this.held.busy && !this.playAsked) {
        this.playAsked = true;
        this.drawPause(true);
      }
      if (this.touch) {
        // A phone plays fullscreen (no browser bars over the controls) where it can, turned sideways.
        if (!this.input.touchEngaged && !isFullscreen() && !testMode()) void toggleFullscreen().then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => undefined);
        this.input.setTouchEngaged(true);
        return;
      }
      // Raw mouse movement where the browser has it, else plainly; a refusal is never an unhandled rejection (requestMouse).
      requestMouse(opts.canvas);
    };
    this.takeMouse = lock;
    if (opts.range && opts.transport instanceof LocalTransport) this.wireRangePicker(opts.transport, lock, signal);
    opts.canvas.addEventListener('click', lock, { signal });
    $('resume').addEventListener('click', lock, { signal });
    $('exitmatch').addEventListener('click', () => this.confirmLeave(), { signal });
    $('respawn-now').addEventListener(
      'click',
      () => {
        // Split screen: the player who paused.
        (this.pauser()?.seat.input ?? this.input).respawnQueued = true;
        lock();
      },
      { signal },
    );
    // Spectate by choice (a bot plays in your place), or join the game again.
    $('pause-spectate').addEventListener(
      'click',
      () => {
        const by = this.pauser();
        if (by) this.opts.transport.sendSpectate?.(!by.spectator, by.index);
        else this.setSpectating(!this.spectator);
        lock();
      },
      { signal },
    );
    $('pause-team').addEventListener(
      'click',
      () => {
        const by = this.pauser();
        if (!by) return this.switchTeam();
        // Split screen, the player who paused: to the next team, or (a switch waiting) stay.
        if (this.teamSwitchOpen(by)) this.opts.transport.sendTeam!(by.teamPending >= 0 ? -1 : undefined, by.index);
      },
      { signal },
    );
    // Settings → Loadout…: the Gunsmith for the gun in your hands (drawLoadoutLink). Wired once, with the signal: a
    // handler set on the page's button each redraw outlived the match and kept its scene in memory.
    $('pause-loadout').addEventListener(
      'click',
      () => {
        const def = this.pauserWeapon();
        if (def) void this.openLoadout(def.id);
      },
      { signal },
    );
    this.hud.onJoinTeam = (team) => this.switchTeam(team);
    $('exitmatch').textContent = opts.exitLabel;
    this.pauseMenu = new PauseMenu(
      {
        resume: () => {
          lock();
          // The browser may refuse the mouse right after Esc: Resume (click) always works (the Host tab has its own, in its foot).
          ((this.pauseMenu.tab === 'host' ? document.getElementById('hc-resume') : null) ?? $('resume')).focus();
        },
        overlay: () => document.getElementById('bm-pick-wrap') ?? document.getElementById('bot-manager') ?? document.getElementById('leave-confirm') ?? document.getElementById('online-confirm') ?? this.mapPicker,
        opened: () => this.drawPause(true),
        // Split screen: every seated player's controller drives the menu; the one who paused, or the first, resumes
        // with Menu; only the first turns Reduce flashing off (docs/SPLIT_SCREEN.md, "Reduce flashing").
        pads: () => {
          const out: { seat: number; pad: Gamepad }[] = [];
          // (Player 1 on the keyboard asked for a player: the controllers are free, their A sits somebody down.)
          if (this.couchAsked) return out;
          const first = seatPad(this.input.padChoice);
          if (first) out.push({ seat: 0, pad: first });
          for (const o of this.others) {
            const pad = seatPad(o.seat.input?.padChoice ?? 'none');
            if (pad) out.push({ seat: o.index, pad });
          }
          return out;
        },
        pausedBy: () => this.pausedBy,
        guarded: (seat, el) => (seat > 0 && el?.id === 'reduce-flashing' && (el as HTMLInputElement).checked ? `Only ${seatName(0)} can turn this off` : null),
        // MapMaker TEST: back from the top goes back to MapMaker.
        ...(opts.exitOnF5 ? { top: { label: 'MapMaker', act: () => this.exit() } } : opts.range ? { top: { label: opts.rangeBack ?? 'Armory', act: () => this.exit() } } : {}),
      },
      signal,
    );
    // Split screen in the match: a second player sits down, or leaves (couchJoin.ts).
    $('pause-couch-act').addEventListener('click', () => this.couchPressed(), { signal });
    // Classes: pick your next class from the menu too.
    $('pause-class').addEventListener(
      'click',
      () => {
        // Split screen: the class screen of the player who paused.
        (this.pauser()?.seat.input ?? this.input).classMenu = true;
        lock();
      },
      { signal },
    );
    // Host game: open a join code so friends' browsers can connect to this match.
    const hostBtn = $('host-game') as HTMLButtonElement;
    const hostInfo = $('host-info');
    hostBtn.hidden = !opts.hostable || !(opts.transport instanceof LocalTransport) || this.offlineOnly || this.manyHere;
    hostInfo.hidden = true;
    hostBtn.textContent = 'Host with code only (not listed)';
    hostBtn.disabled = false;
    hostBtn.addEventListener('click', () => void this.startHosting(hostBtn, hostInfo), { signal });
    // Host game across a map change: the same code, friends come back to it.
    if (opts.hosting && opts.transport instanceof LocalTransport) {
      const local = opts.transport;
      this.peerHost = opts.hosting.peer;
      this.peerHost.admit = (link) => local.accept(link);
      local.joinCode = this.peerHost.code;
      if (opts.hosting.listing !== undefined) {
        ($('host-list') as HTMLInputElement).checked = true;
        ($('host-name') as HTMLInputElement).value = opts.hosting.listing;
      }
      void this.showHostInfo(hostBtn, hostInfo, this.peerHost.code);
    }
    this.hostPanel = this.makeHostPanel();
    // Offline by default: nothing listens until the player goes online (or hosts with a code). The Host tab's foot
    // switches between the two: Host online (goOnline, the same as Match setup's) lists the match when there's a hub to
    // list it on (after a confirm: it restarts), else opens a join code; Offline disconnects friends and takes the
    // listing down.
    $('go-online').addEventListener('click', () => (this.peerHost ? undefined : hubSetting() ? this.confirmGoOnline() : void this.goOnline(false)), { signal });
    $('go-offline').addEventListener('click', () => this.peerHost && this.goOffline(), { signal });
    // Public: the hosted match shows up in everyone's game browser (needs a community hub).
    const pub = $('host-public');
    const listBox = $('host-list') as HTMLInputElement;
    const listName = $('host-name') as HTMLInputElement;
    pub.hidden = hostBtn.hidden || !hubSetting();
    // Listed already (a map change carried the listing).
    listBox.checked = !!opts.hosting && opts.hosting.listing !== undefined;
    listName.value = opts.hosting?.listing ?? '';
    // The server name only matters when the match is listed.
    const showName = () => (listName.hidden = !listBox.checked);
    showName();
    listBox.addEventListener('change', () => (showName(), this.updateListing()), { signal });
    listName.addEventListener('change', () => this.updateListing(), { signal });
    // Online from the start (Match setup's Host online, Host this map): the Host tab's Host online, the match being new.
    if (!opts.hosting && opts.autoHost) void this.goOnline(false);
    // Mouse sensitivity and invert, saved for next time.
    const sens = $('mouse-sens') as HTMLInputElement;
    const sensVal = $('mouse-sens-val');
    const zoomSens = $('zoom-sens') as HTMLInputElement;
    const zoomSensVal = $('zoom-sens-val');
    const padLook = $('pad-look') as HTMLInputElement;
    const padLookVal = $('pad-look-val');
    const padZoom = $('pad-zoom') as HTMLInputElement;
    const padZoomVal = $('pad-zoom-val');
    const padDead = $('pad-dead') as HTMLInputElement;
    const padDeadVal = $('pad-dead-val');
    const padFeel = $('pad-feel') as HTMLSelectElement;
    const invert = $('mouse-invert') as HTMLInputElement;
    const assist = $('aim-assist') as HTMLSelectElement;
    const assistLabel = $('aim-assist-label');
    // The stick rows are each player's own (split screen: the menu shows and changes the one who paused it, and a line
    // over them says whose); the mouse rows are the first player's, whose the mouse is.
    const stickOwner = $('stick-owner');
    const showMouse = () => {
      const by = this.pauser();
      const stick = (by?.seat.input ?? this.input).mouse;
      stickOwner.hidden = !this.others.length;
      stickOwner.textContent = `Stick settings below are ${seatName(this.pausedBy)}'s own`;
      sens.value = String(this.input.mouse.sensitivity);
      sensVal.textContent = `${this.input.mouse.sensitivity.toFixed(1)}×`;
      zoomSens.value = String(this.input.mouse.zoomSensitivity);
      zoomSensVal.textContent = `${this.input.mouse.zoomSensitivity.toFixed(2)}×`;
      padLook.value = String(stick.padLook);
      padLookVal.textContent = `${stick.padLook.toFixed(2)}×`;
      padZoom.value = String(stick.padZoom);
      padZoomVal.textContent = `${stick.padZoom.toFixed(2)}×`;
      padDead.value = String(stick.padDeadzone);
      padDeadVal.textContent = stick.padDeadzone.toFixed(2);
      padFeel.value = stick.padFeel;
      invert.checked = stick.invertY;
    };
    this.showMouse = showMouse;
    showMouse();
    const mouseChanged = () => {
      const stick: SeatStickPrefs = { padLook: Number(padLook.value) || 1, padZoom: Number(padZoom.value) || 1, padDeadzone: Number(padDead.value) || 0.15, padFeel: stickFeelOf(padFeel.value), invertY: invert.checked };
      const by = this.pauser();
      if (by) {
        by.seat.input.mouse = { ...by.seat.input.mouse, ...stick };
        saveSeatStickPrefs(by.index, stick);
        // (A couch guest keeps them on their record: couchGuests.ts.)
        rememberSeatControls(by.index, { look: stick.padLook, aim: stick.padZoom, deadzone: stick.padDeadzone, invert: stick.invertY });
        this.input.mouse = { ...this.input.mouse, sensitivity: Number(sens.value) || 1, zoomSensitivity: Number(zoomSens.value) || 1, aimAssist: this.input.mouse.aimAssist };
      } else {
        this.input.mouse = { sensitivity: Number(sens.value) || 1, zoomSensitivity: Number(zoomSens.value) || 1, ...stick, aimAssist: this.input.mouse.aimAssist };
      }
      saveMousePrefs(this.input.mouse);
      showMouse();
    };
    sens.addEventListener('input', mouseChanged, { signal });
    zoomSens.addEventListener('input', mouseChanged, { signal });
    for (const r of [padLook, padZoom, padDead]) r.addEventListener('input', mouseChanged, { signal });
    padFeel.addEventListener('change', mouseChanged, { signal });
    invert.addEventListener('change', mouseChanged, { signal });
    // The third-person camera's shoulder: each player's own too, whoever paused.
    const side = $('tp-shoulder') as HTMLSelectElement;
    const swap = $('tp-swap') as HTMLSelectElement;
    const keep = $('tp-keep') as HTMLInputElement;
    this.showShoulder = () => {
      const { prefs, left } = (this.pauser() ?? this).shoulder;
      side.value = left ? 'left' : 'right';
      swap.value = prefs.slide ? 'slide' : 'cut';
      keep.checked = prefs.keep;
    };
    this.showShoulder();
    side.addEventListener('change', () => (this.pauser() ?? this).shoulder.set({ left: side.value === 'left' }), { signal });
    swap.addEventListener('change', () => (this.pauser() ?? this).shoulder.set({ slide: swap.value === 'slide' }), { signal });
    keep.addEventListener('change', () => (this.pauser() ?? this).shoulder.set({ keep: keep.checked }), { signal });
    // Aim assist is each player's own (split screen: the menu shows and changes the one who paused it).
    this.showAssist = () => {
      const by = this.pauser();
      assist.value = (by?.seat.input ?? this.input).mouse.aimAssist;
      assistLabel.textContent = this.others.length ? `Aim assist (${seatName(this.pausedBy)})` : 'Aim assist';
    };
    this.showAssist();
    assist.addEventListener(
      'change',
      () => {
        const choice = aimAssistChoice(assist.value);
        const by = this.pauser();
        if (by) {
          by.seat.input.mouse = { ...by.seat.input.mouse, aimAssist: choice };
          saveSeatAimAssist(by.index, choice);
          rememberSeatControls(by.index, { assist: choice });
        } else {
          this.input.mouse = { ...this.input.mouse, aimAssist: choice };
          saveMousePrefs(this.input.mouse);
        }
      },
      { signal },
    );
    // The player's own blood switch; the map sets the colour and amount.
    // The performance overlay, and the report to paste when the game runs slowly.
    const perfBox = $('perf-overlay') as HTMLInputElement;
    perfBox.checked = this.showStats;
    perfBox.addEventListener('change', () => this.setShowStats(perfBox.checked), { signal });
    const reportBtn = $('perf-report') as HTMLButtonElement;
    const reportNote = $('perf-report-note');
    reportBtn.addEventListener(
      'click',
      () => {
        if (!this.perf.visible) {
          this.setShowStats(true);
          reportNote.textContent = 'Measuring now: play a minute (as when it was slow), then copy the report.';
          return;
        }
        const text = this.perf.report({
          renderer: this.opts.rendererKind,
          match: this.opts.transport.label,
          map: this.map?.metadata.name ?? '?',
          mode: this.rules?.mode ?? '?',
          players: this.view.avatarCount + 1,
          ping: `${this.opts.transport.rttMs.toFixed(0)} ms`,
        });
        void navigator.clipboard?.writeText(text).then(
          () => (reportNote.textContent = 'Copied: paste it into a message.'),
          () => (reportNote.textContent = 'Copying was blocked: select the report below and copy it.'),
        );
        const box = document.getElementById('perf-report-text') as HTMLTextAreaElement;
        box.value = text;
        box.hidden = false;
      },
      { signal },
    );
    // Record performance (a whole match, downloaded as a file on stop) and the 10 s trace (docs/PERF_TOOLS.md).
    const recordBtn = $('perf-record') as HTMLButtonElement;
    const recordNote = $('perf-record-note');
    recordBtn.addEventListener(
      'click',
      () => {
        if (this.recorder) {
          this.stopRecording();
          recordBtn.textContent = 'Start recording';
          recordNote.textContent = 'Saved to your downloads: send that file.';
          return;
        }
        if (this.comparing) return void (recordNote.textContent = 'The comparison of passes runs first: close the menu, or start it again to stop it.');
        this.recorder = new PerfRecorder(() => this.recorderContext(), GpuTimes.make(this.view.scene));
        recordBtn.textContent = 'Stop and save';
        recordNote.textContent = 'Recording: play on. Stop here (or leave the match) to save the file.';
      },
      { signal },
    );
    $('perf-compare').addEventListener(
      'click',
      () => {
        if (this.comparing) this.comparing.stop();
        else recordNote.textContent = this.startComparing();
      },
      { signal },
    );
    const traceBtn = $('perf-trace') as HTMLButtonElement;
    traceBtn.addEventListener(
      'click',
      () => {
        if (traceBtn.disabled) return;
        traceBtn.disabled = true;
        recordNote.textContent = 'Tracing for 10 s: close this menu and play.';
        const x = this.recorderContext();
        void captureTrace(10, `tiletrigger-${fileStamp(x.map)}`, { map: x.map, mode: x.mode, players: x.players, renderer: x.renderer }).then((n) => {
          traceBtn.disabled = false;
          recordNote.textContent = `Trace saved to your downloads (${n} spans).`;
        });
      },
      { signal },
    );
    const bloodBox = $('blood-toggle') as HTMLInputElement;
    bloodBox.checked = this.view.blood.enabled;
    bloodBox.addEventListener(
      'change',
      () => {
        this.view.blood.enabled = bloodBox.checked;
        try {
          localStorage.setItem(BLOOD_PREF_KEY, bloodBox.checked ? 'on' : 'off');
        } catch {
          // Private windows: the switch lasts for this match.
        }
      },
      { signal },
    );
    this.sfx.bloodOn = (victim) => this.view.blood.wet(this.view.bloodKind(victim));
    // Ranks & badges (also Options; ranksSetting.ts): off unless switched on, applied at once (names, badges, markers).
    const ranksBox = $('ranks-toggle') as HTMLInputElement;
    ranksBox.checked = ranksOn();
    ranksBox.addEventListener('change', () => {
      saveRanksOn(ranksBox.checked);
      this.hud.updateRanks(this.scores, this.slot);
    }, { signal });
    window.addEventListener(RANKS_EVENT, () => (ranksBox.checked = ranksOn()), { signal });
    // Reduce flashing (also Options → Accessibility): on unless switched off, applied at once (reduceFlashing.ts).
    const flashBox = $('reduce-flashing') as HTMLInputElement;
    flashBox.checked = reduceFlashingSetting();
    flashBox.addEventListener('change', () => saveReduceFlashing(flashBox.checked), { signal });
    window.addEventListener(REDUCE_FLASHING_EVENT, () => (flashBox.checked = reduceFlashingSetting()), { signal });
    // Combat accessibility (also Options → Accessibility; combatPrefs.ts): aim held or toggled, camera shake, controller vibration.
    const aimSel = $('aim-mode') as HTMLSelectElement;
    const shakeSel = $('camera-shake') as HTMLSelectElement;
    const vibBox = $('pad-vibration') as HTMLInputElement;
    const vibStrength = $('pad-vibration-strength') as HTMLInputElement;
    $('pad-vibration-row').hidden = !vibrationSupported();
    const showCombat = () => {
      const c = combatPrefs();
      aimSel.value = c.aim;
      shakeSel.value = c.shake;
      vibBox.checked = c.vibration;
      vibStrength.value = String(c.vibrationStrength);
      vibStrength.disabled = !c.vibration;
    };
    showCombat();
    aimSel.addEventListener('change', () => saveCombatPrefs({ aim: aimSel.value as AimMode }), { signal });
    shakeSel.addEventListener('change', () => saveCombatPrefs({ shake: shakeSel.value as ShakeLevel }), { signal });
    vibBox.addEventListener('change', () => saveCombatPrefs({ vibration: vibBox.checked }), { signal });
    vibStrength.addEventListener('change', () => {
      saveCombatPrefs({ vibrationStrength: Number(vibStrength.value) });
      // A taste of the new strength.
      rumble(hitRumble(0.6), this.input.padActive, this.input.padChoice);
    }, { signal });
    window.addEventListener(COMBAT_PREFS_EVENT, showCombat, { signal });
    // Room lights (also Options → Display): the map's lamps light the rooms, applied at once (roomLights.ts).
    const roomBox = $('room-lights') as HTMLInputElement;
    roomBox.checked = roomLightsOn();
    roomBox.addEventListener('change', () => saveRoomLights(roomBox.checked), { signal });
    window.addEventListener(ROOM_LIGHTS_EVENT, () => (roomBox.checked = roomLightsOn()), { signal });
    // How two share the screen (also Options → Display; twoLayout.ts): only while two play on it (sitCouch).
    const twoSel = $('two-layout') as HTMLSelectElement;
    twoSel.replaceChildren(...TWO_LAYOUTS.map((l) => new Option(TWO_LAYOUT_LABELS[l], l)));
    twoSel.value = loadTwoLayout();
    twoSel.addEventListener('change', () => saveTwoLayout(twoSel.value as TwoLayout), { signal });
    window.addEventListener(TWO_LAYOUT_EVENT, () => (twoSel.value = loadTwoLayout()), { signal });
    // A round landing in the level sounds like what it struck (its surface type's sound family: bark knocks, metal rings).
    this.sfx.worldImpact = (from, to) => {
      if (this.covers?.foamAt(to)) return FOAM_SOUNDS.hit;
      const struck = this.view.surfaceStruck(from, to);
      return impactSoundId(struck ? impactStyle(struck).sound : 'hard');
    };
    // Footsteps sound like what's underfoot (the surface's recorded steps: concrete, metal, wood, grass, dirt, gravel, snow).
    // Interiors (audio/roomEcho.ts): what sounds under a roof rings in that room's echo, small or large; yours in the
    // room you're in. The rooms of sounds are probed on a 2 m grid and kept a little while.
    this.sfx.roomAt = (at) => this.rooms.sizeAt(at, performance.now());
    this.sfx.outsideAt = (at) => this.surroundings.at(at, performance.now());
    // Near misses (audio/nearMiss.ts): whether the level lets a round come as far as somebody's head, and how flat one struck.
    const level = (from: Vec3, dir: Vec3, max: number) => this.view.raycastLevel(from, dir, max);
    this.sfx.clearLine = (from, to) => lineClear(level, from, to);
    this.sfx.grazeAt = (from, to) => grazeOf(level, from, to);
    this.opts.audio.roomEcho = (_id, at) => {
      if (!at) return this.listenerRoom.size;
      // (Near the ear that hears it: on a shared screen, the nearest local player's.)
      const ear = this.opts.audio.earNear(at);
      return Math.abs(at.x - ear.x) + Math.abs(at.z - ear.z) > ROOM.far ? null : this.rooms.sizeAt(at, performance.now());
    };
    this.sfx.stepSound = (at) => {
      const under = this.view.surfaceUnder(at);
      return under ? footstepSoundId(under) : 'footstep';
    };
    this.sfx.blockPresent = (i) => this.scenario?.present(i) ?? true;
    this.view.scenario.liquids.fx.onSplash = (at) => this.sfx.splash(at);
    // Bodies: stay all match, or sink away after a while.
    const bodiesSel = $('bodies-setting') as HTMLSelectElement;
    bodiesSel.value = this.view.bodies;
    bodiesSel.addEventListener(
      'change',
      () => {
        this.view.bodies = bodiesSel.value === 'fade' ? 'fade' : 'stay';
        try {
          localStorage.setItem(BODIES_PREF_KEY, this.view.bodies);
        } catch {
          // Private windows: the setting lasts for this match.
        }
      },
      { signal },
    );
    // First person: full body or arms only (Options → Display), applied at once.
    window.addEventListener('tiletrigger:first-person', () => this.view.setFirstPersonMode(loadFirstPersonMode()), { signal });
    bindFullscreenButton($('pause-fullscreen') as HTMLButtonElement, signal);
    document.addEventListener('pointerlockchange', () => this.mouseChanged(), { signal });
    // Esc: in the game, the browser's own Esc releases the mouse and the menu opens (in fullscreen with
    // Keyboard Lock the page holds Esc, so the press releases the mouse here). In the menu, each press goes
    // back one level (dialog, then tab, then resume). A press the browser used (leaving fullscreen in Safari,
    // releasing the mouse) or a held Esc repeating does nothing more (fullscreen.ts browserTookEscape).
    window.addEventListener(
      'keydown',
      (e) => {
        // While loading or counting down the menu waits (updatePause); Esc there brings it (in MapMaker's Test it goes
        // back to MapMaker, as with the menu up), and the menu stays up from then on (menuWhileWaiting).
        // Before the first time in play ("Click to fight"): a key press takes the mouse (a real gesture), and Esc asks
        // for the menu as it does while loading.
        if (this.fightHint && !this.fightHint.hidden && !this.input.locked && e.code !== 'Escape' && !e.repeat && !/^(F\d+|Shift|Control|Alt|Meta|Tab)/.test(e.code)) this.takeMouse?.();
        if (e.code === 'Escape' && !this.input.locked && $('pause').hidden && !this.pauseAsked && (this.loadingUp || this.phase === 'countdown' || !this.engaged)) {
          if (this.menuWhileWaiting()) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
        }
        // The ranges' weapon picker, up: it takes the keys, and Esc closes it (back to play, not to the menu).
        if (this.picker?.isOpen && $('pause').hidden) {
          if (e.code === 'Escape' && !e.repeat) this.picker.close(false);
          else if (this.picker.key(e)) e.preventDefault();
          if (e.code === 'Escape' || e.target !== this.picker.root.querySelector('input')) e.stopImmediatePropagation();
          return;
        }
        const paused = !$('pause').hidden;
        if (paused && e.code !== 'Escape' && this.pauseMenu.key(e)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        if (e.code !== 'Escape') return;
        // A window over the pause menu (the Bots window) takes this Esc even if the mouse is still held (a late lock
        // from Resume, released as the window opened: hostPanel.ts openBots): the mouse goes, the window closes.
        const dialog = this.pauseMenu.dialogOpen;
        if (this.input.locked && !dialog) {
          if (pageHoldsEscape() && !e.repeat) document.exitPointerLock();
          return;
        }
        if (this.input.locked) releasePointer();
        if (!paused && (this.voteHud?.open || this.cardUp) && !this.votePause) {
          // Over the vote or the post-match card: Esc opens the pause menu (Resume goes back to it).
          this.votePause = true;
          releasePointer();
          return this.updatePause();
        }
        if (!paused && !dialog) return;
        // The menu takes this Esc: a dialog under it (the Bots window) doesn't also act on it.
        e.preventDefault();
        e.stopPropagation();
        if (browserTookEscape(e)) return;
        // Typing in a box: the first Esc only leaves the box.
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes((t as HTMLInputElement).type)))) return t.blur();
        this.pauseMenu.back();
      },
      { signal, capture: true },
    );

    // A local match says where its start is (startProgress.ts): under the loading screen's bar until its welcome.
    if (opts.transport instanceof LocalTransport) opts.transport.onStage = (stage) => this.welcomed || this.hud.setLoadingDetail(startStageLine(stage));
    opts.transport.start(
      (m) => {
        if (!perfProbe.on) return this.onMessage(m);
        const t0 = performance.now();
        this.onMessage(m);
        const t1 = performance.now();
        perfProbe.msg += t1 - t0;
        if (perfProbe.trace) perfProbe.mark('tt:net in', t0, t1);
      },
      // The link closed by itself: after the welcome that's a lost connection (a sleeping phone, a network blip), not a refusal.
      (reason) => this.exit(reason, this.welcomed && !this.rejected ? 'lost' : undefined),
    );
    // A local start that takes long (WK03): after a while, how long so far and a way back; it never ends by itself.
    if (opts.transport instanceof LocalTransport)
      watchSlowStart({ since: performance.now(), started: () => this.welcomed || this.closed, back: () => this.exit(START_CANCELLED), label: slowStartBack(opts.exitLabel), signal, onPad: onPadPress, padBack: [PAD.a, PAD.b] });
  }

  /** The match took us in (welcome), and the server refused or removed us (reject): how an exit is reported. */
  private welcomed = false;
  private rejected = false;

  /**
   * Sniper glints (scopeFeel.ts GLINT, scopeGlint.ts): the other players who aim through a sniper scope, as the host
   * says (PlayerSnapshot.zm, people and bots alike), seen from the camera. A host older than the field never says it:
   * nobody glints there (nothing tells such a host from one where nobody is scoped, and no glint is better than a
   * wrong one). Riders are left out (their hands are on the vehicle).
   */
  private updateGlints(dt: number, poses: readonly RemotePose[]): void {
    const riders = this.mounts?.riders();
    const sources: GlintSource[] = [];
    for (const p of poses) {
      if (p.slot === this.slot || p.slot >= NPC_ID_BASE || !p.scoped || !p.alive || riders?.has(p.slot)) continue;
      const def = weaponByCode(p.weapon);
      // (A sniper's scope: the `sniper` kind, or a scope of our own with its fine crosshair, the Sniper Rifle's and Railgun's.)
      if (!def || opticFor(def, p.slot)?.kind.reticle !== 'fine') continue;
      sources.push({ slot: p.slot, eye: { x: p.x, y: p.y + STANCES[(p.stance ?? 0) as 0 | 1 | 2].eye * this.sizeOf(p.slot), z: p.z }, yaw: p.yaw, pitch: p.pitch });
    }
    this.view.glints.update(dt, this.view.cameraPosition(), this.fov, sources);
  }

  /**
   * Aim assist (Options → Controls, the player's strength; the host's rule caps it: game/aimAssist.ts): when an enemy
   * is close to the crosshair and in plain sight, the sights drift onto them, a little faster the closer they already
   * are; while the crosshair is on one, a controller's stick turns slower (never the mouse). Never through walls.
   * For any seat on this screen (`input`, `slot`: the first player's, or a split-screen seat's: SeatHost.aimAssist).
   */
  private aimAssist(input: InputState, slot: number, eye: Vec3, dt: number, now: number): void {
    const level = aimAssistIn(input.mouse.aimAssist, input.padOnly || hintMode() === 'pad', this.rules?.aimAssist);
    input.padSlow = 1;
    if (level === 'off') return;
    const mine = this.hud.team(slot)?.id;
    const coop = this.allied;
    const cone = ASSIST_CONE;
    // In third person the crosshair's line runs beside the eye's, from the camera over a shoulder (shared/sim/thirdPerson.ts):
    // how far off someone is counts from that line, or the pull takes a crosshair that is on them half a metre off. All
    // else stays the eye's, where the rounds leave from. (In first person nothing lies between the two.)
    const local = slot === this.slot ? this.local : this.others.find((o) => o.slot === slot)?.seat.local;
    const cameraAt = (yaw: number, pitch: number, reach?: number): Vec3 | null =>
      local?.shoulder === undefined ? null : thirdPersonCamera((o, d, max) => local.physics.raycastWorld(o, d, max), eye, yaw, pitch, local.shoulder, cameraRoom(local, this.knowsShoulder), reach).pos;
    /** The crosshair's line beside the eye's, looking along `yaw` and `pitch` with the camera at `cam`. */
    const besideEye = (cam: Vec3 | null, yaw: number, pitch: number): Vec3 => {
      if (!cam) return { x: 0, y: 0, z: 0 };
      const fwd = viewDirection(yaw, pitch);
      const along = (cam.x - eye.x) * fwd.x + (cam.y - eye.y) * fwd.y + (cam.z - eye.z) * fwd.z;
      return { x: cam.x - eye.x - fwd.x * along, y: cam.y - eye.y - fwd.y * along, z: cam.z - eye.z - fwd.z * along };
    };
    /** The turn from that look that puts the crosshair on a chest (measured from the eye). */
    const turnTo = (chest: Vec3, beside: Vec3, fromYaw: number, fromPitch: number) => {
      const to = { x: chest.x - beside.x, y: chest.y - beside.y, z: chest.z - beside.z };
      const yaw = Math.atan2(to.x, to.z);
      const pitch = Math.asin(to.y / Math.hypot(to.x, to.y, to.z));
      const dy = Math.atan2(Math.sin(yaw - fromYaw), Math.cos(yaw - fromYaw));
      const dp = pitch - fromPitch;
      return { dy, dp, off: Math.hypot(dy, dp) };
    };
    const cam = cameraAt(input.yaw, input.pitch, local?.cameraReach);
    const beside = besideEye(cam, input.yaw, input.pitch);
    let best: { dy: number; dp: number; score: number; dist: number; chest: Vec3 } | null = null;
    for (const p of this.interp.sample(now)) {
      if (!p.alive || p.slot === slot || p.slot >= HOSTAGE_SLOT_BASE) continue;
      const npc = p.slot >= NPC_ID_BASE;
      if (!npc && (coop || (mine && this.hud.team(p.slot)?.id === mine))) continue;
      const chest = { x: p.x - eye.x, y: p.y + ((p.stance ?? 0) === 2 ? 0.3 : (p.stance ?? 0) === 1 ? 0.8 : 1.25) - eye.y, z: p.z - eye.z };
      const dist = Math.hypot(chest.x, chest.y, chest.z);
      if (dist < 1 || dist > 80) continue;
      const { dy, dp, off } = turnTo(chest, beside, input.yaw, input.pitch);
      if (off > cone || (best && off >= best.score)) continue;
      const dir = { x: chest.x / dist, y: chest.y / dist, z: chest.z / dist };
      const wall = this.view.raycastLevel(eye, dir, dist);
      if (wall && wall.dist < dist - 0.5) continue;
      // (Nor onto someone a corner hides from the camera: the screen doesn't show them.)
      if (cam) {
        const seen = { x: p.x - cam.x, y: chest.y + eye.y - cam.y, z: p.z - cam.z };
        const far = Math.hypot(seen.x, seen.y, seen.z);
        const corner = this.view.raycastLevel(cam, { x: seen.x / far, y: seen.y / far, z: seen.z / far }, far);
        if (corner && corner.dist < far - 0.5) continue;
      }
      best = { dy, dp, score: off, dist, chest };
    }
    if (!best) return;
    const pull = aimAssistPull(dt, best.score, cone, level);
    const yaw = input.yaw + best.dy * pull;
    const pitch = input.pitch + best.dp * pull;
    // (At a wall's end the camera comes in or goes out as the view turns, and the crosshair with it. Where a pull would
    // leave it no closer once the camera is as far out as it gets there, and the next one would pull back, it isn't made,
    // or the view would swing to and fro there by itself.)
    const then = cam && turnTo(best.chest, besideEye(cameraAt(yaw, pitch), yaw, pitch), yaw, pitch);
    if (!then || then.off < best.score || then.dy * best.dy + then.dp * best.dp > 0) {
      input.yaw = yaw;
      input.pitch = pitch;
    }
    // On the target: the stick slows for the next frame's turn.
    if (best.score <= onTargetCone(best.dist)) input.padSlow = stickSlowdown(level);
  }

  /** The ranges' weapon picker (rangePicker.ts, its own chunk: loaded with the first opening), and the last pick and when. */
  private picker: import('./rangePicker.ts').RangePicker | null = null;
  private pickerLoading = false;
  private lastPick: { id: string; at: number } | null = null;

  /**
   * A range's weapon picker (owner, 2026-11-28): P, the controller's View or the phone's Guns button opens it (the
   * mouse goes, the game holds still under it); [ and ] put the previous or next weapon in your hands without it. A
   * pick goes to the host (LocalTransport.sendHand: Match holdOnSpawn), so the map never reloads and it stays for
   * the next life.
   */
  private wireRangePicker(transport: LocalTransport, lock: () => void, signal: AbortSignal): void {
    const held = () => (this.lastPick && performance.now() - this.lastPick.at < 1500 ? this.lastPick.id : this.view.heldWeapon);
    const pick = (id: string) => {
      this.lastPick = { id, at: performance.now() };
      transport.sendHand(id);
    };
    const load = async (): Promise<import('./rangePicker.ts').RangePicker | null> => {
      if (this.picker || this.pickerLoading) return this.picker;
      this.pickerLoading = true;
      try {
        const { RangePicker } = await loadRangePicker();
        if (this.closed) return null;
        this.picker = new RangePicker($('hud'), {
          held,
          pick,
          closed: (picked) => {
            this.input.blocked = false;
            unpad?.();
            unpad = null;
            // A pick (a click, a tap, Enter, A: a real gesture) takes the mouse back; after Esc the browser won't give
            // it yet, so "Click to fight" waits for a click (not the pause menu).
            if (picked || this.touch) lock();
            if (!this.input.locked) this.engaged = false;
            this.updatePause();
          },
        });
      } finally {
        this.pickerLoading = false;
      }
      return this.picker;
    };
    let unpad: (() => void) | null = null;
    const open = async () => {
      if (this.closed || !this.local || !$('pause').hidden) return;
      const p = await load();
      if (!p || p.isOpen) return;
      this.input.blocked = true;
      if (document.pointerLockElement) document.exitPointerLock();
      p.open();
      unpad = onPadPress((b) => void (this.picker?.isOpen && this.picker.pad(b)));
      this.updatePause();
    };
    this.input.rangePicker = true;
    this.input.onAction.set('rangePicker', () => void open());
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || this.picker?.isOpen || !this.input.locked || this.input.typing) return;
        if (e.code === 'KeyP') {
          e.preventDefault();
          void open();
        } else if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
          e.preventDefault();
          const dir = e.code === 'BracketRight' ? 1 : -1;
          void loadRangePicker().then((m) => {
            const id = m.stepWeapon(held(), dir);
            pick(id);
            this.hud.pickup(getWeapon(id).displayName);
          });
        }
      },
      { signal },
    );
    // A phone: a Guns button under the pause button.
    if (this.touch) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tc-btn tc-guns';
      b.id = 'tc-guns';
      b.textContent = 'Guns';
      b.setAttribute('aria-label', 'Weapons: pick one to hold');
      b.addEventListener(
        'pointerdown',
        (e) => {
          e.preventDefault();
          e.stopPropagation();
          void open();
        },
        { signal },
      );
      this.touch.el.append(b);
    }
    // Browser tests: open it without a key.
    if (testMode()) (window as unknown as { __rangePicker: () => Promise<void> }).__rangePicker = this.rangePickerHook = open;
    // A match left with the picker open: its controller listener goes with the match (M01c; `unpad` is null once it closed).
    signal.addEventListener('abort', () => {
      unpad?.();
      unpad = null;
    });
  }

  /** This session's `__rangePicker` (tests), so leaving removes it only while it is still this session's. */
  private rangePickerHook: (() => Promise<void>) | null = null;

  /** The mouse was taken or let go. One that comes late, after an Esc brought the menu, is let go and the menu stays. */
  private mouseChanged(): void {
    if (!dropLateMouse()) this.updatePause();
  }

  /**
   * Esc before the player has the mouse (loading, the countdown, "Click to fight"): the pause menu comes, and an ask
   * for the mouse still open is dropped with it. True when that is all this Esc does: always at "Click to fight", and
   * while loading or counting down where Back would be Resume (which would ask for the mouse and shut the menu again).
   */
  private menuWhileWaiting(): boolean {
    this.pauseAsked = true;
    releasePointer();
    this.updatePause();
    return (!this.loadingUp && this.phase !== 'countdown') || this.pauseMenu.backResumes;
  }

  private updatePause(): void {
    const was = $('pause').hidden;
    // In play once (the mouse taken, or touch play on): from then on, losing the mouse is a pause.
    if (this.input.locked) this.engaged = true;
    const vote = (!!this.voteHud?.open || this.cardUp) && !this.votePause;
    // The vote between matches holds the screen (the mouse is free to pick a map) until Esc asks for the menu.
    // Not over the loading screen or the countdown (a click takes the mouse), and not before the player has been in
    // play at all (owner, 2026-11-19: after the countdown, straight to the fight): a calm "Click to fight" line instead
    // (fightHint), until a click, a key or a controller's button takes the mouse; Esc still brings the menu.
    $('pause').hidden = this.input.locked || !this.local || this.closed || ((this.loadingUp || this.phase === 'countdown' || !this.engaged) && !this.pauseAsked) || vote || !!this.picker?.isOpen;
    this.showFightHint(!this.input.locked && !!this.local && !this.closed && !this.engaged && !this.pauseAsked && !this.loadingUp && !vote && !this.picker?.isOpen);
    if (was && !$('pause').hidden) {
      // Split screen: the menu says who paused (the seat whose controller pressed Menu; Esc is the first player's).
      // (The mouse is let go a frame after the press; on a frame longer than the time allowed, the frames count.)
      this.pausedBy = this.pauseAsk && (performance.now() - this.pauseAsk.at < 1500 || this.frameNo - this.pauseAsk.frame <= 2) ? this.pauseAsk.seat : 0;
      this.pauseAsk = null;
      this.couchAsked = this.couchSure = false;
      // (Alone, the first controller is the one that plays them: a press on another was somebody else's.)
      const first = standardPads()[0];
      this.menuPad = first !== undefined && hintMode() === 'pad' && lastPadIndex() === first ? first : 'none';
      this.couchRefused = null;
      this.freePads = null;
      this.showPauser();
      this.couchPads();
      for (const n of document.querySelectorAll('#pause .pause-refused')) n.remove();
      this.pauseMenu.opening();
      this.drawPause(true);
      ($('resume') as HTMLButtonElement).focus({ preventScroll: true });
    }
  }

  /** Whose the pause menu is: its heading, and the settings that are each player's own. */
  private showPauser(): void {
    $('pause-heading').textContent = this.others.length ? `Paused by ${seatName(this.pausedBy)}` : 'Paused';
    this.showMouse();
    this.showAssist();
    this.showShoulder();
  }

  /** What the pause menu shows about the match: its line (map, mode, time), the scores, your online state. */
  private drawPause(now = false): void {
    if ($('pause').hidden) return;
    const t = performance.now();
    if (!now && t - this.pauseDrawnAt < 500) return;
    this.pauseDrawnAt = t;
    this.hud.pauseContext();
    if (this.pauseMenu.tab === 'match') {
      this.hud.renderPauseScores($('pause-scores'), this.scores, this.slot, this.phase === 'intermission');
    }
    this.drawCouchLine();
    ($('pause-class') as HTMLButtonElement).hidden = !this.classesOn;
    $('pause-class').textContent = this.others.length ? `Change class (${seatName(this.pausedBy)})` : 'Change class';
    this.drawSpectateButton();
    this.drawLoadoutLink();
  }

  /** Split screen: each further seat's optic and attachment picks (theirs, kept here as their pause menu changes them). */
  private readonly seatOptics = new Map<number, Record<string, string>>();

  /**
   * Whose picks the pause menu's Loadout… changes: a guest's when they paused (sent to the host for their seat and kept
   * on their saved guest), else yours (opticPrefs.ts).
   */
  private pickStore(by: SeatPlayer | null): import('../frontend/gunsmithPanel.ts').PickStore | undefined {
    if (!by) return undefined;
    const i = by.index;
    return {
      whose: seatName(i),
      picks: () => this.seatOptics.get(i) ?? {},
      set: (key, kind, defaultKind) => {
        const op = { ...this.seatOptics.get(i) };
        if (!kind || kind === defaultKind) delete op[key];
        else op[key] = kind;
        this.seatOptics.set(i, op);
        this.opts.transport.sendOptics?.({ ...op }, i);
        rememberSeatPicks(i, op);
      },
    };
  }

  /** The gun in the hands of whoever paused (split screen: a guest's), or none. */
  private pauserWeapon(): WeaponDefinition | undefined {
    const by = this.pauser();
    const local = by ? by.seat.local : this.local;
    return local?.alive ? local.weapon : undefined;
  }

  /** The gun the pause menu's Loadout… panel is open on (null: closed). */
  private loadoutFor: string | null = null;
  /** The Loadout… panel's open slot, kept between redraws. */
  private loadoutState: { slot: import('../frontend/gunsmithData.ts').GunsmithSlot['id'] | null } = { slot: null };

  /**
   * Settings → Loadout… (the player's menus P3, 2026-12-10: sights and attachments live in the Armory): a row for a gun
   * in your hands that takes a sight, attachments or (while they're on) a stock, charm or finish; Loadout… opens the Armory's Gunsmith panel for that gun right here
   * (gunsmithPanel.ts, loaded on demand), its picks the Armory's, drawn at once and sent to the host (onOpticsChange).
   * Back (or another gun in hand) closes it, back to the settings.
   */
  private drawLoadoutLink(): void {
    const row = $('pause-loadout-row');
    const def = this.pauserWeapon();
    const has = !!def && hasPicks(def);
    row.hidden = !has;
    // Warm the panel's code as the link shows, so Loadout… opens at once (the first load can take seconds mid-match).
    if (has) void loadGunsmithPanel();
    if (this.loadoutFor && (!has || this.loadoutFor !== def?.id)) this.closeLoadout();
  }

  private async openLoadout(id: string): Promise<void> {
    const { gunsmithPicks } = await loadGunsmithPanel();
    const panel = $('pause-gunsmith');
    const def = this.pauserWeapon();
    if (!def || def.id !== id || this.closed) return;
    const store = this.pickStore(this.pauser());
    this.loadoutFor = id;
    const draw = (focus: { slot?: string; choice?: string } = {}) => {
      const back = Object.assign(document.createElement('button'), { type: 'button', id: 'pause-gunsmith-back', className: 'back', textContent: '◀ Back' });
      back.onclick = () => this.closeLoadout();
      const head = document.createElement('div');
      head.className = 'pause-gunsmith-head';
      head.append(back, Object.assign(document.createElement('h4'), { className: 'pause-h', textContent: `Gunsmith · ${def.displayName}` }));
      const { cards, list, note } = gunsmithPicks(def, this.loadoutState, (f) => draw(f), store);
      panel.replaceChildren(head, cards, list, note);
      panel.querySelector<HTMLElement>(focus.choice ? `.gunsmith-choice[data-choice="${focus.choice}"]` : focus.slot ? '.gunsmith-choice.on' : '.gunsmith-slot.on')?.focus({ preventScroll: true });
    };
    draw();
    panel.hidden = false;
    $('pause-loadout-row').classList.add('open');
    panel.scrollIntoView({ block: 'nearest' });
  }

  private closeLoadout(): void {
    const was = this.loadoutFor;
    this.loadoutFor = null;
    const panel = $('pause-gunsmith');
    panel.hidden = true;
    panel.replaceChildren();
    $('pause-loadout-row').classList.remove('open');
    if (was) ($('pause-loadout') as HTMLButtonElement).focus({ preventScroll: true });
  }

  /** The pause menu's Spectate / Join game button (only where the host supports it), and Respawn (not while spectating). */
  private drawSpectateButton(): void {
    const btn = $('pause-spectate') as HTMLButtonElement;
    // Split screen: the Match tab acts for the player who paused (the buttons say what it does for them).
    const by = this.pauser();
    const watching = by ? by.spectator : this.spectator;
    btn.hidden = !this.canSpectate || !this.opts.transport.sendSpectate;
    btn.textContent = watching ? 'Join game' : 'Spectate';
    this.drawTeamButton();
    btn.title = watching ? (by ? 'Back into the match' : `Back into the match (${hintKey('joinGame')})`) : by ? 'Leave play and watch the other players. A bot plays in your place until you join again' : 'Leave play and watch: follow players or fly a free camera. A bot plays in your place until you join again';
    ($('respawn-now') as HTMLButtonElement).hidden = watching;
    this.drawRespawnButton();
  }

  /** The pause menu's Respawn button: greyed with the seconds left while the player who paused was hit by an enemy just now. */
  private drawRespawnButton(): void {
    const btn = $('respawn-now') as HTMLButtonElement;
    const left = this.pauser()?.respawnIn ?? this.respawnIn;
    const label = left > 0 ? `Respawn (${left})` : 'Respawn';
    if (btn.textContent === label) return;
    btn.textContent = label;
    btn.disabled = left > 0;
  }

  /** Split screen: the player after the first who paused (null: the first player, or one player). */
  private pauser(): SeatPlayer | null {
    return this.others.find((o) => o.index === this.pausedBy) ?? null;
  }

  /** Whether you (or, split screen, `by`) may switch team now: the host supports it, a team mode, playing (not spectating, not between matches). */
  private teamSwitchOpen(by: SeatPlayer | null = null): boolean {
    return this.canSwitchTeam && !this.teamsLocked && !(by ? by.spectator : this.spectator) && this.phase !== 'intermission' && !!this.opts.transport.sendTeam;
  }

  /**
   * Switch team (pause menu, the boards' Join, O): to team `i`, else the next team round; asking again while a switch
   * waits stays. The host answers with a message, and the snapshot's `tm` while it waits.
   */
  private switchTeam(i?: number): void {
    if (!this.teamSwitchOpen()) return;
    const waiting = this.hud.switchTeam.pending;
    this.opts.transport.sendTeam!(waiting >= 0 && (i === undefined || i === waiting) ? -1 : i);
  }

  /** The pause menu's Switch team button: shown in team modes on hosts that support it; "Stay on …" while a switch waits. */
  private drawTeamButton(): void {
    const btn = $('pause-team') as HTMLButtonElement;
    this.hud.switchTeam.can = this.teamSwitchOpen();
    const by = this.pauser();
    const open = this.teamSwitchOpen(by);
    // Locked by the host for the rest of the match: the button stays, greyed, and says so.
    const locked = this.teamsLocked && this.canSwitchTeam && !(by ? by.spectator : this.spectator) && this.phase !== 'intermission';
    btn.hidden = !open && !locked;
    btn.disabled = locked;
    if (locked) {
      if (btn.textContent !== 'Teams locked for this match') btn.textContent = 'Teams locked for this match';
      btn.title = 'Teams lock early in a match (two minutes of play, a quarter of the time or of the score limit); a new match opens them again';
      return;
    }
    if (!open) return;
    const waiting = by ? by.teamPending : this.hud.switchTeam.pending;
    const mine = this.hud.rosterTeam(by ? by.slot : this.slot);
    const label = waiting >= 0 ? `Stay on ${mine?.name ?? 'your team'}` : 'Switch team';
    if (btn.textContent !== label) btn.textContent = label;
    btn.title = waiting >= 0 ? `Call off your switch: stay on your team (${hintKey('switchTeam')})` : `Move to the other team at your next respawn; it is refused if it would leave the teams uneven (${hintKey('switchTeam')})`;
  }

  /** Ask the host to make you a spectator (on) or put you back in the game; the roster answers (`sp`). */
  private setSpectating(on: boolean): void {
    if (on === this.spectator || !this.canSpectate) return;
    this.opts.transport.sendSpectate?.(on);
  }

  /** The roster says you are (or are no longer) a spectator. */
  private spectatorChanged(on: boolean): void {
    this.spectator = on;
    // (The box about your last death goes: you chose to watch, or to come in again.)
    this.hideRecap();
    this.specCam.reset();
    if (on && this.local) this.local.alive = false;
    this.hud.showMessage(on ? `Spectating · ${touchHints() ? 'tap Join' : hintKey('joinGame')} to join the game` : 'You joined the game', 3);
    this.drawSpectateButton();
  }

  /** For browser tests: what the out-of-play camera is doing. */
  private specState(): { spectator: boolean; can: boolean; out: boolean; killCam: number | null; killCamEnd: 'skipped' | 'over' | null; following: number; free: boolean; camera: Vec3; rule: SpectateRule } {
    const c = this.view.cameraPosition();
    return { spectator: this.spectator, can: this.canSpectate, out: this.outOfPlay, killCam: this.specCam.killCam()?.killer ?? null, killCamEnd: this.specCam.killCamEnd, following: this.specCam.following, free: this.specCam.free, camera: { x: c.x, y: c.y, z: c.z }, rule: this.spectateRule() };
  }

  /** Who you may watch and whether the free camera is yours (spectatorCam.ts spectateRule). */
  private spectateRule(): SpectateRule {
    const local = this.opts.transport instanceof LocalTransport;
    return spectateRule({ teamMode: !!this.rules && hasSides(this.rules), pureSpectator: this.spectator, offline: local, runsMatch: local || this.hostState !== null });
  }

  /** Leave: when friends play in this hosted match, it ends for them too, so ask first. */
  private confirmLeave(): void {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const friends = this.peerHost && local ? local.guests : 0;
    if (!friends) return this.exit();
    this.confirmBox('leave-confirm', 'Leave the match?', `You host this game: leaving ends it for ${friends === 1 ? 'your friend' : `${friends} friends`}.`, 'Leave', () => this.exit(), true);
  }

  /** A short confirm over the pause menu (Esc or Cancel closes it). */
  private confirmBox(id: string, title: string, text: string, yes: string, onYes: () => void, danger = false): void {
    if (document.getElementById(id)) return;
    const box = document.createElement('div');
    box.id = id;
    box.className = 'panel confirm';
    box.setAttribute('role', 'dialog');
    const h = document.createElement('h3');
    h.className = 'panel-title';
    h.textContent = title;
    const p = document.createElement('p');
    p.textContent = text;
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    cancel.dataset.cancel = '1';
    cancel.id = id.replace('-confirm', '-cancel');
    const ok = document.createElement('button');
    ok.className = danger ? 'danger' : 'primary';
    ok.id = id.replace('-confirm', '-yes');
    ok.textContent = yes;
    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    actions.append(cancel, ok);
    box.append(h, p, actions);
    $('pause').append(box);
    cancel.addEventListener('click', () => (box.remove(), ($('resume') as HTMLButtonElement).focus()));
    ok.addEventListener('click', () => {
      box.remove();
      onYes();
    });
    ok.focus();
  }

  /** Open a join code for this match and show it (with an invite link) in the pause menu. */
  private async startHosting(btn: HTMLButtonElement, info: HTMLElement): Promise<void> {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || this.peerHost || this.offlineOnly || this.manyHere) return;
    btn.disabled = true;
    btn.textContent = 'Opening a join code…';
    try {
      const host = (await loadSignaling()).host((link) => local.accept(link));
      this.peerHost = host;
      const code = await host.start();
      if (this.closed) return host.close();
      local.joinCode = code;
      await this.showHostInfo(btn, info, code);
    } catch (e) {
      this.peerHost = undefined;
      btn.disabled = false;
      btn.textContent = 'Host with code only (not listed)';
      this.hud.showMessage(`Couldn't host: ${(e as Error).message}`, 5);
    }
  }

  /** The join code and invite link in the pause menu (a new code, or one carried over a map change). */
  private async showHostInfo(btn: HTMLButtonElement, info: HTMLElement, code: string): Promise<void> {
    if (this.closed) return;
    const hubRelay = !!this.peerHost?.relay;
    this.relayOn = !!loadRelay() || hubRelay;
    const link = this.inviteLink(code);
    // "localhost" only works on this machine: friends need the address the game is served from.
    const onlyHere = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    const hubHere = /^(\w+:\/\/)?(localhost|127\.|\[::1\])/.test(hubSetting());
    btn.hidden = true;
    info.hidden = false;
    info.innerHTML = `<div class="host-code">Join code <b>${code}</b></div><input readonly value="${link}" /><button id="host-copy">Copy invite link</button><p class="hint">Friends open the link (or Online → Join by code). They take bots' places; with the link they join your side (your party), on the next map too. With no bot to make room, the sides stay even. Your browser runs the match: keep this tab open.${hubRelay ? ' The hub provides a relay, so friends on strict networks can connect too.' : loadRelay() ? ' The link carries your relay settings.' : ' If a friend gets &quot;couldn\'t connect&quot;, set a relay in Options and send a new link.'}</p>${hubHere ? '<p class="hint" style="color:#ffb03b">Your community hub is set to localhost, which other computers can\'t reach. Friends elsewhere: clear the hub (Online → Game browser → empty → Use) and host again. Same Wi-Fi: use your computer\'s network address for the hub.</p>' : ''}${phoneHost() ? '<p class="hint" style="color:#ffb03b">You\'re hosting from a phone or tablet: the match runs on it, so if its screen turns off or you switch apps it stops for everyone. Keep it awake and plugged in, or host from a computer (or a dedicated Host Service) for a game that keeps going.</p>' : ''}${onlyHere ? '<p class="hint" style="color:#ffb03b">This link says localhost, which only works on your computer. Friends on your network: open the game at your computer\'s network address (for example http://192.168.1.20:5173) and host from there; over the internet, host from the published site.</p>' : ''}`;
    info.querySelector('#host-copy')!.addEventListener('click', () => void navigator.clipboard?.writeText(link).then(() => this.hud.pickup('Invite link copied')));
    if (onlyHere) void this.lanInvite(info, code, link);
    this.hud.showMessage(`Hosting: join code ${code}`, 5);
    this.updateListing();
  }

  /** Any valid map may be listed publicly: our suite's as they are, others (MapMaker) labelled "Community map". */
  private get listable(): boolean {
    return !!this.map && !this.offlineOnly;
  }

  /** Three or four on this screen (docs/SPLIT_SCREEN.md, step 3): played here only, never hosted for friends. */
  private get manyHere(): boolean {
    return this.others.length >= 2 || couchSeats() > 2;
  }

  /** A browser test's deterministic match (testMode.ts): never hosted, listed or joined. */
  private get offlineOnly(): boolean {
    return this.opts.transport instanceof LocalTransport && this.opts.transport.testMode;
  }

  /** Not one of our suite's maps: listed as a community map, with its exact version (map/identity.ts). */
  private get community(): boolean {
    return !!this.map && !inSuite(this.map.metadata.id);
  }

  private identityFor?: { map: MapDocument; id: ReturnType<typeof mapIdentity> };
  /** The map's ID, version and content hash (hashed once per map). */
  private mapIdentity(): ReturnType<typeof mapIdentity> | null {
    if (!this.map) return null;
    if (this.identityFor?.map !== this.map) this.identityFor = { map: this.map, id: mapIdentity(this.map) };
    return this.identityFor.id;
  }

  /** The online controls and status badge, after any change (hosting, friends, listing). */
  private updateOnline(): void {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const can = !!this.opts.hostable && !!local && !!this.map && !this.offlineOnly && !this.manyHere;
    const online = !!this.peerHost;
    const goOn = $('go-online') as HTMLButtonElement;
    const goOff = $('go-offline') as HTMLButtonElement;
    const note = $('online-note');
    const listed = online && ($('host-list') as HTMLInputElement).checked && !!this.advertiser;
    // The Host tab's foot: Offline | Host online, the one in effect lit. Online, the "List in the game browser" box lists or unlists it.
    $('pause-online-switch').hidden = !can;
    goOn.classList.toggle('on', online);
    goOff.classList.toggle('on', !online);
    goOn.setAttribute('aria-checked', String(online));
    goOff.setAttribute('aria-checked', String(!online));
    goOn.title = hubSetting() ? 'Host online: the match restarts and is listed in the game browser; friends also join with the code, taking bots\' places' : 'Host online: a join code and invite link for friends, who take bots\' places';
    const line = $('online-state-line');
    line.hidden = !can;
    if (this.manyHere && !!this.opts.hostable && !!local) {
      line.hidden = false;
      line.textContent = 'Three or four on one screen play here only: hosting for friends takes two at most.';
    } else line.textContent = online ? `${listed ? 'Online and listed' : 'Online, code only'}: friends join with the code or the invite link, taking bots' places.` : 'Offline: only you and your bots. Host online (at the bottom) lets friends join.';
    note.hidden = !can || !this.community || !hubSetting();
    note.textContent = this.community ? 'Not one of our own maps: it is listed as a "Community map".' : '';
    ($('host-list') as HTMLInputElement).disabled = !this.listable;
    ($('host-name') as HTMLInputElement).hidden = !($('host-list') as HTMLInputElement).checked;
    // Hosting online: a line in the Tab scoreboard (not over the score and clock).
    const where = online && local && this.peerHost ? `${listed ? 'Online · listed' : 'Online · code only'} · ${1 + local.guests}/${local.capacity} · code ${this.peerHost.code}${this.community ? ' · Community map' : ''}` : '';
    this.hud.onlineNote = where;
    // The Match tab says where you stand; the Host tab has the controls.
    const state = $('pause-online-state');
    state.hidden = !can;
    state.textContent = online ? `${where}. Host tab: invite link, Go offline.` : 'Offline: only you and bots. Host tab → Go online to let people join.';
    state.classList.toggle('on', online);
    this.pauseMenu.setTabVisible('host', !!local || this.hostPanel.controlling);
  }

  /** "Go online": a short confirm, then the match restarts and is listed (and joinable by code). */
  private confirmGoOnline(): void {
    if (!this.listable) return;
    this.confirmBox('online-confirm', 'Go online?', 'The match restarts on the same map and rules (scores reset) and is listed publicly in the game browser. Friends can also join with the code.', 'Go online', () => void this.goOnline(true));
  }

  /**
   * Host online, one path wherever it's chosen (the Host tab's switch, Match setup's, Host this map): a join code
   * for friends (shown in the Host tab), and the match listed publicly in the game browser when there's a community
   * hub to list it on (a match still loading lists once it has loaded); without a hub, the code only. `restart`: a
   * match under way starts over first, a fresh one for the public (scores reset, bots back to the host's count); a
   * match that is just starting is fresh already.
   */
  private async goOnline(restart: boolean): Promise<void> {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || !this.opts.hostable || this.offlineOnly || this.manyHere) return;
    const first = !this.peerHost;
    if (first && restart) local.host({ c: 'restart' });
    if (hubSetting()) ($('host-list') as HTMLInputElement).checked = true;
    if (first) await this.startHosting($('host-game') as HTMLButtonElement, $('host-info'));
    else this.updateListing();
    this.updateOnline();
  }

  /** "Go offline": friends are told and disconnected, the listing and join code go; the match itself carries on. */
  private goOffline(): void {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || !this.peerHost) return;
    local.dropGuests('The host took the game offline');
    ($('host-list') as HTMLInputElement).checked = false;
    this.advertiser?.stop();
    this.advertiser = undefined;
    this.peerHost.close();
    this.peerHost = undefined;
    const btn = $('host-game') as HTMLButtonElement;
    btn.hidden = false;
    btn.disabled = false;
    btn.textContent = 'Host with code only (not listed)';
    $('host-info').hidden = true;
    $('host-public-status').textContent = 'Offline: only you and your bots.';
    this.hud.showMessage('Offline: friends were disconnected and the listing removed', 4);
    this.updateOnline();
  }

  /** The pause menu's Match section: the offline player and the Host game host run their match; on a dedicated server, its admin. */
  private makeHostPanel(dedicated = false): HostPanel {
    const t = this.opts.transport;
    const local = t instanceof LocalTransport ? t : null;
    // A dedicated server: by WebSocket, or a Host Service joined by code (its welcome says so).
    const net = t instanceof NetTransport || (dedicated && !local && t.sendCommand) ? (t as Required<Pick<typeof t, 'sendCommand'>>) : null;
    const panel = new HostPanel(
      {
        command: (cmd) => {
          if (local) {
            if (cmd.c === 'rotation' || cmd.c === 'skip') return this.rotationCommand(cmd);
            const error = local.host(cmd);
            if (error) panel.setStatus(error, true);
          } else net?.sendCommand({ t: 'host', cmd });
        },
        // The foot's Resume: as the Match tab's (it asks for the mouse back).
        resume: () => ($('resume') as HTMLButtonElement).click(),
        ...((local ? this.opts.hostable : net) && this.opts.mapPicker ? { changeMap: () => this.openMapPicker() } : {}),
        ...(net ? { login: (token: string) => net.sendCommand({ t: 'admin', token }) } : {}),
        // Match Setup's own tabs: offline and Host game (not MapMaker's Test, a playlist or a server's admin).
        ...(local && this.opts.hostable && !this.opts.chain && this.opts.setupPanel ? { setup: this.setupHook(this.opts.setupPanel) } : {}),
        // The map rotation: kept by this browser (not in a playlist, whose wins move it on), or by the server (when it has one).
        ...(this.opts.mapPicker && ((local && this.opts.hostable && this.opts.rotation && !this.opts.chain) || net) ? { rotation: { add: () => this.openMapPicker('rotation'), presets: ROTATION_PRESETS } } : {}),
      },
      net ? 'Admin' : 'Host',
    );
    panel.root.hidden = true;
    $(net ? 'pause-admin-slot' : 'pause-host-slot').append(panel.root);
    // Its foot (Resume, Apply) leads the pause menu's foot while the Host tab is open.
    $('pause-host-foot').prepend(panel.foot);
    panel.setMap(this.map);
    if (local) this.showRotation(panel);
    // The Host tab's Online block sits at the top of the panel's first column.
    const online = document.getElementById('pause-online-box');
    const tab = document.querySelector<HTMLElement>('#pause .pause-sec[data-sec="host"]');
    if (local && online && tab) panel.setLead(online, tab);
    return panel;
  }

  /** The Host tab's Match Setup: the match as a setup, its tabs, and a new match with an edited one (as Change map does, on this map). */
  private setupHook(panel: NonNullable<SessionOptions['setupPanel']>): NonNullable<ConstructorParameters<typeof HostPanel>[0]['setup']> {
    const live = () => {
      const t = this.opts.transport;
      return t instanceof LocalTransport ? (t.liveRules() ?? this.rules) : this.rules;
    };
    return {
      base: () => {
        const r = live();
        const s = this.hostState;
        return r && s && this.map && this.map.metadata.id === s.map ? setupOfMatch(r, s, s.map) : null;
      },
      panel: (setup, onChange) => (this.map && this.hostState ? panel({ setup, map: this.map, max: this.hostState.max, live: LIVE_IDS, onChange }) : null),
      restart: (setup) => {
        const t = this.opts.transport;
        const map = this.map;
        const s = this.hostState;
        if (!(t instanceof LocalTransport) || !map || !s || this.travel) return;
        const next = rulesFromSetup(setup, map, s.max);
        t.notice('Restarting the match with new settings…');
        this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: setup.skill, botSet: setup.botSet ?? null } };
        window.setTimeout(() => this.exit('travel'), 1200);
      },
    };
  }

  /** This browser's rotation, if it keeps one here (offline, Host game; not a playlist or MapMaker TEST). */
  private get ownRotation(): NonNullable<SessionOptions['rotation']> | null {
    return this.opts.transport instanceof LocalTransport && this.opts.hostable && !this.opts.chain ? (this.opts.rotation ?? null) : null;
  }

  /** The panel shows the rotation, and the match knows where it goes next (everyone's end-of-match scoreboard says so). */
  private showRotation(panel = this.hostPanel): void {
    const r = this.ownRotation;
    const t = this.opts.transport;
    if (!r || !(t instanceof LocalTransport)) return;
    const name = (id: string) => r.info(id)?.name ?? id;
    panel.setRotation({ ...r.list.state(name), vote: r.vote.get() });
    const up = r.list.peek();
    t.setUpNext(up ? { map: name(up.entry.map), mode: up.entry.mode } : null);
  }

  /** The host changed this browser's rotation (the list, shuffle), or skipped to its next map. */
  private rotationCommand(cmd: RotationCommand): void {
    const r = this.ownRotation;
    if (!r) return;
    if (cmd.c === 'skip') return void this.skipRotation();
    if (cmd.entries) {
      // Our suite only, each in a mode it plays (as a server checks it).
      const v = validateRotation(cmd.entries, r.info);
      if (cmd.entries.length && !v.entries.length) return this.hostPanel.setStatus(`None of those can be played: ${v.dropped.join('; ')}`, true);
      const s = this.hostState;
      r.list.set(v.entries, s ? { map: s.map, mode: s.mode } : null);
    }
    if (cmd.shuffle !== undefined) r.list.setShuffle(cmd.shuffle);
    if (cmd.vote !== undefined) r.vote.set(cmd.vote);
    this.hostPanel.setStatus('');
    this.showRotation();
  }

  /** Skip to next: the rotation's next map now (as Change map does). */
  private async skipRotation(): Promise<void> {
    const r = this.ownRotation;
    const up = r?.list.peek();
    if (!r || !up || this.travel) return;
    const map = await r.load(up.entry.map);
    if (this.closed || this.travel) return;
    if (!map) return this.hostPanel.setStatus(`${r.info(up.entry.map)?.name ?? up.entry.map} didn't load`, true);
    r.list.advance();
    this.changeMap(map, up.entry.mode);
  }

  /** This browser runs the match for you alone (offline: no friends hosted, not a playlist, not a server's). */
  private offlineOwn(): boolean {
    return !!this.ownRotation && !this.peerHost && !this.spectator;
  }

  /**
   * The post-match card's choices (P5, the experience review 7.2): offline, Play again · Next map · Edit a copy in
   * MapMaker · Menu (a Story match: Play again · Back to Story · Edit a copy); online, Ready (stay for what the host plays next) · Vote (while the vote is open) instead of
   * Play again and Next map, the host's rotation as before. Edit a copy shows for our maps and your own.
   */
  private afterActions(): AfterAction[] {
    const id = this.map?.metadata.id;
    const edit = id ? (this.opts.editMap?.kind(id) ?? null) : null;
    const vote = !!this.voteHud?.open;
    const name = this.map?.metadata.name ?? 'This map';
    const what: Record<AfterChoice['id'], { title: string; act: () => void }> = {
      'am-again': { title: `${name} again, the same mode and rules`, act: () => this.playAgain() },
      'am-next': { title: vote ? 'Vote on the next map' : this.hud.nextMap || 'The next map in this mode', act: () => (vote ? this.putCardAway() : void this.nextMapNow()) },
      'am-story': { title: "Back to the sector's missions", act: () => this.exit() },
      'am-ready': { title: this.hud.nextMap ? `Stay for the next match: ${this.hud.nextMap}` : 'Stay for the next match', act: () => this.putCardAway() },
      'am-vote': { title: 'Vote on the next map', act: () => this.putCardAway() },
      'am-edit': { title: edit === 'edit' ? 'Open your map in MapMaker' : `Open a copy of ${name} in MapMaker to make your own`, act: () => id && this.editPlayedMap(id) },
      'am-menu': { title: 'Leave for the main menu', act: () => this.exit() },
    };
    return afterChoices({ offline: this.offlineOwn(), vote, edit, story: !!this.opts.story, result: this.progress?.result }).map((c) => ({ ...c, ...what[c.id] }));
  }

  /** Ready / Vote: the card goes, the scoreboard (and the vote's cards) stay until the next match. */
  private putCardAway(): void {
    this.cardAway = true;
    this.cardHold = false;
    // The rotation's next match was ready and waiting for the card's choice: it goes now.
    if (this.travelWaiting && this.travel && !this.closed) this.exit('travel');
  }

  /** Play again: this map, this mode, the same rules and players (Host game friends would follow; offline only here). */
  private playAgain(): void {
    const map = this.map;
    const mode = this.rules?.mode;
    if (!map || !mode || this.closed) return;
    this.travel = null;
    this.cardHold = false;
    this.changeMap(map, mode, true);
  }

  /**
   * Next map: where the rotation goes (already loaded, or loading), else the next of our maps that plays this mode and
   * fits the people here (the vote's ballot order, after this one), else this map again.
   */
  private async nextMapNow(): Promise<void> {
    const r = this.ownRotation;
    if (!r || this.closed) return;
    this.cardHold = false;
    if (this.travel) return this.exit('travel');
    if (r.list.peek()) {
      if (this.rotating) return; // (rotateOn is loading it: its timer goes now that the card let go.)
      return void this.skipRotation();
    }
    const mode = this.rules?.mode;
    const here = this.map?.metadata.id;
    if (!mode || !here) return;
    const people = Math.max(1, (this.lastRoster ?? []).filter((p) => isPerson(p) && !p.sp).length);
    const next = nextPoolMap(r.pool(mode), here, people);
    const map = next ? await r.load(next) : null;
    if (this.closed || this.travel) return;
    this.changeMap(map ?? this.map!, mode);
  }

  /** Edit a copy in MapMaker (your own map: Edit): the match ends and MapMaker opens on it. */
  private editPlayedMap(id: string): void {
    this.opts.editMap?.open(id);
    this.exit();
  }

  /**
   * A match ended with nowhere else to go, the host's vote is on: two or three of our maps that fit the people here
   * (the rotation's next first; sim/mapVote.ts), and the match holds the scoreboard while everyone votes. False when
   * there's no vote to have (off, not this browser's match, fewer than two maps fit): the rotation goes on as before.
   * Nor after a Story stage with nobody hosted, played or watched: any of those maps leads out of Story, so the card
   * waits for your choice (the stage you only watched plays again).
   */
  private openVote(): boolean {
    if (this.opts.story && !this.peerHost) return false;
    const r = this.ownRotation;
    const t = this.opts.transport;
    if (!r || !(t instanceof LocalTransport) || !r.vote.get() || !this.rules || !this.map) return false;
    const people = Math.max(1, (this.lastRoster ?? []).filter(isPerson).length);
    const ahead = r.list.upcomingEntries().flatMap((e) => r.pool(e.mode).filter((c) => c.map === e.map));
    const options = pickVoteOptions({ rotation: ahead, suite: r.pool(this.rules.mode), current: this.map.metadata.id, people });
    if (options.length < 2) return false;
    t.openVote(options);
    return true;
  }

  /** The vote as the host sends it: the cards under the scoreboard, the mouse freed to pick; the winner, then (hosting) the travel. */
  private voteMessage(v: VoteState | null): void {
    const hud = this.voteHud;
    if (!hud) return;
    const was = hud.open;
    hud.update(v);
    if (v && !was) {
      // The mouse is free to pick a map (the menu stays away until Esc).
      this.votePause = false;
      if (document.pointerLockElement) document.exitPointerLock();
    }
    // The scoreboard's line: the vote while it's open, then where everyone goes.
    const lead = hud.leader();
    this.hud.nextMap = v && v.w === undefined ? 'Voting on the next map' : lead && v ? nextMapLine(lead.map, lead.mode) : this.hud.nextMap;
    if (v?.w !== undefined) void this.voteWon(v);
    this.updatePause();
  }

  /** This browser runs the match and the vote closed: everyone to the winner, with the host's settings (as the rotation goes). */
  private async voteWon(v: VoteState): Promise<void> {
    const r = this.ownRotation;
    const t = this.opts.transport;
    const won = v.o[v.w!];
    if (!r || !(t instanceof LocalTransport) || !won || this.travel || this.voteTravelling) return;
    this.voteTravelling = true;
    const t0 = performance.now();
    const map = await r.load(won.map);
    const s = this.hostState;
    const live = t.liveRules() ?? this.rules;
    const rules = live && withPending(live, s?.pending);
    this.voteTravelling = false;
    if (this.closed || this.travel || !s || !rules) return;
    if (!map) return void console.warn(`vote: ${won.map} didn't load; the match replays`);
    // A rotation map: the rotation carries on after it.
    r.list.moveTo(won);
    const next = rulesForTravel(rules, map, s.fill, won.mode, s.teamSize);
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : (s.botSet ?? null) } };
    this.showRotation();
    window.setTimeout(() => !this.closed && this.exit('travel'), Math.max(0, VOTE_RESULT_SECONDS * 1000 - (performance.now() - t0)));
  }

  /** An invite link to this match: its code, the hub and relay friends need, and your party (they join your side). */
  private inviteLink(code: string): string {
    const q = new URLSearchParams(location.search);
    const peer = q.get('peer');
    // Friends must use the same broker: carry the hub unless it's the site's built-in one.
    const hub = hubSetting() && hubSetting() !== builtHub() ? hubSetting() : null;
    return `${location.origin}${location.pathname}?join=${code}&party=${myParty()}${peer ? `&peer=${encodeURIComponent(peer)}` : ''}${hub ? `&hub=${encodeURIComponent(hub)}` : ''}${relayParams()}`;
  }

  /** Joined a friend's game by code: the Match tab's invite link, so you can bring more friends (they join your party). */
  private showInvite(): void {
    const box = document.getElementById('pause-invite');
    const code = this.opts.joinCode;
    if (!box) return;
    box.hidden = !code;
    if (!code) return box.replaceChildren();
    const link = this.inviteLink(code);
    const input = document.createElement('input');
    input.readOnly = true;
    input.value = link;
    input.id = 'pause-invite-link';
    const copy = document.createElement('button');
    copy.id = 'pause-invite-copy';
    copy.textContent = 'Copy invite link';
    copy.addEventListener('click', () => void navigator.clipboard?.writeText(link).then(() => this.hud.pickup('Invite link copied')));
    const head = document.createElement('div');
    head.className = 'host-code';
    head.innerHTML = `Invite friends · code <b>${code}</b>`;
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = "Friends who open your link join this match on your side (your party), taking bots' places; the party stays together into the next map.";
    box.replaceChildren(head, input, copy, hint);
  }

  /** A match ended with nowhere else to go: after the scoreboard, the rotation's next map (an empty rotation replays). */
  private rotating = false;
  private async rotateOn(): Promise<void> {
    const r = this.ownRotation;
    const t = this.opts.transport;
    let up = r?.list.peek();
    if (!r || !up || !(t instanceof LocalTransport) || this.travel || this.rotating) return;
    this.rotating = true;
    const t0 = performance.now();
    // Before the match starts itself over (the page hears of the end a little after the match).
    const wait = Math.max(1000, ((this.rules?.intermissionTicks ?? 300) / TICK_RATE) * 1000 - 1500);
    let map = await r.load(up.entry.map);
    // Past maps too small for the people here (the mode's player cap: MapMaker's, else the automatic one).
    const people = Math.max(1, (this.lastRoster ?? []).filter((p) => isPerson(p) && !p.sp).length);
    for (let tries = r.list.entries.length; map && tries > 1 && mapPlayerCaps(map, up.entry.mode).max < people; tries--) {
      r.list.advance();
      up = r.list.peek()!;
      map = await r.load(up.entry.map);
    }
    const s = this.hostState;
    // The next match: what plays now, with the rules the host saved for it.
    const live = t.liveRules() ?? this.rules;
    const rules = live && withPending(live, s?.pending);
    this.rotating = false;
    if (this.closed || this.travel || !s || !rules) return;
    if (!map) return void console.warn(`rotation: ${up.entry.map} didn't load; the match replays`);
    r.list.advance();
    const next = rulesForTravel(rules, map, s.fill, up.entry.mode, s.teamSize);
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : (s.botSet ?? null) } };
    this.showRotation();
    // (Offline, the post-match card's choice moves on instead: Next map goes there.)
    window.setTimeout(() => {
      if (this.closed) return;
      if (this.cardHold) this.travelWaiting = true;
      else this.exit('travel');
    }, Math.max(0, wait - (performance.now() - t0)));
  }

  /** Change map (or add one to the rotation): the front end's map cards (our suite only on servers, in Host game and for rotations). */
  private openMapPicker(purpose: 'change' | 'rotation' = 'change'): void {
    const s = this.hostState;
    if (!s || !this.opts.mapPicker || this.mapPicker) return;
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const close = () => {
      this.mapPicker?.remove();
      this.mapPicker = null;
    };
    this.mapPicker = this.opts.mapPicker({
      mode: s.mode,
      current: s.map,
      suiteOnly: !local || !!this.peerHost || purpose === 'rotation',
      ...(purpose === 'rotation' ? { title: 'Add to rotation' } : {}),
      onClose: close,
      onPick: (map, mode) => {
        close();
        if (purpose === 'rotation') this.addToRotation(map, mode);
        else this.changeMap(map, mode);
      },
    });
    $('pause').append(this.mapPicker);
  }

  /** The host picked a map for the end of the rotation (the whole list goes, as every rotation change does). */
  private addToRotation(map: MapDocument, mode: GameMode): void {
    const entry = { map: map.metadata.id, mode };
    const own = this.ownRotation;
    const now = own ? own.list.entries : (this.hostState?.rotation?.entries ?? []);
    const cmd: RotationCommand = { c: 'rotation', entries: [...now.map((e) => ({ map: e.map, mode: e.mode })), entry] };
    if (own) return this.rotationCommand(cmd);
    this.opts.transport.sendCommand?.({ t: 'host', cmd });
  }

  /**
   * The host picked a map. Dedicated server: ask it (it checks the map is ours
   * and sends everyone `travel`). In the browser: tell everyone, then restart
   * the match there with the same rules and players; Host game friends follow.
   */
  private changeMap(map: MapDocument, mode: GameMode, again = false): void {
    const s = this.hostState;
    const t = this.opts.transport;
    if (!s || this.travel) return;
    if (!(t instanceof LocalTransport)) {
      t.sendCommand?.({ t: 'host', cmd: { c: 'map', map: map.metadata.id, mode } });
      this.hostPanel.setStatus(`Changing map to ${map.metadata.name}…`);
      return;
    }
    const live = t.liveRules() ?? this.rules;
    if (!live) return;
    // A new match there: the rules the host saved for the next match go along. (`again`: this one once more, just as it was.)
    const next = again ? rulesForAgain(live, s.pending, s.fill) : rulesForTravel(withPending(live, s.pending), map, s.fill, mode, s.teamSize);
    t.notice(travelNotice(map.metadata.name, next.rules.mode));
    this.travel = { host: { map, rules: next.rules, fill: next.fill, skill: s.skill, botSet: s.mapBots ? null : (s.botSet ?? null) }, again };
    window.setTimeout(() => this.exit('travel'), 1200);
  }

  /** A dedicated server's LAN join addresses in the pause menu, to pass on to people on the same network. */
  private showLanAddresses(lan: readonly string[]): void {
    const info = $('host-info');
    info.hidden = false;
    info.replaceChildren();
    const head = document.createElement('div');
    head.className = 'host-code';
    head.textContent = 'LAN join address';
    info.append(head);
    for (const addr of lan) {
      const row = document.createElement('div');
      row.className = 'lan-address';
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = addr;
      const copy = document.createElement('button');
      copy.textContent = 'Copy';
      copy.addEventListener('click', () => void navigator.clipboard?.writeText(addr).then(() => this.hud.pickup('LAN address copied')));
      row.append(input, copy);
      info.append(row);
    }
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'People on your network: Online → LAN finds this server, or paste the address under Online → Server.';
    info.append(hint);
  }

  /**
   * Host game on a page opened at localhost: a hub on this computer knows its
   * network addresses, so offer the invite link at one of those instead.
   */
  private async lanInvite(info: HTMLElement, code: string, link: string): Promise<void> {
    const hub = hubAddress();
    if (!hub) return;
    try {
      const res = await fetch(`${hub.secure ? 'https' : 'http'}://${hub.host}:${hub.port}${hub.path}lobby/lan`, { cache: 'no-store', signal: AbortSignal.timeout(2500) });
      const body = res.ok ? ((await res.json()) as { addresses?: string[] }) : {};
      const ip = /^http:\/\/([\d.]+):/.exec(body.addresses?.[0] ?? '')?.[1];
      if (!ip || this.closed) return;
      const lanLink = link.replace(/^(\w+:\/\/)[^:/]+/, `$1${ip}`).replace(/([?&]hub=)[^&]*/, `$1${encodeURIComponent(`${ip}:${hub.port}`)}`);
      const row = document.createElement('div');
      row.className = 'lan-address';
      const input = document.createElement('input');
      input.readOnly = true;
      input.value = lanLink;
      const copy = document.createElement('button');
      copy.textContent = 'Copy LAN link';
      copy.addEventListener('click', () => void navigator.clipboard?.writeText(lanLink).then(() => this.hud.pickup(`LAN link for ${code} copied`)));
      row.append(input, copy);
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = 'Same network: this link uses your computer\'s network address (the game must be served there too, e.g. by the hub after pnpm build).';
      info.append(row, hint);
    } catch {
      // No hub here: the localhost warning above stands.
    }
  }

  /** Seconds in a row this browser's own match fell behind or rendered slowly (see noteIfSlow); -1 once noted. */
  private slowSeconds = 0;

  /**
   * A big match in this browser (offline, Host game) on a device that can't keep
   * up: after a few seconds of the match falling behind real time or frames
   * crawling, one quiet line says what helps. Nothing otherwise.
   */
  /** Show or hide the performance overlay (and remember it). */
  private setShowStats(on: boolean): void {
    this.showStats = on;
    savePerfOverlay(on);
    const box = document.getElementById('perf-overlay') as HTMLInputElement | null;
    if (box) box.checked = on;
  }

  private noteIfSlow(stats: Extract<ServerMessage, { t: 'stats' }>): void {
    // Not in a browser test's match: on CI's software-rendered page every match is "heavy", and the advice took the
    // announcer's line from the check reading it (ctf: "the announcer calls it").
    if (this.slowSeconds < 0 || !(this.opts.transport instanceof LocalTransport) || this.offlineOnly) return;
    const slow = !document.hidden && (stats.lateTicks > 12 || this.frameMs > 50);
    this.slowSeconds = slow ? this.slowSeconds + 1 : 0;
    if (this.slowSeconds < 5) return;
    this.slowSeconds = -1;
    const players = stats.humans + stats.bots;
    this.hud.showMessage(`This device is finding ${players} players heavy: fewer bots, or lower graphics in Options, will help.`, 6);
  }

  /** Set when a chain moves on (see Travel). */
  private travel: Travel | null = null;
  private dedicatedPanel = false;
  private lastRoster: RosterEntry[] | null = null;
  /** The roster's people other than you (whoever is idle too), for the host's kick and ban buttons and its question before a restart. */
  private peopleIn(players: readonly RosterEntry[]): { slot: number; name: string }[] {
    return players.filter((p) => isPerson(p) && p.slot !== this.slot).map((p) => ({ slot: p.slot, name: ownName(p) }));
  }

  /** The match's teams' IDs in order (team modes), for counting the people on each. */
  private teamIds: string[] | null = null;

  /** People on each team besides you, and your team (team modes; spectators are on none): the Host tab's teams read "You + 6 bots". */
  private teamPeople(players: readonly RosterEntry[]): { others: number[]; you: number | null } | null {
    const ids = this.teamIds;
    if (!ids) return null;
    const others = ids.map(() => 0);
    let you: number | null = null;
    for (const p of players) {
      const i = !isPerson(p) || p.sp || p.team === null ? -1 : ids.indexOf(p.team);
      if (i < 0) continue;
      if (p.slot === this.slot) you = i;
      else others[i]!++;
    }
    return { others, you };
  }

  /** A won co-op map in a local match: after a moment for the results, go on to the next map of the chain. The board's line that says so ('': it doesn't). */
  private chainOn(next: string | undefined): string {
    const local = this.opts.transport;
    if (!(local instanceof LocalTransport) || (!next && !this.opts.chain) || this.travel) return '';
    this.travel = { ...(next ? { id: next } : {}) };
    const wait = Math.max(1000, ((this.rules?.intermissionTicks ?? 300) / TICK_RATE) * 1000 - 600);
    window.setTimeout(() => {
      if (this.closed) return;
      this.travel!.carry = local.carry() ?? undefined;
      this.exit('travel');
    }, wait);
    return next ? 'On to the next map…' : 'On to the next mission…';
  }

  private advertiser?: LobbyAdvertiser;

  /** Start or stop listing the hosted match in the game browser, following the pause-menu checkbox. */
  private updateListing(): void {
    const box = $('host-list') as HTMLInputElement;
    const status = $('host-public-status');
    const local = this.opts.transport;
    const host = this.peerHost;
    if (!box.checked || !host?.code || !(local instanceof LocalTransport) || !this.listable) {
      this.advertiser?.stop();
      this.advertiser = undefined;
      status.textContent = !this.listable && this.map ? 'Not listed.' : box.checked ? 'Will be listed once you host (Go online, or Host with code).' : 'Friends only: share the code or link.';
      this.updateOnline();
      return;
    }
    if (this.advertiser) return;
    // Listed under your name: wait for the roster that says it (a match hosted from the start lists as it loads).
    if (!this.lastRoster) {
      status.textContent = 'Listing as the match starts…';
      return;
    }
    const me = this.hud.rosterName(this.slot);
    const show = () => (status.textContent = this.advertiser?.error ? `Not listed: ${this.advertiser.error}` : 'Listed: anyone can join from Online → Game browser.');
    this.advertiser = new LobbyAdvertiser(
      () => ({
        code: host.code,
        name: ($('host-name') as HTMLInputElement).value.trim() || `${me}'s game`,
        host: me,
        map: this.map?.metadata.name ?? 'Unknown map',
        ...(this.community && this.mapIdentity()
          ? { community: true, mapId: this.mapIdentity()!.mapId, versionId: this.mapIdentity()!.versionId, contentHash: this.mapIdentity()!.contentHash }
          : { mapId: this.map?.metadata.id }),
        mode: this.rules?.mode ?? 'core.deathmatch',
        players: 1 + local.guests,
        max: local.capacity,
        relay: this.relayOn,
        region: myRegion(),
      }),
      show,
      // The match knows its listing's name (a successor lists the match under it if this browser goes); the page keeps its secret.
      (id, secret) => local.setListing(id ? { name: ($('host-name') as HTMLInputElement).value.trim() || `${me}'s game`, id, secret } : null),
    );
    this.advertiser.start();
    this.listedSince ??= Date.now();
    window.addEventListener('pagehide', this.pageHideReport);
    show();
    this.updateOnline();
  }

  /** When this match was first listed (a community map's end-of-match report counts from then). */
  private listedSince?: number;
  private readonly pageHideReport = () => this.reportCommunityPlays(true);

  /**
   * A listed match on a community map ends (leaving, a map change, the tab closing): the host's report of who played
   * (signed-in players only) goes to the hub, which counts it toward Community Picks (docs/COMMUNITY_MAPS.md).
   */
  private reportCommunityPlays(closing = false): void {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const id = this.community ? this.mapIdentity() : null;
    const code = this.peerHost?.code;
    if (!local || !id || !code || this.listedSince === undefined || !this.map) return;
    const me = currentAccount();
    const map = this.map;
    const report = local.plays.report(code, id.contentHash, me ? { sub: me.sub, since: this.listedSince } : null);
    this.listedSince = undefined;
    void sendPlayReport(report, () => pickFile(id.contentHash, mapFileOf(local.startedMap), map), closing);
  }

  /**
   * Phase 4 of player profiles: this browser hosts a listed game and is signed in, so at the match's end it tells the
   * hub what it counted for every signed-in friend still in it (their account proven by their ticket): result, kills,
   * deaths and time in this match. The hub keeps a line only for accounts it gave a ticket for this game's code.
   */
  private vouchForFriends(ev: Extract<GameEvent, { e: 'round_end' }>): void {
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    const code = this.peerHost?.code;
    if (!local || !code || !currentAccount() || !this.careerTally) return;
    const now = Date.now();
    const roundFrom = now - (performance.now() - this.careerTally.startedAt);
    const lines = local.accountSlots().flatMap(({ slot, sub, from }) => {
      const s = this.scores.find((x) => x.s === slot);
      const seconds = Math.round((now - Math.max(from, roundFrom)) / 1000);
      if (!s || seconds < MATCH_MIN_SECONDS) return [];
      return [vouchLine(sub, matchResult(ev, slot, this.hud.team(slot)?.id ?? null), s.k, s.d, seconds)];
    });
    sendVouch({ code, mode: this.rules?.mode ?? 'core.deathmatch', lines });
  }

  /** What another player's card shows of `slot` (playerCard.ts): their scoreboard line and roster entry; null when they're gone. */
  private cardSubject(slot: number): PlayerCardSubject | null {
    const p = this.hud.rosterOf(slot);
    const row = this.hud.boardData(this.scores, this.slot, false).groups.flatMap((g) => g.rows).find((r) => r.slot === slot);
    if (!p || !row) return null;
    const you = slot === this.slot;
    const mine = you ? this.opts.career?.card() : undefined;
    const npc = CARD_NPC_LOOKS.find((l) => l.id === p.look);
    return {
      slot,
      name: p.aw ?? row.name,
      username: p.acct ? ownName(p) : null,
      kind: you ? 'you' : !isPerson(p) ? 'bot' : p.acct ? 'acct' : 'guest',
      character: mine?.character ?? npc?.name ?? cardLook(p.look).name,
      emblem: you ? (mine?.emblem ?? p.em ?? null) : (p.em ?? null),
      title: you ? (mine?.title ?? null) : (p.tt ?? null),
      cls: row.cls,
      kills: row.k,
      deaths: row.d,
      ...(mine ? { career: mine.career } : {}),
    };
  }

  /** Whether this device mutes whoever has `slot` (idle, they are still themselves). */
  private mutedSlot(slot: number): boolean {
    const p = this.hud.rosterOf(slot);
    return this.mutes.has(p && ownName(p));
  }

  /** The buttons on another person's card: Mute or Unmute their chat (this device), and Kick when you run the match. */
  private cardActions(p: PlayerCardSubject): PlayerCardAction[] {
    if (p.kind !== 'acct' && p.kind !== 'guest') return [];
    const entry = this.hud.rosterOf(p.slot);
    if (!entry) return [];
    const name = ownName(entry);
    const muted = this.mutes.has(name);
    const out: PlayerCardAction[] = [
      {
        id: 'plc-mute',
        label: muted ? 'Unmute' : 'Mute chat',
        title: muted ? `Show ${name}'s chat and quick messages again` : `Hide ${name}'s chat and quick messages (remembered on this device; they aren't told)`,
        on: muted,
        act: () => {
          this.mutes.toggle(name);
          this.drawPause(true);
        },
      },
    ];
    if (this.hostPanel.controlling)
      out.push({
        id: 'plc-kick',
        label: 'Kick',
        title: `Remove ${name} from the match (they may rejoin)`,
        danger: true,
        act: () => {
          if (this.hostPanel.kick(p.slot)) this.playerCard?.close();
        },
      });
    return out;
  }

  exit(reason?: string, how?: 'lost' | 'rejected'): void {
    if (this.closed) return;
    this.closed = true;
    // Your prediction's physics stops watching for prop shapes first (M01d): the watcher kept every match's physics, its
    // colliders and its Rapier world, for the page's life. A no-op if no map loaded (and this runs once).
    this.detachShots?.();
    this.detachShots = null;
    // A recording running when the match ends is saved, not lost.
    this.stopRecording();
    // (And the passes a comparison left out are back before anything of the scene goes.)
    this.comparing?.stop();
    perfProbe.use('overlay', false);
    this.reportCommunityPlays();
    window.removeEventListener('pagehide', this.pageHideReport);
    this.advertiser?.stop();
    const local = this.opts.transport instanceof LocalTransport ? this.opts.transport : null;
    if (reason === 'travel' && this.travel && this.peerHost && local) {
      // Host game: friends get `travel` and rejoin the same code, which the next match takes over.
      local.travelGuests(this.travel.host?.map.metadata.name ?? this.travel.id ?? 'the next map');
      const listed = ($('host-list') as HTMLInputElement).checked;
      this.travel.hosting = { peer: this.peerHost, ...(listed ? { listing: ($('host-name') as HTMLInputElement).value } : {}) };
    } else if (this.peerHost && local?.guests) {
      // Friends are told we're leaving (bye) before the join code goes, which closes their links.
      local.sayGoodbye();
      const peer = this.peerHost;
      window.setTimeout(() => peer.close(), 1500);
    } else this.peerHost?.close();
    // The standings as they were (before the HUD goes), for a screen after the match (the host left).
    const end: SessionEnd | undefined = this.welcomed && this.welcomeMap && this.rules ? { board: this.hud.boardData(this.scores, this.slot, true), map: this.welcomeMap, rules: this.rules, fill: Math.max(2, this.lastRoster?.length ?? 2), onFoot: { thirdPerson: this.thirdPerson, left: this.shoulder.left } } : undefined;
    this.hostPanel.remove();
    // The pause menu's Loadout… panel is a page element whose picks' handlers hold this match: emptied as it ends.
    this.closeLoadout();
    this.captions.dispose();
    this.noticedCue.dispose();
    this.playerCard?.dispose();
    this.wheel.dispose();
    this.orderWheel.dispose();
    this.chatWheel.dispose();
    this.pingWheel.dispose();
    this.hideRecap();
    this.chatBox.dispose();
    this.opts.rangeHeld?.(this.view.heldWeapon);
    this.picker?.dispose();
    this.picker = null;
    this.touch?.dispose();
    this.mapPicker?.remove();
    document.getElementById('online-confirm')?.remove();
    document.getElementById('leave-confirm')?.remove();
    $('pause-scores').replaceChildren();
    if (document.pointerLockElement) document.exitPointerLock();
    this.opts.transport.close();
    this.abort.abort();
    this.input.dispose();
    this.held.dispose();
    this.dropCouch();
    this.activeSound.stop();
    this.engineSound.stop();
    this.ambience?.stop();
    this.mapSounds?.stop();
    this.opts.audio.roomEcho = null;
    this.opts.audio.setUnder(false);
    this.opts.audio.stopAll();
    for (const o of this.others) o.setModeHud(null);
    this.modeHud?.dispose();
    this.forts?.dispose();
    this.rouletteHud?.dispose();
    this.awardsHud?.dispose();
    this.progressScreen?.dispose();
    this.progressScreen = null;
    this.voteHud?.dispose();
    this.voteHud = null;
    this.coach?.dispose();
    this.keyCard?.hud.dispose();
    this.keyCard = null;
    this.botDebug?.dispose();
    this.botDebug = null;
    document.getElementById('pause-skip-tutorial')?.remove();
    this.hud.hide();
    // (What the HUD watches on the page let go with the match: M01f.)
    this.hud.leaveMatch();
    // "Click to fight" is this session's own, in the page's #hud: it goes with the match (HUD-CUE-DIVS).
    this.fightHint?.remove();
    this.fightHint = null;
    $('pause').hidden = true;
    this.view.dispose();
    this.dropTestHooks();
    // Last, and once: the prediction world (M01d). Nothing reads it after this: frame() and onMessage return once
    // closed, the session's timers check `closed` or go through exit(), its listeners went with the abort signal and the
    // map's states were disposed above (FortsClient's colliders before this). A turn later, after a frame still running.
    const world = this.predictWorld;
    this.predictWorld = null;
    if (world) setTimeout(() => world.free(), 0);
    // The scoreboards' rows stay in the page (#scoreboard, the pause menu's Match tab) until the next match draws its
    // own, and their click listeners reach this session: the whole ended match stayed in memory under MapMaker (about
    // 290 MB on Iron Maw, docs/PERF_EDITOR_IDLE_2026-11-24.md). Emptied as the match goes.
    for (const id of ['scoreboard', 'pause-scores']) document.getElementById(id)?.replaceChildren();
    this.opts.onExit(reason, this.travel ?? undefined, how ?? (this.rejected ? 'rejected' : undefined), end);
  }

  /**
   * The page's automation hooks (`window.__cs`, `__tips`, `__tutorial`, `__keyCard`, `__rangePicker`) hold this session: its view, scene, HUD and
   * everything they reach. Left in place after the match they kept the whole match alive under MapMaker (Iron Maw
   * with 15 bots: about 220 MB of script memory and a disposed scene per Test; the memory probe, fix 3c).
   */
  private dropTestHooks(): void {
    const w = window as unknown as Record<string, { view?: unknown; map?: unknown } | undefined>;
    // What a test may still read once the match has gone (the end-of-match board's "Next map", the map it was), and
    // nothing that reaches the session. The readers a test polls keep their shape, answering "no match": a page
    // dropped and rejoining (a reconnect, the next map) is between two sessions, and a poll such as
    // `__cs.phase() === 'playing'` must keep waiting for the next one's hooks, not throw ("phase is not a function").
    if (w.__cs?.view === this.view) w.__cs = { ended: true, map: w.__cs.map, slot: this.slot, hud: { nextMap: this.hud.nextMap }, ...endedReaders() } as { map?: unknown };
    if (this.tips) delete w.__tips;
    if (this.tutorial) delete w.__tutorial;
    // (M01c: these two held the match after it too: the key card's reader in a new player's first matches, the range
    // picker's in tests. Each only while it is still this session's: a newer session's stays.)
    if (this.keyCardHook && (w.__keyCard as unknown) === this.keyCardHook) delete w.__keyCard;
    if (this.rangePickerHook && (w.__rangePicker as unknown) === this.rangePickerHook) delete w.__rangePicker;
  }

  /** The map as the welcome brought it (before this page added anything to it), for hosting the match again. */
  private welcomeMap: MapDocument | null = null;

  /**
   * The newest snapshot's reconciliation of the local player, waiting for the next frame (reconcileLocal): a burst of
   * snapshots replays the pending inputs once, not once each (2-10 ms net spikes; PERF_STJOHNS_2026-11-14). The
   * colliders it replays against (doors, crates, vehicles) are already as that snapshot left them.
   */
  private toReconcile: Parameters<LocalPlayer['reconcile']> | null = null;
  /** The end-of-match board is built for this round (Hud.prewarmScoreboard). */
  private boardWarm = false;

  /** Reconcile the local player with the newest snapshot, if one is waiting (the frame's start; before other messages). */
  private reconcileLocal(): void {
    const r = this.toReconcile;
    if (!r) return;
    this.toReconcile = null;
    this.local?.reconcile(...r);
  }

  private onMessage(msg: ServerMessage): void {
    if (this.closed) return;
    // Anything but a snapshot sees the local player as the snapshots so far left it.
    if (msg.t !== 'snapshot') this.reconcileLocal();
    switch (msg.t) {
      case 'welcome': {
        this.welcomed = true;
        // (The start's stage line is done: what the loading screen waits for next says so itself.)
        this.hud.setLoadingDetail('');
        this.welcomeMap = msg.map;
        // A host whose page is older than this one: this page leaves before it plays (rejoinPolicy.ts). A match on this page is its own host.
        const older = this.opts.transport instanceof LocalTransport ? null : welcomeRefusal(msg);
        if (older) return this.exit(older);
        // The track's ambient NPC cars join the map's own mounts, as on the server.
        // (The map as played: its structures' ground cuts come with it.)
        const loaded = loadMap(withTrackVehicles(msg.map), undefined, { played: true });
        if (!loaded.ok) {
          // What this page doesn't know goes to the console; the menu says it plainly (rejoinPolicy.ts).
          const why = badMapExit(loaded.issues);
          console.warn(why);
          this.exit(why);
          return;
        }
        this.slot = msg.slot;
        this.hud.self = msg.slot;
        if (this.markers.ally !== 'team') this.hud.partyColor = this.markers.ally;
        this.rules = msg.rules;
        // Crash reports name a suite map by its ID, any other map only as "custom" (crashReport.ts).
        Object.assign(crashContext, { map: inSuite(loaded.map.metadata.id) ? loaded.map.metadata.id : 'custom', mode: msg.rules.mode });
        // Grenades wear the weapon set's looks (the Military frag, the Sci-fi smoke canister) before the map's pickups are drawn.
        this.view.setWeaponSetLook(weaponSetInPlay(msg.rules, loaded.map)?.id);
        // The match's weather (the host's choice, else the map's), fixed while it plays.
        this.applyWeather(msg.rules, loaded.map);
        this.canSpectate = msg.spectate === 1;
        this.knowsShoulder = msg.sh === 1;
        this.drawSpectateButton();
        this.freeBounds = freeCamBounds(loaded.map);
        if (msg.lan?.length) this.showLanAddresses(msg.lan);
        // A Host Service joined by code has an admin login, as a dedicated server does.
        if (msg.dedicated && !(this.opts.transport instanceof NetTransport) && !(this.opts.transport instanceof LocalTransport) && !this.dedicatedPanel) {
          this.dedicatedPanel = true;
          this.hostPanel.remove();
          this.hostPanel = this.makeHostPanel(true);
          if (this.lastRoster) this.hostPanel.setPeople(this.peopleIn(this.lastRoster), this.teamPeople(this.lastRoster));
        }
        // Options → Accessibility → Colour vision: the teams' colours as this player sees them (colourVision.ts).
        const teams = hasSides(msg.rules) ? visionTeams(matchTeams(loaded.map, msg.rules)) : null;
        this.teamIds = teams?.map((t) => t.id) ?? null;
        // Teams playing as one of the owner's identities wear its emblem as their symbol, its tag where space is tight.
        setTeamEmblems(teams ? msg.rules.teamEmblems : null);
        this.hud.setTeams(teams);
        this.canSwitchTeam = msg.ts === 1 && (teams?.length ?? 0) > 1;
        // Text chat when the host relays it; team modes have a team channel.
        this.chatHost = msg.ch === 1 && !!this.opts.transport.sendChat;
        this.chatBox.teams = (teams?.length ?? 0) > 1;
        this.hud.switchTeam.pending = -1;
        this.teamsLocked = false;
        this.drawTeamButton();
        this.hud.setBoardMode(turnedOn(msg.rules) ? 'turned' : msg.rules.mode);
        this.hud.setModeLabel(modeTitle(msg.rules));
        for (const h of [this.hud, ...this.others.map((o) => o.seat.hud)]) h.waitLabel = waitLabelOf(msg.rules.mode);
        this.view.keepBodies = waveEnemies(msg.rules) !== null;
        // Classes: the class screen opens as you join (and whenever you're down).
        this.classesOn = classesInPlay(msg.rules);
        this.input.classCount = this.classesOn ? CLASS_IDS.length : 0;
        this.input.classMenu = this.classesOn;
        // Your favourite class (Profile) is picked for you as you join; the class screen stays open to change it.
        const fav = this.classesOn ? CLASS_IDS.indexOf(this.opts.career?.favClass() as (typeof CLASS_IDS)[number]) : -1;
        if (fav >= 0 && !this.myClass) {
          this.input.chooseClass(fav);
          this.input.classMenu = true;
        }
        this.hud.setMapName(loaded.map.metadata.name);
        // The loading screen's card, and the line the countdown will show under its number.
        const modeName = msg.rules.mode === 'core.coop' ? 'Co-op Mission' : matchName(msg.rules);
        this.hud.setLoadingCard({ name: loaded.map.metadata.name, mode: modeName, picture: this.opts.mapPicture?.(loaded.map.metadata.id) ?? loaded.map.metadata.thumbnail ?? null });
        this.hud.setLoadingProgress(0.25);
        this.hud.setCountdownInfo(`${loaded.map.metadata.name} · ${modeName}`, matchGoal(msg.rules));
        this.sfx.myTeam = () => this.hud.team(this.slot)?.id ?? null;
        // The announcer: a new match's counts, and what it asks of the match.
        this.sfx.resetAnnouncers();
        this.sfx.lookOf = (slot) => this.looks.get(slot);
        this.sfx.myPos = () => this.local?.state.pos;
        this.sfx.myHead = () => (this.local?.alive ? this.local.eye : undefined);
        this.sfx.topScorer = () => topScorer(this.scores, this.slot);
        this.leadScore = 0;
        this.sfx.wonWith = () => this.leadScore;
        this.sfx.healthOf = (slot) => this.hp.get(slot) ?? null;
        // (The attacking team this round, by the snapshot: the sides swap at half, and in Breakthrough's second round.)
        this.sfx.attackers = () => (msg.rules.mode === 'core.bomb' || msg.rules.mode === 'core.breakthrough' ? (this.modeHud?.attackTeam ?? this.teamIds?.[0] ?? null) : null);
        this.hud.minimap.setMap(loaded.map);
        this.minimapMap = loaded.map;
        for (const o of this.others) o.seat.hud.minimap.setMap(loaded.map);
        void this.opts.portrait?.then((src) => this.portraitLook === null && this.putPortrait(src), () => undefined);
        const geometry = buildMapGeometry(loaded.map);
        // Breakable walls from the geometry just built (sim/breakWalls.ts: the view, the prediction bodies and the effects read them).
        cachedWallSections(loaded.map, geometry);
        this.map = loaded.map;
        this.hostPanel.setMap(loaded.map);
        // The map's ambience bed and, with vehicles on it, their engines: loaded for this match only (content/sounds.json `lazy`).
        // The match's day cycle (map/dayCycle.ts: the host's, else the map's): the view builds the map ready to move.
        // Every map cycles over 24 min by default; browser tests (`?test=1`) and automated runs (perf, screenshot tools)
        // pin that default, so their pictures and timings don't drift: a length the map or the host names (`&daycycle=N`)
        // still cycles (docs/LOOK.md, "Day cycle").
        {
          const sky = resolveBackdrop(loaded.map).sky;
          const minutes = matchDayCycle(msg.rules, loaded.map, sky, this.pinDayCycle);
          const start = cycleStartHours(loaded.map, sky);
          this.dayStart = minutes > 0 && start !== null ? start : null;
          this.view.setDayCycle(this.dayStart !== null ? { start: this.dayStart, minutes } : null);
        }
        this.ambience?.stop();
        // Under a day cycle the bed is the one for the clock's hour (crickets after dark; updateDayCycle swaps it).
        this.ambienceDark = this.dayStart !== null ? cricketsAt(this.dayStart) : null;
        this.ambience = new AmbienceBed(this.opts.audio, this.dayStart !== null ? { ...loaded.map, timeOfDay: this.dayStart } : loaded.map);
        this.mapSounds?.stop();
        this.mapSounds = new MapSounds(this.opts.audio, loaded.map);
        this.rooms.clear();
        this.surroundings.clear(resolveBackdrop(loaded.map).scenery);
        this.listenerRoom.reset();
        for (const r of this.seatRooms) r.reset();
        if (typeof this.opts.audio.want === 'function') {
          // The outdoor bed and the map's indoor bed (Interiors), loaded for this match only.
          this.opts.audio.want(this.ambience.ids);
          this.opts.audio.want(this.mapSounds.ids);
          // (Both of the cycle's beds, the day's and the night's, load with the match.)
          if (this.dayStart !== null) for (const h of [0, 12]) {
            const id = new AmbienceBed(this.opts.audio, { ...loaded.map, timeOfDay: h }).id;
            if (id) this.opts.audio.want([id]);
          }
          if (loaded.map.entities.some((e) => e.kind === 'mount')) this.opts.audio.want(ENGINE_SOUNDS);
          this.opts.audio.want(doorSoundIds(loaded.map));
        }
        // The characters' files first, from here (the map asks for its props and every gun as it builds): prepareMatch.
        // The match's own guns (what everyone starts with, the set's, the pickups') go with the map's props, ahead of
        // the rest (buildMap warms every gun in the game after them): a bot whose gun was still waiting stood unarmed.
        this.view.loadOrder.hold(MATCH_CHARACTERS_FIRST_MS);
        // The structures in view of a spawn before the guns (spawnView.ts).
        this.view.askSpawnStructures(loaded.map);
        {
          const set = weaponSetInPlay(msg.rules, loaded.map);
          const ids = new Set([...(set ? setSpawnWeapons(set, msg.rules) : msg.rules.startingWeapons), ...(set ? (setWeaponsInPlay(set, msg.rules) ?? []) : [])]);
          for (const e of loaded.map.entities) {
            if (e.kind !== 'pickup') continue;
            const fx = getItem(e.item)?.effect;
            const pool = setPickupPool(set, e, !!msg.rules.mixPickups);
            if (fx?.kind === 'weapon' && !pool) ids.add(fx.weapon);
            for (const item of pool ?? []) if (item.effect.kind === 'weapon') ids.add(item.effect.weapon);
          }
          for (const id of ids) void this.view.models.load(getWeapon(id).view.model, true).catch(() => undefined);
        }
        // Pickups the match deals are drawn once the host has said what they hold (its first snapshot).
        this.pickupItems = null;
        this.view.pickupsDealt = dealtPickups(loaded.map, msg.rules);
        // A lean range warms the effects a weapon, an impact or a pickup plays, not a match's moments (fxMap.ts rangeEffects).
        if (this.opts.range && perfOn('rangelean')) this.view.effectsWanted = rangeEffects(loaded.map);
        // (The couch's views, for the view budget's terrain step: sitCouch lays them out after.)
        this.view.buildMap(loaded.map, geometry, this.opts.transport.addSeat ? couchSeats() : 1);
        // Prize bubbles: the ones you found already aren't drawn for you (career finds, careerStats.ts).
        {
          const found = new Set(this.opts.career?.finds?.() ?? []);
          for (const k of found) this.view.scenario.prizeFound(k);
          this.prizes = this.opts.career?.find ? loaded.map.entities.flatMap((e) => (e.kind === 'prize' && e.unlock && !found.has(e.unlock) ? [{ at: e.position, key: e.unlock }] : [])) : [];
          this.matchFinds = [];
        }
        if (msg.rules.mode === 'core.lastman') this.modeHud = new ModeHud(this.hud, this.view, loaded.map, [], msg.rules.mode, () => this.slot, null, () => this.rules?.scoreLimit ?? 0);
        else if (teams && (turnedOn(msg.rules) || msg.rules.mode === 'core.ctf' || msg.rules.mode === 'core.forts' || msg.rules.mode === 'core.koth' || msg.rules.mode === 'core.elim' || msg.rules.mode === 'core.bomb' || msg.rules.mode === 'core.hostage' || msg.rules.mode === 'core.breakthrough')) this.modeHud = new ModeHud(this.hud, this.view, loaded.map, teams, msg.rules.mode, () => this.slot);
        if (this.modeHud) {
          this.modeHud.onHillHeld = (ours) => this.sfx.hillHeld(ours);
          this.modeHud.onHillContested = () => this.sfx.hillContested();
        }
        for (const o of this.others) o.setModeHud(this.modeHud?.forSeat(o.seat.hud, () => o.slot) ?? null);
        // The end-of-match awards and the revenge and nemesis callouts (every mode: awardsHud.ts).
        this.awardsHud?.dispose();
        this.hud.localSlots = () => [this.slot, ...this.others.map((o) => o.slot)].filter((s) => s >= 0);
        this.awardsHud = new AwardsHud(this.hud, () => this.slot, () => this.squadHud.current?.id ?? null, () => [this.slot, ...this.others.map((o) => o.slot)].filter((s) => s >= 0), this.opts.portraitOf);
        this.progressScreen?.dispose();
        this.progressScreen = this.opts.career ? new ProgressScreen(document.getElementById('hud') ?? document.body, this.opts.portraitOf) : null;
        this.progress = null;
        this.lastWaves = null;
        // Your career's count of this match and your profile card (a few counters; the card is drawn only with the board).
        if (this.opts.career && !this.careerTally) {
          const career = this.opts.career;
          this.careerTally = new CareerTally(() => this.slot, (a, b) => (this.allied ? b >= NPC_ID_BASE : !(this.hud.team(a) && this.hud.team(a)?.id === this.hud.team(b)?.id)), performance.now());
          const card = new ProfileCard();
          this.hud.setProfileCard({ el: card.el, refresh: this.ownCard(card, () => career.card()) });
        }
        // Other players' cards: click a row on the pause menu's board or the end-of-match board (playerCard.ts).
        this.playerCard ??= new PlayerCardView(this.opts.portraitOf, loadCard);
        // A person's card: Mute (this device), and Kick for whoever runs the match (the Players card's kick).
        this.playerCard.actions = (p) => this.cardActions(p);
        this.hud.isMuted = (name) => this.mutes.has(name);
        this.hud.onPlayerCard = (slot, row) => {
          const p = this.cardSubject(slot);
          const look = this.hud.rosterOf(slot)?.look;
          if (p && look) this.playerCard?.show(p, look, row);
        };
        // Between matches: the vote on the next map (hosts that have one send it; mapVoteHud.ts).
        this.voteHud?.dispose();
        this.voteHud = new MapVoteHud((i) => this.opts.transport.sendVote?.(i), (id) => this.opts.mapPicture?.(id) ?? null);
        this.showInvite();
        // The pose check's reports (poseCheck.ts) name the player, the match and whether the spectator camera follows them.
        this.view.fightersSeen = () => this.fightersSeen();
        this.view.poseCheckName = (slot) => this.hud.name(slot);
        this.view.poseCheckWatched = () => (this.outOfPlay && !this.specCam.free ? this.specCam.following : -1);
        this.view.poseCheckCamera = () => (!this.outOfPlay ? (this.thirdPerson ? 'third person' : 'first person') : this.specCam.free ? 'free camera' : this.specCam.killCam() ? 'kill cam' : 'following');
        this.view.poseCheckMatch = `${loaded.map.metadata.name}, ${msg.rules.mode}`;
        if (rouletteOn(msg.rules)) {
          // Roulette: its HUD, outlines in the team's colour (its Teams variant) and a jackpot's glow, warmed up at loading.
          this.rouletteHud = new RouletteHud(this.hud, this.input, loaded.map, () => this.rules, () => this.slot, this.opts.portraitOf);
          this.view.auraWarm = true;
          this.view.auraOf = (slot) => {
            const outline = this.rules?.teamOutlines ? (this.hud.team(slot)?.plate ?? null) : null;
            const glow = this.rlJackpot.has(slot) ? '#ffc93c' : null;
            return outline || glow ? { outline, glow } : null;
          };
        }
        // Lunar: floaty ragdolls (the effects world falls as slowly as the match).
        if (msg.rules.lunar) this.view.setEffectsGravity(matchPhysics(msg.rules, loaded.map).gravity);
        this.sfx.setMap(loaded.map);
        this.sfx.joined();
        const physics = new PhysicsWorld(geometry, mapTerrainMesh(loaded.map), environmentShapes(loaded.map));
        this.local = new LocalPlayer(physics);
        this.held.drop();
        // (Whoever was on their way in sits down with everyone, or presses A again.)
        this.couchJoining = false;
        this.dropCouch();
        // Your shots' prediction tests props by their real shape as the host does, model by model as they load
        // (game/propShotMeshes.ts); the last map's go.
        this.detachShots?.();
        this.detachShots = attachPropShots(physics, loaded.map);
        // (Walls that hide a pool keep its mirror from being drawn: waterSight.ts.)
        this.view.scenario.liquids.world = physics;
        this.local.pads = mapPads(loaded.map.entities, msg.rules.lunar ? LUNAR_PAD_BOOST : 1);
        this.local.ladders = mapLadders(loaded.map.entities);
        this.local.ziplines = mapZiplines(loaded.map.entities);
        this.local.team = () => this.hud.team(this.slot)?.id ?? (this.rules?.mode === 'core.coop' ? 'players' : null);
        this.local.look = () => this.looks.get(this.slot);
        this.local.scale = this.sizeOf(this.slot);
        this.local.gravity = matchPhysics(msg.rules, loaded.map).gravity;
        this.local.rules = { ...(msg.rules.ballistics ? { ballistics: msg.rules.ballistics } : {}) };
        this.local.combat = combatRulesOf(msg.rules, loaded.map);
        this.local.liquids = mapLiquids(loaded.map.entities, loaded.map.terrain, loaded.map.paths);
        this.local.gravityZones = mapGravityZones(loaded.map.entities);
        this.local.portals = mapPortals(loaded.map.entities);
        // Spawns, portals, jump pads and ziplines read off everyone's movement, for their effects (content/vfx.json map.gameplay).
        this.fxWatch = new GameplayFxWatch(this.local.pads, this.local.portals, (key, at) => {
          this.view.playGameplayFx(key, at);
          this.sfx.gameplayMoment(key, at);
        });
        this.scenario = new ScenarioState(loaded.map, physics);
        this.scenario.onDoorShuts = (i) => void (document.hidden || this.sfx.door(i, 'close'));
        if (this.scenario.movers.defs.length) this.local.platforms = this.scenario;
        if (this.scenario.barrelIds.length && perfOn('barrelgive')) this.local.barrels = new BarrelGive(this.scenario, physics);
        this.barrelLead = new BarrelLead();
        if (this.local.portals.length) this.local.portalOn = this.scenario.portalOn;
        this.mounts = new MountState(loaded.map, physics);
        this.covers = new CoverState(this.view.scene, physics, (at, what) => {
          if (what === 'foam' || what === 'set') this.sfx.foam(what, at);
          if (what === 'cover') this.view.debris(at, '#b39b6b', 0.7);
          else if (what === 'foam') this.view.debris(at, FOAM_COLOR, 0.7, 16, 0.7);
          else if (what === 'crumbs') this.view.debris(at, FOAM_COLOR, 0.25, 3, 0.4);
        }, this.view.models);
        // (The cannon lies on this map: whoever shoots it, the first wall is ready to be drawn.)
        if (loaded.map.entities.some((e) => e.kind === 'pickup' && e.item === 'core.weapon_barrier_foam')) this.covers.warmFoam();
        this.ammoBoxes = new AmmoBoxState(this.view.scene, physics, this.view.models);
        this.ice = new IceBlocks(this.view.scene, physics, (at, size) => this.view.debris(at, '#d6f1ff', size, 12, 0.8));
        // The last map's Forts client goes with its world (M01e): disposed once (its pieces' and barrier's colliders come
        // off that world, still live until the turn after this welcome), so no mode but Forts keeps one.
        this.forts?.dispose();
        this.forts = null;
        if (teams && msg.rules.mode === 'core.forts') this.forts = new FortsClient(this.view, physics, loaded.map, teams, () => this.hud.team(this.slot)?.id ?? null, this.opts.audio);
        this.scenario.apply(msg.sc);
        this.hud.show();
        this.nameNpcs(this.hud);
        this.couchInfo = { teams, mode: matchName(msg.rules), map: loaded.map.metadata.name };
        this.sitCouch();
        // The last map's prediction world, now that nothing points at it (M01d): your local player, the couch seats and
        // the map's states were all made again on this one above. Freed a turn later, after any frame still running.
        const lastWorld = this.predictWorld;
        this.predictWorld = physics;
        if (lastWorld && lastWorld !== physics) setTimeout(() => lastWorld.free(), 0);
        this.updatePause();
        // Hosting since before the match had loaded (Host this map, a handoff, a map change): list it now that it can be.
        if (this.peerHost) this.updateListing();
        this.updateOnline();
        (window as unknown as { __cs: unknown }).__cs = { slot: this.slot, hud: this.hud, touch: () => this.touch, renderer: this.opts.rendererKind, local: this.local, view: this.view, input: this.input, wheel: this.wheel, orderWheel: this.orderWheel, squad: () => ({ led: this.squadLed, order: this.squadOrder, hud: this.squadHud.current }), mode: this.modeHud, transport: this.opts.transport, ownRounds: this.ownRounds, eventFx: this.eventFx, mounts: this.mounts, forts: this.forts, phase: () => this.phase, serverStats: () => this.serverStats, rideView: () => this.rideView, host: () => this.hostState, rules: () => this.rules, roulette: () => this.rouletteHud?.debug(), awards: () => this.awardsHud?.debug(), vote: () => this.voteHud?.debug() ?? null, showAwards: (aw: MatchAward[]) => this.awardsHud?.show(aw), heavyOverlay: () => this.hud.heavyOverlay(), lowHealth: () => ({ level: this.lowHealth.level, edge: this.hud.lowHealthOverlay().opacity, hold: this.holdUse ? { kind: this.holdUse.kind, done: this.holdUse.done, total: this.holdUse.total } : null }), rouletteGlow: () => this.rouletteHud?.glowOverlay() ?? null, rouletteHold: (on: boolean) => void (this.rouletteHud && (this.rouletteHud.hold = on)), jackpotGlow: () => this.testJackpot(), timeLeft: () => this.timeLeft, drawn: () => this.drawnPos, map: loaded.map.metadata.id, spec: () => this.specState(), spectate: (on: boolean) => this.setSpectating(on), thirdPerson: () => this.thirdPerson, shoulder: () => ({ left: this.shoulder.left, at: this.local?.shoulder, known: this.knowsShoulder }), tpAim: () => this.tpAim, viewTick: () => this.interp.renderTick(), lifeKills: this.lifeKills, damageNumbers: this.damageNumbers, spray: this.spray, career: () => this.careerTally, scope: () => ({ scoped: this.scopedNow, zoom: this.zoomLevel, fov: this.fov, breath: { ...this.scopeHold.breath }, eyeBox: { ...this.scopeHold.eyeBox }, glints: this.view.glints.shown }), roster: () => this.lastRoster, loadout: (id: string) => this.openLoadout(id), captions: () => this.captions.debug(), captionsHud: this.captions, chatBox: this.chatBox, mutes: this.mutes, chatHeard: () => this.chatHeard, scores: () => this.scores, sfx: this.sfx, pings: () => this.pings.list, interiors: () => ({ inside: this.listenerRoom.inside, level: this.listenerRoom.level, size: this.listenerRoom.size, beds: this.ambience?.ids ?? [], outdoor: this.ambience?.outdoorGain ?? 0, indoor: this.ambience?.indoorGain ?? 0, indoorPlaying: !!this.ambience?.indoorPlaying }), mapSounds: () => this.mapSounds, roomEar: (at: Vec3 | null) => void (this.roomEar = at), noticed: () => this.noticedCue.debug(), noticedTest: (e: NoticedEntry[] | null) => void (this.noticedTest = e), noticedOverlay: () => this.noticedCue.overlay(), heldOverlay: () => this.held.overlay(), held: this.held, floor: () => ({ watching: this.floorWatch !== null, stepped: !!this.floorWatch?.stepped }), floorStepNext: () => void (this.floorWatch && (this.floorWatch.frame = () => ((this.floorWatch!.stepped = true), true))) };
        this.opts.onReady?.();
        if (this.opts.greeting) this.hud.showMessage(this.opts.greeting, 6);
        void this.prepareMatch();
        break;
      }
      case 'reject':
        this.rejected = true;
        this.exit(msg.reason, 'rejected');
        break;
      case 'roster':
        this.hud.setRoster(msg.players);
        this.lastRoster = msg.players;
        // (Your own place as a bot's: you are idle, on an older host too. The warning's notice goes; this stays.)
        this.hud.setAwayLine(msg.players.some((p) => p.slot === this.slot && p.bot) ? awayLine(this.touch ? 'touch' : this.input.padActive ? 'pad' : 'keys') : null);
        for (const o of this.others) o.roster(msg.players);
        this.hostPanel.setPeople(this.peopleIn(msg.players), this.teamPeople(msg.players));
        if (this.peerHost) {
          // Hosting from the start: the listing waited for your name (updateListing).
          if (!this.advertiser) this.updateListing();
          this.updateOnline();
        }
        if ((msg.players.find((p) => p.slot === this.slot)?.sp === 1) !== this.spectator) this.spectatorChanged(!this.spectator);
        this.looks = new Map(msg.players.map((p) => [p.slot, p.look]));
        // Everyone's optic choice per gun (`op`): the guns in their hands are drawn with it (view.ts).
        setRosterOptics(msg.players, this.slot);
        const mine = this.looks.get(this.slot);
        this.view.setLocalLook(mine);
        if (mine) this.showPortrait(mine);
        if (this.local) this.local.scale = this.sizeOf(this.slot);
        portraitsFirst(msg.players, this.rules?.fireteams ? [this.slot, ...this.others.map((o) => o.slot)] : []);
        for (const p of msg.players) this.view.characters.preload({ look: p.look });
        break;
      case 'snapshot': {
        // (A round over or begun: whatever an EMP had off runs again, as the host has it.)
        if (this.phase !== msg.phase) this.view.empFx.times.clear();
        if (this.phase === 'countdown' && msg.phase === 'playing') this.hud.flashGo();
        if (msg.phase === 'countdown' && msg.timeLeft !== this.timeLeft && msg.timeLeft > 0) this.sfx.countdownBeep(false, msg.timeLeft);
        if (this.phase === 'countdown' && msg.phase === 'playing') this.sfx.countdownBeep(true);
        const phaseWas = this.phase;
        this.phase = msg.phase;
        // (Before the message's events: a hit in the same tick shows no marker.)
        this.hud.emp.told(msg.me?.eu, msg.tick, performance.now());
        // The match's end (a graceful end, owner 2026-11-29): the host takes no more input from here, so prediction stops
        // at once (no move, no shot, the step back to where the host ended you eased, not snapped: LocalPlayer.halt),
        // and starts again with the next round.
        // (Every seat on this screen: the further seats' players stop and start with the first. N04.)
        if (msg.phase === 'intermission') for (const l of this.seatLocals()) l.halt();
        else if (phaseWas === 'intermission') for (const l of this.seatLocals()) l.resume();
        // The next match here: each player's third-person shoulder starts on their own side (a welcome alone, such as a
        // reconnect's or a new host's, is the same match and leaves it).
        if (phaseWas === 'intermission' && msg.phase !== 'intermission') for (const p of [this, ...this.others]) p.shoulder.start();
        // The match starts without us (its start gate stopped waiting on a slow load): the countdown is shown, not hidden
        // under the loading screen; what is still loading comes in during play.
        if (msg.phase === 'countdown' && phaseWas === 'waiting' && this.loadingUp && this.map) this.endLoading();
        // The pause menu waits out the countdown (updatePause).
        if ((phaseWas === 'countdown') !== (msg.phase === 'countdown')) this.updatePause();
        this.timeLeft = msg.timeLeft;
        this.scores = msg.score;
        // The end screen ready before the end: the board built while hidden in the match's last seconds (or at once in
        // a match with no clock), once a round (Hud.prewarmScoreboard).
        if (msg.phase !== 'playing') this.boardWarm = false;
        else if (!this.boardWarm && msg.timeLeft <= 10) {
          this.boardWarm = true;
          this.hud.prewarmScoreboard(msg.score, this.slot);
        }
        const open = this.playerCard?.slot;
        if (open !== null && open !== undefined) {
          const p = this.cardSubject(open);
          if (p) this.playerCard!.refresh(p);
          else this.playerCard!.close();
        }
        // Ranks & badges (rankBook.ts): everyone's rank from the new lines; a rank-up glows in the feed and over the head.
        this.hud.updateRanks(msg.score, this.slot);
        if (msg.phase === 'playing' && !this.spectator && !document.hidden) this.announceSnapshot(msg.timeLeft, msg.players, msg.md);
        for (const p of msg.players) this.hp.set(p.s, p.hp / PLAYER.maxHealth);
        for (const n of msg.np) this.hp.set(n[0], n[6] / 100);
        for (const n of msg.np) this.npcInfo.set(n[0], { role: n[7], faction: n[8], size: n[11] ?? 1 });
        this.interp.push(msg.tick, [...msg.players, ...msg.np.map(npcAsPlayer)], msg.pr, msg.hold, undefined, spawnedIn(msg.ev));
        if (netProbe.on) {
          const at = netProbe.inputAt.get(msg.ack);
          if (at !== undefined) {
            netProbe.ackMs.push(performance.now() - at);
            for (const seq of netProbe.inputAt.keys()) if (seq <= msg.ack) netProbe.inputAt.delete(seq);
          }
        }
        if (msg.ld) this.view.setLeaders(new Set(msg.ld.filter((s) => s >= 0)));
        this.hud.setLeaders(msg.ld);
        if (msg.fs || this.squadHud.current) this.squadSnapshot(msg.fs, msg.players);
        this.hud.setSquads(msg.fs ?? null);
        this.hud.setLife(msg.players);
        this.zones = msg.zn ?? [];
        this.mounts?.applySuspension(msg.ms);
        this.mounts?.apply(msg.mt, msg.tick);
        for (const at of this.mounts?.takeCharges() ?? []) this.sfx.sentryCharge(at);
        for (const p of this.mounts?.takePower() ?? []) this.sfx.power(p.at, p.on);
        // A shield taken back by its planter goes without breaking (the event in this message says so).
        for (const ev of msg.ev ?? []) if (ev.e === 'plant' && !ev.on) this.covers?.taken(ev.c);
        this.covers?.apply(msg.cv);
        // Blocks of ice: one whose prisoner died breaks into shards (the event in this message says so); the rest melt.
        for (const ev of msg.ev ?? []) if (ev.e === 'ice' && !ev.on && ev.x) this.ice?.shatter(ev.s);
        this.ice?.apply(msg.ic);
        if (this.local) this.local.iced = !!this.ice?.heldSlots().has(this.slot);
        // (After the doors, crates and barrels above: every seat's prediction replays against the same world.)
        for (const o of this.others) o.snapshot(msg);
        this.ammoBoxes?.apply(msg.ab);
        this.seat = msg.me?.mo ?? null;
        this.uav = msg.me?.uv ?? 0;
        this.jam = msg.me?.jm ?? 0;
        this.respawnIn = msg.me?.rw ?? 0;
        this.drawRespawnButton();
        this.streak = msg.me?.ks ?? 0;
        // Switch team: the team your switch waits for (the pause menu's button and the boards' Join follow it).
        const tm = msg.me?.tm ?? -1;
        const locked = msg.tw?.tl === 1;
        // Team Deathmatch's points as the host keeps them (HU02: a switcher's kills stay with the team that earned them).
        this.hud.setTeamLedger(msg.tw?.ts ?? null);
        if (locked !== this.teamsLocked) {
          this.teamsLocked = locked;
          this.drawTeamButton();
        }
        if (tm !== this.hud.switchTeam.pending) {
          this.hud.switchTeam.pending = tm;
          this.drawTeamButton();
        }
        // A hold to use (sim/holdUse.ts): its progress, run on between snapshots by the clock.
        this.holdUse = msg.me?.hu ? { kind: HOLD_KINDS[msg.me.hu[0]] ?? 'resupply', done: msg.me.hu[1], total: msg.me.hu[2], at: performance.now() } : null;
        if (this.local) this.local.zones = this.zones;
        this.localStatus = msg.players.find((p) => p.s === this.slot)?.fx ?? 0;
        this.localShieldLeft = msg.players.find((p) => p.s === this.slot)?.sw;
        this.shieldedSlots = protectedSlots(msg.players);
        this.blockedHits = blockedSlots(msg.players);
        if (this.classesOn) {
          // Players held back from this snapshot (far away in a big match) keep the class they had.
          const kept = msg.hold ? [...this.classOf].filter(([slot]) => msg.hold!.includes(slot)) : [];
          this.classOf = new Map([...kept, ...msg.players.filter((p) => p.cl !== undefined).map((p): [number, number] => [p.s, p.cl!])]);
          this.hud.setClasses(msg.players);
        }
        this.myClass = msg.me?.cl ?? null;
        this.myDisc = msg.me?.dp ?? null;
        this.taken = new Set(msg.pk);
        this.pickupItems = new Map(msg.pw ?? []);
        this.drops = msg.dw ?? [];
        this.modeHud?.snapshot(msg.md);
        this.forts?.apply(msg.md);
        this.zombieHud(msg.md?.zb);
        if (msg.md?.zb) this.lastWaves = msg.md.zb;
        this.awardsHud?.phase(msg.phase);
        if (msg.phase !== 'intermission' && this.progress) {
          this.progress = null;
          this.progressScreen?.hide(true);
        }
        if (msg.phase !== 'intermission') this.cardHold = this.cardAway = this.travelWaiting = false;
        this.shieldNote(((this.localStatus & FX_PROTECTED) !== 0) && msg.phase === 'playing');
        if (this.rouletteHud) {
          // Lunar's gravity storm: prediction falls as the match does, ragdolls too; the warning's countdown.
          this.rouletteHud.stormSnapshot(msg.rl);
          if (msg.rl && this.local) {
            const g = msg.rl[2] / 100;
            if (this.local.gravity !== g) {
              this.local.gravity = g;
              this.view.setEffectsGravity(g);
            }
          }
          const kept = msg.hold ? [...this.rlJackpot].filter((slot) => msg.hold!.includes(slot)) : [];
          this.rlJackpot = new Set([...kept, ...msg.players.filter((p) => ((p.fx ?? 0) & FX_JACKPOT) !== 0).map((p) => p.s)]);
          const mine = msg.players.find((p) => p.s === this.slot);
          this.rouletteHud.state(msg.me?.rp, mine ? mine.alive === 1 : true, msg.phase);
          // A card dealt again meanwhile (somebody else plays it now: sim/oneOfEach.ts): the new one loads now, once.
          const rp = msg.me?.rp;
          for (let i = -1; rp && !this.rlLater && i < (rp.o?.length ?? 0); i++) {
            const card = i < 0 ? rp.n : rp.o![i]!;
            if (this.rlLoaded.has(card)) continue;
            this.rlLoaded.add(card);
            void this.view.characters.preload({ look: card });
          }
          this.rouletteHud.phase(msg.phase);
        }
        // Door and crate colliders first, so reconciliation replays against the same world as the server.
        this.scenario?.apply(msg.sc);
        // Physics barrels moved off their place (sim/barrels.ts): their colliders too, and their poses to draw.
        this.scenario?.applyBarrels(msg.bp, msg.tick);
        const me = msg.players.find((p) => p.s === this.slot);
        if (me && this.local) {
          if (!me.alive && this.local.alive && this.classesOn) this.input.classMenu = true;
          // A new life (by its ID, so one whose death a merged burst hid counts: lifeFacing.ts) looks where the server
          // put it; the first up or down as MapMaker's camera looked (Play from here), every later one level.
          const fresh = takeLifeFacing(this.input, me, msg.me?.lf, this.local.lifeSeen, this.local.alive, this.livedBefore);
          if (fresh) {
            this.livedBefore = true;
            this.weaponAsk.clear();
          }
          this.trackVehicle(msg.me?.vp);
          // Once a frame (the newest snapshot's, at the frame's start), unless the player lived (a new life) or died: then now, as the
          // checks above and a fresh life's gun state read it. Also now while driving a predicted vehicle: its prediction
          // is close, not exact, so it drifts for as long as it goes uncorrected (on a slow page with several snapshots
          // a frame the e2e buggy's worst correction grew from under 1.5 m to 2.6-4.5 m). `?perfoff=reconcileframe`:
          // every snapshot, as before.
          this.toReconcile = [me, msg.ack, msg.me, msg.tick];
          if (fresh || (me.alive === 1) !== this.local.alive || this.local.vehicle || !perfOn('reconcileframe')) this.reconcileLocal();
          this.damageNumbers.take(msg.me?.dd, performance.now());
          this.noticedBy = msg.me?.nb ?? [];
          // A switch the server has made is done: stop asking for it, or every input would take back the server's
          // own switches (a better gun picked up, a thrown spear caught, `__give`).
          // (Only once the host has read an input that asked for it: a snapshot from before then still shows the
          // weapon you had, which may be the one asked for when you step out and straight back.)
          this.weaponAsk.snapshot(me.w, msg.ack);
        }
        this.newest = msg.players;
        let poses: ReturnType<Interpolator['sample']> | undefined;
        const posesNow = () => (poses ??= this.interp.sample());
        // Dual wielding: the shooters whose two guns both fired in this message (their flashes take turns: remoteFlash).
        const pairedShots = bothGunsFired(msg.ev);
        // The match's time of this message (ms): a stream's small splashes are merged by it (splashMerge.ts), not by arrival.
        const simMs = (msg.tick * 1000) / TICK_RATE;
        for (const ev of msg.ev) {
          if (ev.e === 'spawn') this.riderPlacement.forget(ev.s);
          if (ev.e === 'door') this.scenario?.doorSet(ev.i, !!ev.open);
          // (Back in play: the box about your death goes here too. Down and back between two pictures, the page behind another
          // tab, the loop below never saw you out of play, and the box stayed up for the whole new life.)
          if (ev.e === 'spawn' && ev.s === this.slot) this.hideRecap();
          // Random characters: this life's look (the roster has the one they had when it was sent).
          if (ev.e === 'spawn' && this.rouletteHud) {
            // Roulette: this life's roll (a tiny body is drawn and predicted smaller), and the cards it is dealt next,
            // loaded now so a spawn never waits on a download.
            if (ev.j === 2) this.rlTiny.add(ev.s);
            else this.rlTiny.delete(ev.s);
            (ev.nx ?? []).forEach((look, i) => {
              if (this.rlLoaded.has(look)) return;
              // The next card now (and in the loading gate's warm-up); the ones after it once the match is under way.
              if (i > 0 && this.rlLater) return void this.rlLater.push(look);
              this.rlLoaded.add(look);
              if (i === 0 && this.rlLater) this.rlUpcoming.add(look);
              void this.view.characters.preload({ look });
            });
          }
          if (ev.e === 'spawn' && ev.l) this.relook(ev.s, ev.l);
          else if (ev.e === 'spawn' && this.rouletteHud && ev.s === this.slot && this.local) this.local.scale = this.sizeOf(this.slot);
          if (ev.e === 'spawn' && this.rouletteHud && ev.s === this.slot) this.rouletteHud.spawned(this.looks.get(this.slot) ?? ev.l ?? '', ev.j);
          if (ev.e === 'rl' && ev.a === 'swap' && ev.s !== undefined && ev.l) this.relook(ev.s, ev.l);
          if (ev.e === 'rl') this.rouletteHud?.event(ev);
          if (ev.e === 'awards' || ev.e === 'callout') this.awardsHud?.event(ev);
          this.careerTally?.event(ev);
          if (ev.e === 'kill') this.streakMoment(ev, posesNow);
          if (ev.e === 'elim' && ev.a === 'start') this.elimRound = ev.round;
          // Too late to show (snapshotMerge.ts lateEvents): a round of this screen's own players only settles the record
          // of what their page drew (ownRounds.ts settleLate: what it drew stays drawn), with no sound, marker, tracer,
          // splash or hole, so a stall doesn't end in a burst of their own fire (BR03; Reduce flashing); anyone else's
          // is history. (A grapple's hook is no round: its live shot settles nothing either.)
          if (lateEvents.has(ev)) {
            if ((ev.e === 'shot' || ev.e === 'impact') && !CORE_WEAPONS[ev.w]?.grapple) settleLate(ev, ev.s === this.slot ? this.ownRounds : (this.others.find((o) => o.slot === ev.s)?.ownRounds ?? null), performance.now());
            continue;
          }
          // In a background tab nothing draws, so effects would only pile up (blood, bullets,
          // sounds) and all land at once when you come back: skip the purely visual ones.
          if (document.hidden && VISUAL_EVENTS.has(ev.e)) continue;
          if (!document.hidden) this.sfx.event(ev, posesNow, performance.now(), simMs);
          this.modeHud?.event(ev);
          this.hud.hitEvent(ev, this.slot, this.blocked);
          for (const o of this.others) {
            o.event(ev);
            o.seat.hud.hitEvent(ev, o.slot, this.blocked);
          }
          if (ev.e === 'hurt') this.hurtMoment(ev);
          if (ev.e === 'shot') {
            const def = CORE_WEAPONS[ev.w];
            const mine = ev.s === this.slot;
            // Split screen: a further player's rounds were drawn as they fired too, by their own prediction, and their
            // own record settles them (`own`: this screen drew this shot already; null: someone else's).
            const seated = mine ? undefined : this.others.find((o) => o.slot === ev.s);
            const own = mine ? this.ownRounds : (seated?.ownRounds ?? null);
            const eye = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            this.mapSounds?.shot(eye, this.earPlaces(this.view.cameraPosition()), performance.now());
            // (Where their gun's muzzle is, read when the visual runs: game/eventFx.ts.)
            let muzzleRead: ReturnType<GameView['muzzleOf']> | null | undefined;
            const muzzleNow = () => (muzzleRead === undefined ? (muzzleRead = own ? null : this.view.muzzleOf(ev.s, !!ev.off)) : muzzleRead);
            const color = def?.view.tracer ?? '#ffd36b';
            const strength = Math.min(2.5, Math.max(0.6, ((ev.alt ? def?.alt?.damage : undefined) ?? def?.damage ?? 20) / 25));
            if (def?.grapple) {
              // The rope, from the launcher's muzzle out to the hook: yours from the gun in your hands (first person's
              // viewmodel, or your character's in third person), not from the eye (it seemed to leave your chest).
              const t = ev.to[0];
              // It stays on the muzzle while the hook pulls you in.
              const slot = ev.s;
              // (Split screen: a further player's from the gun in their own hands, as the first's.)
              const hands = mine ? 0 : (seated?.index ?? -1);
              const muzzleNow = () => (hands >= 0 ? (this.view.seatMuzzle(hands) ?? this.view.muzzleOf(slot)) : this.view.muzzleOf(slot));
              if (t) this.view.addRope(muzzleNow, { x: eye.x, y: eye.y - 0.25, z: eye.z }, { x: t[0], y: t[1], z: t[2] }, color, 0.025, 450, def.view.hookModel);
              // Your gun shows its claw gone until it can fire again (view.spent). (A further player's: seatPlayer.ts event.)
              if (mine && def.view.spent) this.view.spendViewmodel(def, (def.fireIntervalTicks / 60) * 1000);
              continue;
            }
            const flying = new Set(ev.fl ?? []);
            // Where its rounds went into or out of water: a blast's pellets share a splash (WaterFx.shots).
            const down = ev.to.filter((_, i) => !flying.has(i)).map((t) => ({ x: t[0], y: t[1], z: t[2] }));
            if (down.length) this.eventFx.add(() => {
              for (const wet of this.view.scenario.liquids.fx.shots(eye, down)) this.view.surfaceAccent('water', wet);
            }, down, true);
            ev.to.forEach((t, i) => {
              const to = { x: t[0], y: t[1], z: t[2] };
              if (flying.has(i)) {
                // Still in the air: someone else's round flies on from their muzzle until it meets the level
                // (drawn here, at its real speed and drop); the server's impact event lands it. Yours is already drawn.
                if (!own && ev.v && this.local) {
                  const physics = this.local.physics;
                  const v = ev.v;
                  // (Water takes of it on its way, as of any round: gunplay.ts traceBullet.)
                  const energy = def && gunplayOf(def).ballistic?.energy;
                  const water = energy ? { liquids: this.local.liquids, energy } : undefined;
                  this.eventFx.add(() => {
                    const d = { x: to.x - eye.x, y: to.y - eye.y, z: to.z - eye.z };
                    const len = Math.hypot(d.x, d.y, d.z) || 1;
                    const flight = traceBullet(eye, { x: d.x / len, y: d.y / len, z: d.z / len }, { speed: v, gravity: ev.g ?? 0, drag: this.dragOf(def) }, def?.range ?? 300, (o, dir, l) => physics.raycastHit(o, dir, l)?.dist ?? null, water);
                    this.view.shotVisual({ eye, muzzle: muzzleNow(), to: flight.end, color, victim: null, zone: 0, strength, def, speed: v, land: false, ...(ev.off ? { off: true } : {}) });
                  }, [eye, to], true);
                }
                return;
              }
              this.eventFx.add(() => {
                // Weapons whose rounds land with an impact of their own (the railgun's: content/vfx.json map.weaponImpacts).
                if (def) this.view.hitFx(to, def);
              }, to, true);
              const victim = ev.hit[i] ?? null;
              const zone = ev.z?.[i] ?? 0;
              // (Asked now, not as it lands: hitLook.ts.)
              const look = drawnZone(victim, zone, this.guarded);
              if (victim === this.slot) {
                this.hurtFrom = { x: eye.x, z: eye.z, at: performance.now() };
                this.lastHitBy = { slot: ev.s, from: eye, at: performance.now() };
                this.kickMe(def, eye);
              }
              if (victim !== null) {
                const d = { x: to.x - eye.x, y: to.y - eye.y, z: to.z - eye.z };
                const len = Math.hypot(d.x, d.y, d.z) || 1;
                this.view.pushPlayer(victim, { x: (d.x / len) * 1.4 * strength, y: zone === 1 ? 0.8 : 0.4, z: (d.z / len) * 1.4 * strength });
                this.view.flinchPlayer(victim, d, zone, Math.max(strength, def ? stoppingPower(def) * 2.2 : 0));
              }
              // Your own rounds are already in the air (drawn when you fired); only your hits land here.
              if (own) {
                // Land the hit when your round gets there (it left the muzzle about one round trip ago).
                const dist = Math.hypot(to.x - eye.x, to.y - eye.y, to.z - eye.z);
                if (victim !== null) window.setTimeout(() => this.view.landRound({ eye, to, victim, zone: look, strength, def }), Math.max(0, (dist / (ev.v ?? BULLET_SPEED)) * 1000 - 40));
                return;
              }
              this.eventFx.add(() => this.view.shotVisual({ eye, muzzle: muzzleNow(), to, color, victim, zone: look, strength, def, slot: ev.s, ...(ev.v ? { speed: ev.v } : {}), ...(ev.off ? { off: true } : {}), ...(ev.c !== undefined ? { charge: ev.c } : {}) }), [eye, to], true);
            });
            // Rounds that went through a surface or glanced off it leave their mark there too. Yours: the match's word
            // settles the rounds already drawn (ownRounds.ts), and only surfaces none of them reached are drawn.
            const marks = (ev.pn ?? []).map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            const fresh = own ? own.shot(ev.q, ev.alt ? SHOT_TRIGGER.alt : ev.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary, shotStops(ev), marks, performance.now()) : null;
            for (const to of fresh ?? marks) this.eventFx.add(() => this.view.landRound({ eye, to, victim: null, zone: 0, strength, def }), to, false);
            if (mine) {
              this.hitFeedback(ev.hit);
            } else {
              // Only the gun that fired kicks and flashes: they may have swapped since, or have fired a mounted launcher (view.holds).
              const shows = !def || this.view.holds(ev.s, def);
              if (shows) this.view.avatarAction(ev.s, 'shoot');
              const together = pairedShots.has(ev.s);
              // (A further player of this screen: their gun flashed as they fired, in every view (view.kick); here it
              // flashed a second time a moment later, and past what a pair's shared flash allows with Reduce flashing on.)
              if (shows && !seated && def && (def.kind !== 'melee' || ev.alt)) this.eventFx.add(() => this.view.remoteFlash(ev.s, def, !!ev.alt, !!ev.off, false, together), eye, true);
            }
          } else if (ev.e === 'impact') {
            // A bullet that was in flight landed.
            const def = CORE_WEAPONS[ev.w];
            const mine = ev.s === this.slot;
            // (Split screen: a further player's round, drawn by their own prediction and settled by their own record.)
            const own = mine ? this.ownRounds : (this.others.find((o) => o.slot === ev.s)?.ownRounds ?? null);
            const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            const to = { x: ev.to[0], y: ev.to[1], z: ev.to[2] };
            const strength = Math.min(2.5, Math.max(0.6, (def?.damage ?? 20) / 25));
            const zone = ev.z ?? 0;
            const look = drawnZone(ev.hit, zone, this.guarded);
            if (ev.hit === this.slot) {
              this.hurtFrom = { x: from.x, z: from.z, at: performance.now() };
              if (ev.s >= 0) this.lastHitBy = { slot: ev.s, from, at: performance.now() };
              this.kickMe(def, from);
            }
            if (ev.hit !== null) {
              const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
              const len = Math.hypot(d.x, d.y, d.z) || 1;
              this.view.pushPlayer(ev.hit, { x: (d.x / len) * 1.4 * strength, y: zone === 1 ? 0.8 : 0.4, z: (d.z / len) * 1.4 * strength });
              this.view.flinchPlayer(ev.hit, d, zone, Math.max(strength, def ? stoppingPower(def) * 2.2 : 0));
            }
            const marks = (ev.pn ?? []).map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            // Yours: the match's word settles the round drawn when you fired (ownRounds.ts); surfaces it never reached are drawn.
            const fresh = own ? own.impact(ev.q, ev.gone ? { kind: 'gone' } : ev.hit !== null ? { kind: 'body' } : { kind: 'surface', at: to }, marks, performance.now()) : null;
            const hit = ev.hit;
            if (fresh) {
              for (const p of fresh) this.eventFx.add(() => this.view.landRound({ eye: from, to: p, victim: null, zone: 0, strength, def }), p, false);
              if (hit !== null) this.eventFx.add(() => this.view.landRound({ eye: from, to, victim: hit, zone: look, strength, def }), to, false);
            } else {
              for (const p of marks) this.eventFx.add(() => this.view.landRound({ eye: from, to: p, victim: null, zone: 0, strength, def }), p, false);
              // Your own misses already landed where your predicted round hit the level.
              if (!ev.gone && (hit !== null || !own)) this.eventFx.add(() => this.view.landRound({ eye: from, to, victim: hit, zone: look, strength, def }), to, false);
            }
            if (mine) this.hitFeedback([ev.hit]);
          } else if (ev.e === 'land') {
            // A projectile with no blast landed (the Blaster X-42's bolt, a nail, an arrow): its impact.
            const from = { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            if (ev.hit === this.slot) this.hurtFrom = { x: from.x, z: from.z, at: performance.now() };
            const to = { x: ev.to[0], y: ev.to[1], z: ev.to[2] };
            const land = { look: PROJECTILE_VISUALS[ev.v], from, to, victim: ev.hit, bounce: !!ev.b, shield: drawnZone(ev.hit, ev.z ?? 0, this.guarded) === SHIELD_ZONE };
            this.eventFx.add(() => this.view.projectileLand(land), to, false);
            if (ev.s === this.slot && ev.z !== undefined) this.hitFeedback([ev.hit]);
          } else if (ev.e === 'melee') {
            this.actOut(ev);
            const at = ev.hit !== null ? this.view.chestOf(ev.hit) : null;
            const from = this.view.chestOf(ev.s) ?? (ev.s === this.slot ? this.view.cameraPosition() : null);
            if (at && from) {
              const d = { x: at.x - from.x, y: 0, z: at.z - from.z };
              const len = Math.hypot(d.x, d.z) || 1;
              const dir = { x: d.x / len, y: 0.1, z: d.z / len };
              // Fists draw no blood, just the hit flash.
              const bleeds = cuts(ev, this.guarded);
              const victim = ev.hit!;
              this.eventFx.add(() => {
                if (bleeds) this.view.bleed(victim, at, dir, 1.4);
                this.view.hitFx(at, 'melee');
              }, at, true);
              this.view.pushPlayer(ev.hit!, { x: dir.x * 4, y: 1.5, z: dir.z * 4 });
              this.view.flinchPlayer(ev.hit!, dir, ev.u === 1 ? 1 : 0, ev.u === 1 ? 1 : 1.8);
            }
          } else if (ev.e === 'reel') {
            // A harpoon's line (the Harpoon Bolter's pull, shared sim/reel.ts), drawn as the Grapple Hook's rope: from
            // the shooter's muzzle to the one reeled in, following both, gone when the reel ends.
            this.reels.get(ev.t)?.();
            this.reels.delete(ev.t);
            if (ev.on === 1) {
              const s = ev.s;
              const t = ev.t;
              const body = (slot: number) => (slot === this.slot && this.local ? { x: this.local.state.pos.x, y: this.local.state.pos.y + 1.1, z: this.local.state.pos.z } : this.view.chestOf(slot));
              const muzzle = this.view.muzzleAnchor({ local: s === this.slot, slot: s });
              // (No gun drawn to leave from: their chest.)
              const from = () => muzzle?.() ?? body(s);
              const to = () => body(t);
              const at = from();
              if (at && to()) {
                const color = CORE_WEAPONS['core.harpoon_bolter']?.view.tracer ?? '#e8e2d0';
                // (Its end is the `reel` event's `on` 0; the time is only a cap, long enough for a page drawing slowly.)
                this.reels.set(t, this.view.addRope(from, at, to, color, 0.035, HARPOON_PULL_MAX_SECONDS * 4000));
              }
            }
          } else if (ev.e === 'arc') {
            // An arc sentry's arc is drawn in its own colour.
            const glow = ev.m !== undefined ? this.mounts?.mounts.get(ev.m)?.def.glow : undefined;
            // Lightning by its source (content/vfx.json map.arcs): an arc sentry, an electric fence (no shooter) or a gun.
            // With flashing reduced, each source holds one steady beam (keyed by it; a fence's by where it struck).
            const source = ev.m !== undefined ? 'mount' : ev.s < 0 ? 'fence' : 'default';
            // A gun's lightning leaves the shooter's muzzle and stays on it (yours: the gun in your hands); a bolt's leap
            // (the Stormvolt's, `b`) starts where the bolt struck.
            const anchor = ev.m === undefined && ev.s >= 0 && !ev.b ? this.view.muzzleAnchor({ local: ev.s === this.slot, slot: ev.s }) : null;
            const pts = ev.pts.map((p) => ({ x: p[0], y: p[1], z: p[2] }));
            const key = ev.m !== undefined ? `m${ev.m}` : ev.s >= 0 ? `s${ev.s}` : undefined;
            this.eventFx.add(() => this.view.addArc(pts, glow, source, key, anchor), pts, true);
          } else if (ev.e === 'wave') {
            // The Repulsion Cannon's wave: from the gun's muzzle where it's drawn (else the eye), along its aim.
            const muzzle = this.view.muzzleAnchor({ local: ev.s === this.slot, slot: ev.s })?.();
            const from = muzzle ?? { x: ev.from[0], y: ev.from[1], z: ev.from[2] };
            const d = { x: ev.d[0], y: ev.d[1], z: ev.d[2] };
            const r = ev.r;
            // (The shooter's kick and rumble come with its `shot` event, as any gun's.)
            this.eventFx.add(() => this.view.forceWave(from, d, r), from, true);
          } else if (ev.e === 'float') {
            // A Gravity Inverter went off (or was shot: `pop`): its ring, and the floaters' amber column.
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            this.eventFx.add(() => this.view.floatLift(at, ev.t, (ev.n / TICK_RATE) * 1000, ev.pop === 1), at, true);
          } else if (ev.e === 'emp') {
            // An EMP burst: its ring, and how long what it caught is off (that it is, the snapshots say).
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const caught = ev.m.map((index) => ({ index, kind: this.mounts?.mounts.get(index)?.def.kind ?? 'sentry' }));
            this.eventFx.add(() => this.view.empBurst(at, ev.r, caught, ev.n), at, true);
          } else if (ev.e === 'rewind') {
            // A Rewind Mine: who went back, and the way they came (or nobody could, or it was shot).
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const trips = ev.t.map(([slot, a, b]) => ({ slot, from: { x: a[0], y: a[1], z: a[2] }, to: { x: b[0], y: b[1], z: b[2] } }));
            this.eventFx.add(() => this.view.rewindWent(at, trips, ev.none?.length ?? 0, ev.pop === 1), [at, ...trips.map((t) => t.to)], true);
            ownLine(ev, this.slot, this.hud);
          } else if (ev.e === 'explode' && ev.m === undefined && STREAM_FX && smallSplash(ev.w, ev.r, weaponDef)) {
            // A small splash (a flame, a goo blob, an acid bubble's pop: fxMap.ts smallSplash): its own small impact, a
            // stream's merged (splashMerge.ts); no blast, so no shake, rumble or thrown bodies (docs/LOOK.md, "Small splashes").
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            if (this.local && blastReached(at, ev.r, this.local.state.pos)) this.hurtFrom = { x: at.x, z: at.z, at: performance.now() };
            if (this.splashMerge.take(ev.s, ev.w!, at, simMs, reduceFlashing())) {
              const r = ev.r;
              const w = ev.w;
              this.eventFx.add(() => this.view.splash(at, r, w), at, true);
            }
          } else if (ev.e === 'explode') {
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            if (this.local && blastReached(at, ev.r, this.local.state.pos)) this.hurtFrom = { x: at.x, z: at.z, at: performance.now() };
            this.mapSounds?.shot(at, this.earPlaces(this.view.cameraPosition()), performance.now());
            const vehicle = ev.m !== undefined;
            const r = ev.r;
            const w = ev.w;
            this.eventFx.add(() => {
              if (vehicle) this.view.vehicleExplosion(at, r);
              else this.view.explosion(at, r, w);
              this.view.blast(at, r);
            }, at, false);
            // Blasts shake the camera of anyone near: a vehicle going up is felt from much further away.
            // (Split screen: each further player's own camera and controller, by the same rule: seatPlayer.ts event.)
            const near = nearness(this.view.cameraPosition(), at, blastReach(ev.r, ev.m !== undefined));
            if (near > 0) {
              this.view.shake(blastShake(near, ev.m !== undefined));
              rumble(blastRumble(near), this.input.padActive, this.input.padChoice);
            }
          } else if (ev.e === 'crash') {
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const n = ev.n;
            this.eventFx.add(() => this.view.impacts.sparkBurst(at, Math.round(6 + n * 18), 2 + n * 5), at, true);
            const near = nearness(this.view.cameraPosition(), at, CRASH_REACH);
            if (near > 0) {
              this.view.shake(crashShake(near, ev.n));
              rumble(blastRumble(near * ev.n * 0.6), this.input.padActive, this.input.padChoice);
            }
          } else if (ev.e === 'hold') {
            // A hold to use stopped short (sim/holdUse.ts): say why.
            if (ev.s === this.slot) this.hud.pickup(`${HOLD_KINDS[ev.k] === 'heal' ? 'Healing' : 'Resupply'} stopped: ${HOLD_CANCEL_TEXT[ev.x]}`);
            if (ev.s === this.slot) this.holdUse = null;
          } else if (ev.e === 'resupply') {
            // The Supply Buggy's back (sim/resupply.ts): what you got, or why nothing.
            if (ev.s === this.slot) this.hud.pickup(ev.ok ? `Resupplied (${ev.left} left)` : ev.left > 0 ? 'Nothing to resupply yet' : 'Out of supplies');
            const at = ev.ok ? this.view.chestOf(ev.s) : null;
            if (at) this.eventFx.add(() => this.view.playGameplayFx('pickup.ammo', at, { size: this.view.farSize(at) }), at, true);
          } else if (ev.e === 'pickup') {
            if (ev.s === this.slot) this.hud.pickup(getItem(ev.item)?.displayName ?? 'Item');
            if (ev.s === this.slot && getItem(ev.item)?.effect.kind === 'armor') this.tips?.trigger('armor', performance.now() / 1000);
            // A sparkle where it was taken (content/vfx.json map.gameplay, by the item's kind).
            const at = this.view.chestOf(ev.s);
            // Grown with distance (owner, 2026-11-08: an armour pickup 7 m off was a speck): as big on screen as at 3 m (View.farSize).
            const kind = getItem(ev.item)?.effect.kind ?? 'item';
            if (at) this.eventFx.add(() => this.view.playGameplayFx(`pickup.${kind}`, at, { size: this.view.farSize(at) }), at, true);
          } else if (ev.e === 'kill') {
            this.hud.kill(ev.killer, ev.victim, ev.weapon, this.slot, !!ev.hs, !!ev.tk, ev.as);
            // Your assist: a quiet note (hud.assistNote), nothing more mid-match.
            if (ev.as?.includes(this.slot) && ev.killer !== this.slot && !ev.tk && msg.phase === 'playing') this.hud.assistNote();
            if (ev.victim === this.slot && ev.killer !== null && ev.killer !== this.slot && this.local && msg.phase === 'playing') this.startKillCam(ev.killer, ev.weapon);
            const at = this.view.chestOf(ev.victim);
            const bled = this.view.bloodKind(ev.victim);
            const hs = !!ev.hs;
            if (at)
              this.eventFx.add(() => {
                this.view.blood.kill(at, bled);
                if (hs) this.view.blood.hit({ x: at.x, y: at.y + 0.55, z: at.z }, { x: 0, y: 0.6, z: 0 }, 2.2, bled);
              }, at, false);
            if (ev.hs && !ev.tk && ev.killer === this.slot) this.hud.headshot();
          } else if (ev.e === 'round_end') {
            // Downed by the match's last hit: death and end come in one step, so you are never "out of play" (which
            // takes the recap away below) and it would lie over the results and the next match.
            this.hideRecap();
            const chained = ev.outcome === 'victory' ? this.chainOn(ev.next) : '';
            // Nowhere else to go: this browser's rotation moves on after the scoreboard.
            // Or, with the vote on, everyone votes on where it goes (the page picks the maps: openVote).
            const voting = !this.travel && !ev.next && this.openVote();
            if (!this.travel && !ev.next && !voting) void this.rotateOn();
            // Everyone's scoreboard says where the match goes next (a server's or host's rotation).
            this.hud.nextMap = chained || (ev.up ? nextMapLine(ev.up.map, ev.up.mode) : '');
            this.winner = ev.team !== undefined ? (this.hud.teamById(ev.team)?.name ?? null) : ev.winner === null ? null : this.hud.name(ev.winner);
            this.outcome = ev.outcome ?? null;
            this.hud.defeatLabel = defeatLine(this.rules?.mode, msg.md?.zb ?? this.lastWaves);
            this.winWhy = endReason(ev, this.allied);
            let hold = false;
            // Your career: this match, summed in (not while spectating; a match you were in under half a minute doesn't count).
            const summary = this.careerTally?.finish(ev, this.rules?.mode ?? 'core.deathmatch', this.hud.team(this.slot)?.id ?? null, performance.now(), this.map?.metadata.name ?? '');
            if (summary && !this.spectator) {
              // Your rank points this match (content/ranks.ts), carried with your career.
              const mine = this.scores.find((x) => x.s === this.slot);
              const waves = this.wavesSurvived();
              const points = (mine ? matchRankPoints(mine, !!this.rules && turnedOn(this.rules)) : 0) + (waves ?? 0) * RANK_POINTS.wave;
              const p = this.opts.career?.record(careerSummary(points ? { ...summary, points } : summary, this.rules), waves, this.matchFinds);
              // The post-match screen takes over from the scoreboard for the intermission's last seconds (PROGRESS_SECS),
              // the board up for at least PROGRESS_BOARD_MS first.
              // Offline (this browser's own match, no friends hosted): the card waits for your choice (P5), the
              // scoreboard and its awards up a little longer first.
              // Not while a vote is on: the vote decides where the match goes and when (a held scoreboard would hold
              // the vote open as long: owner, 2026-12-11, the countdown stuck at 120 s).
              hold = !!p && !!this.progressScreen && this.offlineOwn() && !voting;
              if (p && this.progressScreen) this.progress = { p, result: summary.result, turn: new CardTurn(performance.now() + PROGRESS_BOARD_MS + (hold ? 2000 : 0), voting ? performance.now() : null) };
              if (hold) {
                this.cardHold = true;
                (this.opts.transport as LocalTransport).holdBetween();
              }
            }
            if (!hold && !voting && this.opts.transport instanceof LocalTransport) this.opts.transport.heardEnd();
            // Hosting online: vouch for the signed-in friends in the match (player profiles, Phase 4).
            this.vouchForFriends(ev);
          } else if (ev.e === 'round_start') {
            this.careerTally?.reset(performance.now());
            this.outcome = null;
            this.winWhy = null;
            this.hud.nextMap = '';
            // A new round: any vote is over (the match replayed).
            if (this.voteHud?.open) this.voteMessage(null);
            this.eventFx.clear();
            this.view.clearCorpses();
            this.npcInfo.clear();
          } else if (ev.e === 'say') {
            // Team modes: only your own team hears it. In the chat log (not from someone you muted).
            const mine = this.hud.team(this.slot)?.id;
            const text = QUICK_MESSAGES[ev.m - 1];
            if (text && (!ev.team || !mine || ev.team === mine)) this.chatLine(ev.s, text, !!ev.team && !!mine, true);
          } else if (ev.e === 'squad') {
            this.squadEvent(ev);
          } else if (ev.e === 'ping') {
            this.pings.event(ev, this.slot, this.hud);
          } else if (ev.e === 'recap') {
            if (ev.s === this.slot) this.showRecap(ev);
          } else if (ev.e === 'streak') {
            streakLine(ev, this.slot, this.hud, this.relationOf(() => this.slot));
          } else if (ev.e === 'heal') {
            ownLine(ev, this.slot, this.hud);
          } else if (ev.e === 'msg') {
            // A message for one player (the drop route's "not over the drop zone") only shows for them.
            if (ev.s === undefined && this.hud.compact) this.hud.matchAlert(ev.text, ev.secs);
            else if (ev.s === undefined || ev.s === this.slot) this.hud.showMessage(ev.text, ev.secs);
          } else if (ev.e === 'obj') {
            this.objectiveChanged.set(ev.i, performance.now());
          } else if (ev.e === 'trap' && !ev.warn) {
            // A trap going off (content/vfx.json map.gameplay: trap.<type>).
            const e = this.map?.entities[ev.i];
            if (e?.kind === 'trap') {
              const at = { x: e.position[0], y: e.position[1] + 0.3, z: e.position[2] };
              this.eventFx.add(() => this.view.playGameplayFx(`trap.${e.trap}`, at), at, true);
            }
          } else if (ev.e === 'thit') {
            // A Practice Target (map v55): it rocks on its hinge; your own hit is read out on the pickup line.
            this.view.scenario.targetHit(ev.i, ev.z);
            if (ev.s === this.slot) this.hud.targetReadout(targetReadout(ev, this.local?.combat.healthScale ?? 1));
          } else if (ev.e === 'broken') {
            const e = this.map?.entities[ev.i];
            // A Practice Target knocked down: it falls on its hinge (scenario state), no debris.
            if (e?.kind === 'target') continue;
            // Glass (window panes past the entities, glass blocks, Window panes): a shower of shards.
            const pane = this.view.scenario.glass.paneAt(ev.i) ?? (this.map ? glassAt(this.map, ev.i) : null);
            const wall = !pane && this.map ? wallSectionAt(this.map, ev.i) : null;
            if (pane) {
              const c = pane.box.center;
              this.eventFx.add(() => this.view.glassShards(pane.box, pane.tint ?? '#d4eef2'), c, false);
            } else if (wall && this.map) {
              // A breakable wall (shared sim/breakWalls.ts): chunks in its own colour, and its front's, out of the hole, both ways.
              const tile = this.map.classicStructure.tiles.find((t) => t.id === wall.boxes[0]?.sourceId);
              const style = resolveSurface(this.map, tile, 'walls');
              const colour = style.tint ?? style.material.base;
              this.eventFx.add(() => this.view.wallBreak(wall, colour, frontColour(wall)), wall.bounds.center, false);
            } else if (e?.kind === 'destructible') {
              const spec = DESTRUCTIBLE_SPECS[e.model];
              const h = spec.half;
              const colors: Record<string, string> = { crate: '#8a5d33', barrel: '#9c2f22', glass: '#bfe6f5', boards: '#7a5430', gas: '#d8d8d0', generator: '#5a6066' };
              // (A physics barrel's where it last was.)
              const at = this.scenario?.barrelAt(ev.i) ?? { x: e.position[0], y: e.position[1] + (spec.lift ?? 0) + h.y, z: e.position[2] };
              this.eventFx.add(() => this.view.debris(at, colors[e.model] ?? '#8d8c86', Math.max(h.x, h.y)), at, false);
            } else if (e?.kind === 'prop') {
              const def = getProp(e.model);
              this.view.breakProp(ev.i);
              if (def) {
                const at = { x: e.position[0], y: e.position[1] + (def.size[1] * e.scale) / 2, z: e.position[2] };
                this.eventFx.add(() => this.view.debris(at, propBreakLook(e.model, def.breakable?.debris).debris, Math.max(0.3, Math.min(1.2, (Math.max(...def.size) * e.scale) / 2))), at, false);
              }
            }
          } else if (ev.e === 'leader') {
            const team = this.hud.teamById(ev.team);
            if (ev.a === 'lead' && ev.s === this.slot) this.hud.showMessage('You lead your team: B then 1 "Follow me!" or 7 "Hold here!" orders all its bots', 5);
            else if (ev.a === 'lead') this.hud.say(ev.s, `leads ${team?.name ?? 'the team'}`);
            else this.hud.say(ev.s, `${team?.name ?? 'Team'} leader down!${ev.n ? ` (+${ev.n} to the other side)` : ''}`);
          } else if (ev.e === 'takeover') {
            this.hud.takeover(ev.s, ev.to, ev.from, !!ev.bot);
          } else if (ev.e === 'throw' || ev.e === 'plant') {
            this.actOut(ev);
          } else if (ev.e === 'shield' && ev.k === 3) {
            // A shield broke: its debris (no flash; docs/GUNPLAY_SPEC.md, "Shields wear down and break").
            const at = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
            const w = weaponByCode(ev.w);
            this.eventFx.add(() => this.view.shieldBreak(at, w), at, false);
            if (ev.s === this.slot) this.hud.showMessage('Your shield broke', 2);
          }
        }
        // Your hits in this message, heard now that all of it is known (a kill says its own: hitCues.ts).
        this.sfx.settle(performance.now());
        // (And seen, each player's on their own crosshair: hitMarks.ts.)
        for (const h of [this.hud, ...this.others.map((o) => o.seat.hud)]) h.settleHits(performance.now());
        break;
      }
      case 'host':
        // You run this match (or a command was refused).
        if (msg.state || !this.hostPanel.controlling) {
          this.hostState = msg.state;
          this.hostPanel.setState(msg.state);
          // Admins' controls go in the Host tab; the login stays in Match.
          $(this.hostPanel.controlling ? 'pause-host-slot' : 'pause-admin-slot').append(this.hostPanel.root);
          if (this.hostPanel.controlling) this.hostPanel.root.open = true;
          this.pauseMenu.setTabVisible('host', this.opts.transport instanceof LocalTransport || this.hostPanel.controlling);
        }
        if (msg.error) {
          this.hostPanel.setStatus(msg.error, true);
          this.hud.showMessage(msg.error, 3);
        } else if (msg.state) this.hostPanel.setStatus('');
        break;
      case 'chat':
        this.chatHeard++;
        this.chatLine(msg.s, msg.x, msg.tm === 1);
        // The others at this screen: each in their own view's log, a team line only for that team.
        if (msg.s >= 0 && !this.mutedSlot(msg.s)) for (const o of this.others) o.chat(msg.s, msg.x, msg.tm === 1);
        break;
      case 'notice':
        this.hud.note(msg.text);
        this.hud.showMessage(msg.text, 4);
        for (const o of this.others) o.seat.hud.note(msg.text);
        break;
      case 'seat': {
        // Split screen: the host's answer to a seat sitting down (its place in the match) or leaving.
        const o = this.others.find((x) => x.index === msg.i);
        if (!o) break;
        if (msg.slot === null && msg.reason) {
          this.hud.note(`${seatName(msg.i)} can't join: ${msg.reason}`);
          // (Sat down in the match: the screen is player 1's alone again, and the line says why.)
          if (this.couchJoining) {
            this.couchRefused = `${seatName(msg.i)} can't join: ${msg.reason}`;
            this.leaveCouch(false);
            break;
          }
        }
        this.couchJoining = false;
        this.couchSatAt = performance.now();
        o.seated(msg.slot ?? -1, this.couchInfo?.teams ?? null, this.couchInfo?.mode ?? '', this.couchInfo?.map ?? '');
        if (this.lastRoster) o.roster(this.lastRoster);
        if (this.rules) o.seat.hud.waitLabel = waitLabelOf(this.rules.mode);
        o.setModeHud(msg.slot !== null && msg.slot !== undefined && this.modeHud ? this.modeHud.forSeat(o.seat.hud, () => o.slot) : null);
        this.view.setSeatSlots([this.slot, ...this.others.map((x) => x.slot)]);
        break;
      }
      case 'seats':
        for (const s of msg.s) this.others.find((x) => x.index === s.i)?.state(msg.tick, s);
        break;
      case 'vote':
        this.voteMessage(msg.v === null ? null : parseVoteState(msg.v));
        break;
      case 'travel':
        // The server is changing map: reconnect to play the next one.
        this.travel = { map: msg.map };
        this.hud.showMessage(`Next map: ${msg.map}`, 3);
        this.exit('travel');
        break;
      case 'stats':
        this.serverStats = msg;
        this.noteIfSlow(msg);
        break;
      case 'pings':
        this.hud.setPings(msg.p);
        break;
      case 'rules':
        // The host restarted with new rules (score limit, time…), or changed a live one.
        if (this.rules && msg.rules.mode === this.rules.mode) {
          const before = this.map ? weaponSetInPlay(this.rules, this.map)?.id : undefined;
          this.rules = msg.rules;
          this.view.keepBodies = waveEnemies(msg.rules) !== null;
          // Another weapon set: its guns load now, before a pickup or your next life shows one mid-fight, and grenades
          // wear its looks from now on.
          if (this.map && weaponSetInPlay(msg.rules, this.map)?.id !== before) {
            this.view.setWeaponSetLook(weaponSetInPlay(msg.rules, this.map)?.id);
            this.loadSetGuns();
          }
          // A new match with another weather (the host's Host tab: it waits for the next match).
          if (this.map) this.applyWeather(msg.rules, this.map);
          // And another day cycle (the Host tab's Day cycle, played from the restart or the next round on this map).
          if (this.map) this.applyDayCycle(msg.rules, this.map);
        }
        break;
      case 'pong':
        break;
    }
  }

  /** The player has been in play (had the mouse, or touch play on) this session: losing it since is a pause. */
  private engaged = false;
  /** The page's own way to ask for the mouse (Resume's, a click's), for a key or a controller's button at "Click to fight". */
  private takeMouse: (() => void) | null = null;
  /** "Click to fight": one small line over the view before the first time in play (no pause menu then). */
  private fightHint: HTMLElement | null = null;
  private fightPad: boolean[] = [];

  private showFightHint(on: boolean): void {
    if (!on && !this.fightHint) return;
    if (!this.fightHint) {
      const el = document.createElement('div');
      el.id = 'fight-hint';
      el.className = 'fight-hint';
      el.setAttribute('role', 'status');
      $('hud').append(el);
      this.fightHint = el;
    }
    const pad = seatPad(this.input.padChoice);
    this.fightHint.textContent = this.touch ? 'Tap to fight' : pad ? `Click or press ${padWords('A', pad.id)} to fight` : 'Click to fight';
    this.fightHint.hidden = !on;
  }

  /** At "Click to fight", a controller's A or Start takes the mouse, as the pause menu's Resume did. */
  private pollFightPad(): void {
    if (!this.fightHint || this.fightHint.hidden) return;
    // In play by another way (a test's touch play, a lock no event has told us of yet): the line goes.
    if (this.input.locked) return this.updatePause();
    const pad = seatPad(this.input.padChoice);
    if (!pad) return;
    const down = pad.buttons.map((b) => b.pressed);
    if ((down[0] && !this.fightPad[0]) || (down[9] && !this.fightPad[9])) this.takeMouse?.();
    this.fightPad = down;
  }

  /** The loading screen is up (from the session's start until the match is loaded): no pause menu over it. */
  private loadingUp = true;
  /** The board on the loading screen: since when (performance.now), 0 while it isn't. */
  private stagedAt = 0;
  /** Esc was pressed while the pause menu waited (loading, the countdown): it shows from then on. */
  private pauseAsked = false;
  /** Split screen: the seat whose controller last pressed Menu (null: nobody since the menu last opened), and who paused. */
  private pauseAsk: { seat: number; at: number; frame: number } | null = null;
  /** Frames drawn (the pause's asker is told by frames as well as by the clock: a slow frame must not lose it). */
  private frameNo = 0;
  private pausedBy = 0;
  /** The pause menu's look rows, for whoever paused (set as the pause menu is wired). */
  private showMouse: () => void = () => {};
  /** The pause menu's Aim assist row, for whoever paused (set as the pause menu is wired). */
  private showAssist: () => void = () => {};
  /** The pause menu's third-person shoulder rows, for whoever paused. */
  private showShoulder: () => void = () => {};
  private boardUntil = 0;

  /** The match's goal and the Tab board join the loading screen (once). */
  private stageLoading(rules: MatchRules): void {
    if (this.stagedAt || !this.loadingUp) return;
    this.stagedAt = performance.now();
    this.hud.setLoadingCard({ goal: matchGoal(rules) });
    this.hud.stageLoading(true);
  }

  /** Loaded: the loading screen fades into the countdown, and the pause menu may show again. */
  private endLoading(): void {
    this.loadingUp = false;
    // From here a gun or vehicle whose file fails shows its stand-in at once.
    this.view.models.inPlay = true;
    // The board fades with the loading screen (hud.endLoading).
    this.boardUntil = performance.now() + loadingFadeMs();
    this.hud.endLoading();
    this.updatePause();
  }

  /**
   * Load what the match needs before saying we're ready: everyone's characters
   * (players and bots, from the roster), the weapon models we start with and
   * can pick up, mounted guns and vehicles, and the scene's textures and
   * shaders. The server holds the countdown until every player is ready (or
   * gives up waiting), so nobody starts while others still load.
   */
  /**
   * The loading gate's warm-up against the start of play (page clock, ms; null: not yet), for the perf recorder
   * (bodyReadiness.ts; GPT MASTER.md "Safari on Mac"). Recording only: the gate and the warm-up don't read it.
   */
  private warmTimes: { doneAt: number | null; playAt: number | null } = { doneAt: null, playAt: null };

  private async prepareMatch(): Promise<void> {
    const map = this.map;
    const rules = this.rules;
    if (!map || !rules) return;
    const warmTimes = (this.warmTimes = { doneAt: null as number | null, playAt: null as number | null });
    const t0 = performance.now();
    // The roster comes straight after the welcome.
    for (let i = 0; i < 40 && this.looks.size === 0; i++) await new Promise((r) => setTimeout(r, 50));
    const jobs: Promise<unknown>[] = [];
    // The structures round your team's spawns (spawnView.ts): the start waits for them too, with a line under the bar.
    // (Your team comes with the roster, a moment after the looks: wait at most ROSTER_TEAM_WAIT_MS for it, by the clock.
    // A spectator has no team and never gets one: the start doesn't wait for it, nor for its own spawns; counted in
    // tries of 50 ms, a busy load's slow timers made that wait 26 s, past the host's start wait.)
    while (this.teamIds && !this.spectator && !this.hud.team(this.slot) && !this.closed && performance.now() - t0 < ROSTER_TEAM_WAIT_MS) await new Promise((r) => setTimeout(r, 50));
    const gate = (this.view.spawnGate = SpawnGate.of(this.view.structures, teamSpawns(map.entities, this.hud.team(this.slot)?.id ?? null), (done, total) => started || this.hud.setLoadingDetail(spawnGateLine(done, total))));
    this.hud.setLoadingDetail(spawnGateLine(0, gate.total));
    jobs.push(gate.all);
    // What you'll see first downloads first: your own body, then everyone's in the match (the roster's looks, and
    // the bots' as they join), and only then the map's props, the guns and the other models, a couple at a time
    // beside them (content/loadOrder.ts). On a first visit they all shared the line at once, and the bots stayed
    // capsules for half a minute of play (owner, 2026-11-27). The hold starts at the welcome, before the map builds
    // (its props and every gun: MATCH_CHARACTERS_FIRST_MS); the start gate's own cap (25 s) is as it was.
    // Roulette: the cards everyone is dealt next as well (the spawn events name them), so the first lives load with the map.
    const mine = this.looks.get(this.slot);
    for (const look of new Set([...(mine ? [mine] : []), ...this.looks.values(), ...this.rlUpcoming])) jobs.push(this.view.characters.preload({ look }));
    jobs.push(this.view.characters.preload({ npc: { color: '#888888', scale: 1, female: true } }));
    // The zombies' six characters, loaded before the first wave: a zombie whose model was still on its way was a
    // capsule, and one shot in that state dropped like a box (owner, 2026-11-12).
    const waves = waveEnemies(rules);
    const zombies = waves === 'zombies' || waves === 'mixed' || turnedOn(rules) || map.entities.some((e) => e.kind === 'encounter' && (e.roster?.zombie ?? 0) > 0);
    if (zombies) for (const look of ZOMBIE_LOOKS) jobs.push(this.view.characters.preload({ look }));
    // Soldiers in the waves likewise (sim/holdout.ts; none in any other match).
    const soldiers = NPC_ROLES.filter((role) => waveLook(rules, role));
    for (const role of soldiers) jobs.push(this.view.characters.preload({ look: waveLook(rules, role)! }));
    // NPCs drawn as a creature original's look (goblins, boglurkers…) in this map's encounters.
    for (const role of NPC_ROLES) {
      const look = NPC_ROLE_SPECS[role].look;
      if (look && map.entities.some((e) => e.kind === 'encounter' && (e.roster?.[role] ?? 0) > 0)) jobs.push(this.view.characters.preload({ look }));
    }
    const models = new Set<string>();
    // The weapon set's (sim/weaponSets.ts): its spawn weapons (Standard: the mode's own), random spawn guns, sniper gun
    // and what its pickups hold.
    const set = weaponSetInPlay(rules, map);
    const spawnGuns = set ? setSpawnWeapons(set, rules) : rules.startingWeapons;
    for (const id of spawnGuns) models.add(getWeapon(id).view.model);
    for (const id of set ? (setWeaponsInPlay(set, rules) ?? []) : []) models.add(getWeapon(id).view.model);
    // The characters' thematic loadouts in the match (sim/characterLoadouts.ts: they replace spawn guns where a set
    // deals them) and, with classes, every class's weapons: what spawns put in hands besides the set's.
    const gun = (id: string) => {
      try {
        models.add(getWeapon(id).view.model);
      } catch {
        // (A weapon gone from the tables: nothing to load.)
      }
    };
    if (set) for (const look of new Set([...this.looks.values(), ...this.rlUpcoming])) for (const id of thematicLoadout(look) ?? []) gun(id);
    if (classesInPlay(rules)) for (const c of Object.values(CLASS_DEFS)) for (const id of c.weapons) gun(id);
    for (const role of soldiers) gun(NPC_ROLE_SPECS[role].weapon);
    // Your starting guns' sharper copies for your own hands (Medium, High: View.sharpenViewmodel) come in with the
    // loading screen, as you hold them at once; a gun picked up later fetches its own then.
    for (const id of spawnGuns) {
      const held = heldModel(getWeapon(id), this.view.heldTier);
      if (held) jobs.push(this.view.models.load(held).catch(() => undefined));
    }
    // Throwables' models (content/throwables.json `view`, as the weapon set shows them: its `looks`): the grenade
    // everyone may start with (the set's first, else the frag) and what grenade pickups may hold, loaded and warmed like
    // the guns, so the first one in a hand, in the air or on the ground is no stall mid-fight. Every life is dealt one
    // of the set's grenades (weaponSets.ts throwableFor), so any of them may be the first in a hand.
    const thrown = new Set<string>();
    const look = set?.id;
    if (rules.startingGrenades > 0) {
      for (const kind of (set && setThrowables(set)) || ['frag' as const]) {
        const model = throwableModel(kind, look);
        if (model) thrown.add(model);
      }
    }
    for (const e of map.entities) {
      if (e.kind !== 'pickup') continue;
      const item = getItem(e.item);
      if (item?.effect.kind !== 'throwable') continue;
      for (const it of setPickupPool(set, e, !!rules.mixPickups) ?? [item]) {
        const model = it.effect.kind === 'throwable' ? throwableModel(it.effect.throwable, look) : null;
        if (model) thrown.add(model);
      }
    }
    for (const m of thrown) models.add(m);
    for (const e of map.entities) {
      if (e.kind === 'pickup') {
        if (isAmmoBoxPickup(e)) models.add(AMMO_BOX_MODEL);
        const fx = getItem(e.item)?.effect;
        // Whatever a random (or mixed-up, or weapon set's) weapon pickup may roll, so a respawn never loads a model
        // mid-fight; the weapon placed there only while it stays as placed.
        const pool = setPickupPool(set, e, !!rules.mixPickups);
        if (fx?.kind === 'weapon' && !pool) models.add(getWeapon(fx.weapon).view.model);
        for (const item of pool ?? []) if (item.effect.kind === 'weapon') models.add(getWeapon(item.effect.weapon).view.model);
      }
      if (e.kind === 'mount') {
        const def = getMountDef(e.model);
        if (def) models.add(def.model);
        // Its separate tires too (MountDef.wheels: the off-road tire), so a vehicle never stands on bare hubs at the start.
        if (def?.wheels) models.add(def.wheels.model);
      }
      // The plane or dropship flying a drop route (riders start in it).
      if (e.kind === 'airplane') models.add(airCraftDef(e.craft).model);
    }
    for (const m of models) jobs.push(this.view.models.load(m).catch(() => undefined));
    // Every shader the match will need (a character of each look, every effect), built before the start:
    // the first sight of a model or an effect mid-fight otherwise stalled on it (GameView.prewarm).
    const looks: AvatarSpec[] = [...new Set([...this.looks.values(), ...this.rlUpcoming, ...(zombies ? ZOMBIE_LOOKS : []), ...soldiers.map((role) => waveLook(rules, role)!)])].map((look) => ({ look }));
    // The mannequin NPCs (an encounter's troopers, gunners, heavies; Hostage Rescue's hostages), both the male and the
    // female (half of each squad): never anyone's look, so their bodies weren't warmed, and the first one seen past the
    // low-detail distance built its program in the fight (e2e warmvariants, the training range's encounter).
    const mannequins = rules.mode === 'core.hostage' || NPC_ROLES.some((role) => role !== 'zombie' && !isCreature(role) && !NPC_ROLE_SPECS[role].look && map.entities.some((e) => e.kind === 'encounter' && (e.roster?.[role] ?? 0) > 0));
    if (mannequins) looks.push({ npc: { color: '#888888', scale: 1, female: false } }, { npc: { color: '#888888', scale: 1, female: true } });
    // (The gate waits for it 8 s at most: a slow machine finishes it in the background, out of sight.)
    // Every gun the match can put in a hand (starting weapons, pickups and what they may roll), as held and as yours.
    const allGuns = [...models].filter((m) => WEAPONS_BY_SLOT.some((w) => w.view.model === m) || thrown.has(m));
    // A lean range (alone: the Practice range, Test my loadout; docs/PERF_96.md "The lean range"): the start waits only
    // for the guns you hold at once (your spawn guns, the Armory's pick, your class's, the grenades); the racks' other
    // guns warm out of sight once you're in, one by one, so the first one you take builds nothing either.
    const lean = !!this.opts.range && perfOn('rangelean');
    const firstGuns = new Set<string>([...spawnGuns, ...(this.opts.rangeHand ? [this.opts.rangeHand] : []), ...(rules.classes ? (CLASS_DEFS[this.opts.career?.favClass() as keyof typeof CLASS_DEFS]?.weapons ?? []) : [])].flatMap((id) => {
      try {
        return [getWeapon(id).view.model];
      } catch {
        return [];
      }
    }));
    const guns = lean ? allGuns.filter((m) => firstGuns.has(m) || thrown.has(m)) : allGuns;
    const later = lean ? allGuns.filter((m) => !guns.includes(m)) : [];
    let started = false;
    // The gate waits for the warm-up's files (a first visit downloads every look in the match and every gun: the
    // overall cap below still holds), then gives its shader builds 8 s: a slow GPU finishes those out of sight after
    // the start. Round 3 counted the 8 s from the warm-up's start, so on a first visit the files came in after the
    // gate and the spawn wave built its shaders in the first seconds of play (docs/PERF_96.md, "Performance round 4").
    // (Each wait here ends as the match is left too: view.ts `left`.)
    const left = this.view.left;
    let filesIn: () => void = () => {};
    const loaded = new Promise<void>((r) => (filesIn = r));
    const warm = this.view.prewarm(looks, guns, () => !started && !this.closed, () => filesIn(), { own: mine, yours: firstGuns });
    void warm.then(
      () => void (warmTimes.doneAt = performance.now()),
      () => {},
    );
    if (later.length)
      void warm.then(async () => {
        for (let i = 0; i < later.length && !this.closed; i += 4) await this.view.prewarm([], later.slice(i, i + 4), () => false, undefined, { gunsOnly: true });
      });
    jobs.push(Promise.race([warm, left, Promise.race([loaded, left, new Promise((r) => setTimeout(r, 20000))]).then(() => new Promise((r) => setTimeout(r, 8000)))]));
    let done = 0;
    const total = jobs.length + 2;
    // A file that finishes after the start (see the cap below) must not bring the loading screen back over the game.
    // Halfway through, the match's goal and the Tab board join the loading screen (the look at the teams blends into
    // the load instead of adding a wait: owner, 2026-11-18).
    const tick = () => {
      if (started || this.closed) return;
      done++;
      this.hud.setLoadingProgress(0.25 + (0.75 * done) / total);
      if (done / total >= 0.5) this.stageLoading(rules);
    };
    // (A slow load stages it after a few seconds whatever the bar says, so the board is there to look at.)
    void Promise.race([left, new Promise((r) => setTimeout(r, LOADING_STAGE_AFTER_MS))]).then(() => started || this.closed || this.stageLoading(rules));
    const all = Promise.all([...jobs.map((j) => j.then(tick, tick)), this.view.scene.whenReadyAsync().then(tick, tick), this.view.city.ready.then(tick, tick)]);
    // Never stall the start on one slow file.
    await Promise.race([all, left, new Promise((r) => setTimeout(r, 25000))]);
    // The structures in view of your spawn have a longer cap of their own (SPAWN_GATE_CAP_MS from the welcome, inside
    // the server's START_WAIT_SECONDS): a first visit's slow line draws the spawn whole, a failed file never holds it.
    if (!this.closed) await Promise.race([gate.wait(SPAWN_GATE_CAP_MS, t0), left]);
    started = true;
    if (this.closed) return;
    warmTimes.playAt = performance.now();
    // From here a character's map that still comes in (a late look, a near body's sharp copy) goes to the card a map a
    // frame (game/charWarmup.ts).
    if (perfOn('charwarm')) uploadSpread.setActive(true);
    this.hud.setLoadingDetail('');
    // Character files still on their way keep the other models behind them; new ones from here don't (loadOrder.ts).
    this.view.loadOrder.settle();
    // Loaded. A board that has only just appeared stays a moment, so it can be read, before the countdown (not in
    // MapMaker's Test or a browser test: nothing to wait for there).
    // (Nor on a lean range: a board of one, nothing to read.)
    if (!this.opts.exitOnF5 && !testMode() && !(this.opts.range && perfOn('rangelean'))) {
      this.stageLoading(rules);
      const hold = this.stagedAt + LOADING_BOARD_HOLD_MS - performance.now();
      if (hold > 0) await new Promise((r) => setTimeout(r, hold));
      if (this.closed) return;
    }
    // Roulette: the cards further ahead, now the match has its files.
    for (const look of this.rlLater ?? []) {
      if (this.rlLoaded.has(look)) continue;
      this.rlLoaded.add(look);
      void this.view.characters.preload({ look });
    }
    this.rlLater = null;
    // What loading left behind goes now, not in the fight (cleanStart.ts; nothing waits for it).
    cleanStart();
    this.endLoading();
    this.opts.transport.sendReady();
  }

  /**
   * The day cycle (game/dayCycleView.ts): the time from the match clock (the snapshots' tick: every player the same,
   * no extra traffic), night sight for a character that sees in the dark, and at dusk and dawn the ambience bed for the
   * hour (the woods' crickets after dark): the old bed fades out as the new one fades in.
   */
  /** Whether the HUD's night sight parts may be up (hidden again once the day cycle goes). */
  private nightSightShown = false;

  private updateDayCycle(now: number): void {
    const dc = this.view.dayCycle;
    if (!dc || !this.map) {
      if (this.nightSightShown) this.hud.setNightSight(0, 0, false);
      this.nightSightShown = false;
      return;
    }
    const tick = this.interp.renderTick(now);
    if (!Number.isFinite(tick)) return;
    const look = this.looks.get(this.slot);
    dc.seesInDark = dc.testSeesInDark ?? (!this.spectator && seesInDark(look));
    dc.update(Math.max(0, tick) / TICK_RATE, now);
    // Night sight you notice (nightSightCue.ts): at dusk and dawn the "eyes adjusting" cue and its quiet eye sound by
    // the character's type; the HUD's icon by the health readout while it's on. Only your own view.
    if (dc.sightSwitched) this.opts.audio.play(NIGHT_CUE_SOUNDS[nightCueVoice(look)], dc.sightSwitched === 'off' ? { gain: 0.7, rate: 0.92 } : {});
    this.hud.setNightSight(dc.nightSight, dc.sightCue.level, reduceFlashing());
    this.nightSightShown = true;
    const dark = cricketsAt(dc.sunHours);
    if (this.ambienceDark !== null && dark !== this.ambienceDark) {
      this.ambienceDark = dark;
      const bed = new AmbienceBed(this.opts.audio, { ...this.map, timeOfDay: dc.sunHours });
      if (bed.id !== this.ambience?.id) {
        this.ambience?.stop();
        this.ambience = bed;
      }
    }
  }

  /**
   * The match's day cycle changed on this map (the host's rules for a restart or the next round: no new welcome).
   * Before, only the welcome set the cycle up, so a cycle the host chose for the next match never moved the sun.
   */
  /** Browser tests and automated runs hold the default cycle still (map/dayCycle.ts matchDayCycle's pinDefault). */
  private get pinDayCycle(): boolean {
    return testMode() !== null || (typeof navigator !== 'undefined' && navigator.webdriver === true);
  }

  private applyDayCycle(rules: MatchRules, map: MapDocument): void {
    const sky = resolveBackdrop(map).sky;
    const minutes = matchDayCycle(rules, map, sky, this.pinDayCycle);
    const start = cycleStartHours(map, sky);
    const dayStart = minutes > 0 && start !== null ? start : null;
    this.view.changeDayCycle(dayStart !== null ? { start: dayStart, minutes } : null);
    // (The bed playing is the map's time's, the cycle's start: updateDayCycle swaps it when the clock crosses dusk or dawn.)
    if (dayStart !== null && this.dayStart === null) this.ambienceDark = cricketsAt(dayStart);
    if (dayStart === null) this.ambienceDark = null;
    this.dayStart = dayStart;
  }

  /** The weapon set's guns (a host switched sets mid-match), loaded in the background. */
  /** The match's weather (the host's choice, else the map's), drawn and heard; set again only when it changed. */
  private applyWeather(rules: MatchRules, map: MapDocument): void {
    // The map's clouds come along unless the host chose another weather (map/clouds.ts).
    const w = withClouds(matchWeather(rules, map), map, isWeatherChoice(rules.weather));
    const key = JSON.stringify(w);
    if (key === this.weatherKey) return;
    this.weatherKey = key;
    this.view.setWeather(w);
  }

  private loadSetGuns(): void {
    const map = this.map;
    const rules = this.rules;
    const set = map && rules ? weaponSetInPlay(rules, map) : null;
    for (const id of set && rules ? (setWeaponsInPlay(set, rules) ?? []) : []) void this.view.models.load(getWeapon(id).view.model).catch(() => undefined);
  }

  /** Your favourite class's index in CLASS_IDS (the class screen marks it ★), or -1. */
  private favClassIndex(): number {
    return CLASS_IDS.indexOf(this.opts.career?.favClass() as (typeof CLASS_IDS)[number]);
  }

  /**
   * Split screen (docs/SPLIT_SCREEN.md, step 2): the screen's players after the first (seatPlayer.ts). The first is
   * this session's own player, as ever; a match with one seat has none here and runs as it always did.
   */
  private others: SeatPlayer[] = [];
  /** Every seat's predicted player on this screen: the first's, then the further seats' (those that have one yet). */
  private seatLocals(): LocalPlayer[] {
    const all = this.local ? [this.local] : [];
    for (const o of this.others) if (o.seat.local) all.push(o.seat.local);
    return all;
  }
  /** The scenario's marked objective (the first active one that points at something), for every seat's marker. */
  private objectivePoint: Vec3 | null = null;
  /** The map the minimaps draw (a seat that sits down later gets it too). */
  private minimapMap: MapDocument | null = null;
  private couchInfo: { teams: Parameters<Hud['setTeams']>[0]; mode: string; map: string } | null = null;
  private undoSplit: (() => void) | null = null;
  /** Three on this screen: the shared panel in the fourth quarter (couch.ts splitHud). */
  private couchPanel: CouchPanel | null = null;
  /** What it says, as last written. */
  private couchGoal = '';
  /** Three or four players on this screen: each view a quarter (mapToggle.ts). */
  private quarter = false;
  /** Three or four views: whether frames miss the floor with every cut made (floorScale.ts), or null. */
  private floorWatch: FloorWatch | null = null;

  /**
   * The map three on this screen share (docs/SPLIT_SCREEN.md, "Three players"): north up, each of you as an arrow in your
   * seat's colour with your number in it, and the objectives everybody may see (sharedMap.ts).
   */
  private drawCouchPanel(local: LocalPlayer): void {
    const arrows: MapArrow[] = [];
    // (One an EMP has jammed: not their own arrow; the others' and the marks belong to everybody.)
    if (local.alive && !this.hud.emp.out) arrows.push({ x: local.eye.x, z: local.eye.z, yaw: this.input.yaw, color: SEAT_COLORS[0], label: '1' });
    this.others.forEach((o, k) => {
      const l = o.seat.local;
      if (l?.alive && !o.seat.hud.emp.out) arrows.push({ x: l.eye.x, z: l.eye.z, yaw: o.seat.input.yaw, color: SEAT_COLORS[k + 1]!, label: String(k + 2) });
    });
    this.hud.minimap.drawShared(this.couchPanel!.map, this.panelScale, arrows, this.modeHud?.sharedMarks() ?? []);
  }
  /** The shared map's pixels to a CSS px: the screen's own, up to twice (sizeCouchMap). */
  private panelScale = 1;
  private sizeCouchMap(): void {
    const map = this.couchPanel?.map;
    if (!map) return;
    this.panelScale = Math.max(1, Math.min(2, devicePixelRatio || 1));
    this.hud.minimap.sizeShared(map, Math.round(map.clientWidth * this.panelScale), Math.round(map.clientHeight * this.panelScale));
  }

  /** The match is loaded and the first player is in: the screen's other players sit down (a match on this machine only). */
  private sitCouch(ask = true): void {
    const transport = this.opts.transport;
    const n = transport.addSeat ? couchSeats() : 1;
    if (n <= 1) return;
    // (The couch screen's controllers when it chose them, else in order. A chosen one not there keeps its seat, which
    // waits for a controller: padOwners.ts; GPT audit I01.)
    const connected = standardPads();
    const chosen = lineupPads(n, connected);
    const owners = new PadOwners(chosen?.pads ?? defaultPads(n, connected), [...(navigator.getGamepads?.() ?? [])], chosen?.missing ?? []);
    const signal = this.watchPads(owners);
    const pads = Array.from({ length: n }, (_, i) => owners.padOf(i));
    this.input.padChoice = pads[0]!;
    // (Their key hints go by their own device from here: inputMode.ts hintMode.)
    setFirstPad(pads[0]!);
    const { boxes, panel, undo } = splitHud(n);
    // Three and four: the calm effects whatever the setting (reduceFlashing.ts setCalmViews).
    setCalmViews(n >= 3);
    this.undoSplit = undo;
    this.couchPanel = panel;
    this.couchGoal = '';
    if (panel) {
      this.sizeCouchMap();
      window.addEventListener('resize', () => this.sizeCouchMap(), { signal });
    }
    this.view.setSeats(n);
    $('two-layout-row').hidden = n !== 2;
    if (n === 2) {
      // One above the other or side by side: the choice in Options → Display, or by the window's shape.
      const lay = () => {
        const side = sideBySide(2, loadTwoLayout(), innerWidth, innerHeight, isTouchDevice());
        layTwoHuds(side);
        this.view.setSideBySide(side);
      };
      lay();
      window.addEventListener('resize', lay, { signal });
      window.addEventListener(TWO_LAYOUT_EVENT, lay, { signal });
    }
    this.floorWatch = n >= 3 && perfOn('splitscale') ? new FloorWatch(n) : null;
    this.quarter = quarterView(n);
    this.hud.minimap.show(mapsAtStart(this.quarter).mini);
    if (n === 2) this.hud.minimap.ring = SEAT_COLORS[0];
    const host: SeatHost = {
      view: this.view,
      transport,
      canvas: this.opts.canvas,
      phase: () => this.phase,
      timeLeft: () => this.timeLeft,
      winner: () => this.winner,
      winWhy: () => this.winWhy,
      rules: () => this.rules,
      nameNpcs: (hud) => this.nameNpcs(hud),
      scores: () => this.scores,
      allied: () => this.allied,
      playing: () => !this.closed && !this.loadingUp && $('pause').hidden,
      classesOn: () => this.classesOn,
      classesFull: (slot: number, current: number | null) => this.classesFull(slot, current),
      makeLocal: (slot: () => number, hud: Hud) => this.makeLocal(slot, hud),
      poses: () => this.interp.sample(performance.now()),
      minimapBlips: (slot, hud, poses, uav, pings, squad) => this.minimapBlips(slot, hud, poses, uav, pings, squad),
      squadMate: (slot, hud) => ({ slot, name: hud.name(slot), look: this.looks.get(slot), hp: this.hp.get(slot) ?? 1, alive: this.alive.get(slot) ?? true }),
      portraitOf: (look) => this.opts.portraitOf?.(look) ?? Promise.reject(new Error('no portraits')),
      objectivePoint: () => this.objectivePoint,
      useWorld: () => this.useWorld(),
      mounts: () => this.mounts?.mounts ?? null,
      freeBounds: () => this.freeBounds,
      knowsShoulder: () => this.knowsShoulder,
      muted: (slot) => this.mutedSlot(slot),
      health: (slot) => this.hp.get(slot),
      hitFeedback: (hud, hits) => this.hitFeedback(hits, hud),
      sizeOf: (slot) => this.sizeOf(slot),
      captions: (box: HTMLElement, who: CaptionEar) => {
        const c = new SoundCaptions(this.opts.audio, this.relationOf(() => who.self()), () => box, undefined, who);
        if (testMode()) c.log = [];
        return c;
      },
      aimAssist: (input, slot, eye, dt, now) => this.aimAssist(input, slot, eye, dt, now),
      sounds: (slot, head) => this.sfx.seat(slot, head),
      frameTime: () => this.frameEwma,
      quarter: () => this.quarter,
      spectateRule: (pureSpectator) => {
        const local = this.opts.transport instanceof LocalTransport;
        return spectateRule({ teamMode: !!this.rules && hasSides(this.rules), pureSpectator, offline: local, runsMatch: local || this.hostState !== null });
      },
    };
    this.others = boxes.map((box, k) => new SeatPlayer(k + 1, host, box, pads[k + 1]!));
    if (this.minimapMap) for (const o of this.others) o.seat.hud.minimap.setMap(this.minimapMap);
    if (ask) this.askPlaces();
    this.input.onMenu = () => (this.pauseAsk = { seat: 0, at: performance.now(), frame: this.frameNo });
    for (const o of this.others) if (o.seat.input) o.seat.input.onMenu = () => (this.pauseAsk = { seat: o.index, at: performance.now(), frame: this.frameNo });
    (window as unknown as { __couch?: unknown }).__couch = { seats: this.others, count: n, pads: () => ({ pads: this.others.map((o) => o.seat.input?.padChoice), first: this.input.padChoice, lost: this.padOwners?.lostSeats() ?? [] }) };
    if (owners.lostSeats().length) this.padsLost(owners.lostSeats());
  }

  /** The screen's other players ask the host for their places. */
  private askPlaces(): void {
    for (const o of this.others) {
      const card = couchLineup()?.[o.index];
      const op = seatPicks(card?.sight, card?.picks);
      this.seatOptics.set(o.index, op ?? {});
      this.opts.transport.addSeat!(o.index, seatName(o.index), card?.look, op);
    }
  }

  /** `owners` keep the controllers from now; what listens for as long as they do hangs on the signal given back. */
  private watchPads(owners: PadOwners): AbortSignal {
    this.padsAbort?.abort();
    this.padsAbort = new AbortController();
    this.padOwners = owners;
    window.addEventListener('gamepaddisconnected', (e) => owners.drop(e.gamepad.index), { signal: this.padsAbort.signal });
    return this.padsAbort.signal;
  }

  /*
   * A second player sits down in the running match, or leaves it (docs/design/2026-12-26-couch-midmatch.md, step 1): the
   * pause menu's Match tab has the line (couchJoin.ts).
   */

  /** Player 1, on the keyboard, asked for a player; leaving was pressed once; why the last one couldn't sit down. */
  private couchAsked = false;
  private couchSure = false;
  private couchRefused: string | null = null;
  /** Somebody sat down in the match and the host hasn't answered yet. */
  private couchJoining = false;
  private couchSatAt = 0;
  /** Play was asked for (Resume, Respawn…) while the last picture is held over a change of views. */
  private playAsked = false;

  /** Change the views under the last picture; until they are there the pause menu stays (input.ts `blocked`). */
  private changeViews(change: HeldChange): void {
    if (this.held.over(change)) this.input.blocked = true;
  }

  /** The new views are there and the picture dissolves: whoever asked for play while it was held is in play now. */
  private viewsReady(): void {
    const asked = this.playAsked;
    this.playAsked = false;
    this.input.blocked = false;
    if (this.closed) return;
    // (The mouse went again, or the browser refused it so soon after an Esc.)
    if (asked && !this.input.locked) this.takeMouse?.();
    this.updatePause();
    // (Listening from now, as the line says.)
    this.couchPads();
    this.drawPause(true);
  }
  /** The last picture over the change of views (heldPicture.ts). */
  private readonly held: HeldPicture;

  /** While the line listens: player 1's own controller, and the free ones (padOwners.ts `open`). */
  private freePads: PadOwners | null = null;

  private couchLineUp(): boolean {
    const o = this.opts;
    return couchLineShown({ local: o.transport instanceof LocalTransport, special: !!(o.range || o.exitOnF5 || o.tutorial || o.story), playing: this.phase !== 'intermission' && !this.loadingUp, offered: splitScreenOffered(isTouchDevice(), standardPads().length), seats: 1 + this.others.length });
  }

  /**
   * Player 1's own controller as somebody sits down: the one they kept, else what they opened the menu with (menuPad: read
   * then, for the newcomer's first press makes theirs the last one used).
   */
  private ownPad(): 'none' | number {
    return this.padOwners ? this.padOwners.chosen(0) : this.menuPad;
  }
  private menuPad: 'none' | number = 'none';

  /** The line on the pause menu's Match tab, and while it asks for a player, one look at the free controllers. */
  private drawCouchLine(): void {
    const up = this.couchLineUp();
    $('pause-couch').hidden = !up;
    if (!up) return void (this.freePads = null);
    const ownPad = this.ownPad() !== 'none';
    // (Nothing to press while a change is under its picture: neither the button nor a controller's A is read then.)
    const busy = this.couchJoining && !this.playAsked ? `${seatName(1)} is joining…` : !this.held.busy ? null : this.others.length || this.couchJoining ? 'Getting both views ready…' : 'Getting your view ready…';
    const { text, button } = couchLineOf({ seats: 1 + this.others.length, ownPad, asked: this.couchAsked, busy, by: this.pausedBy, second: seatName(1), sure: this.couchSure, refused: this.couchRefused });
    const count = $('pause-couch-count');
    const act = $('pause-couch-act') as HTMLButtonElement;
    if (count.textContent !== text) count.textContent = text;
    if (act.textContent !== (button ?? '')) act.textContent = button ?? '';
    act.hidden = button === null;
  }

  /** One frame of the pause menu: while its line asks for a player, A on a free controller sits them down. */
  private couchPads(): void {
    const own = this.ownPad();
    const asks = !this.others.length && !this.held.busy && !this.couchRefused && this.pauseMenu.tab === 'match' && (own !== 'none' || this.couchAsked) && this.couchLineUp();
    if (!asks) return void (this.freePads = null);
    const pads = [...(navigator.getGamepads?.() ?? [])];
    if (!this.freePads) {
      this.freePads = new PadOwners([own], pads);
      this.freePads.open = true;
      return;
    }
    const { joined } = this.freePads.frame(pads);
    if (joined !== undefined) this.joinCouch(joined);
  }

  /** The line's button: ask for a player, or let the second one go (asked once). */
  private couchPressed(): void {
    if (this.held.busy) return;
    if (!this.others.length) {
      this.couchRefused = null;
      this.couchAsked = this.ownPad() === 'none';
      // (Listening from this moment, not from the next frame: a press on a slow page counts.)
      this.couchPads();
    } else if (!this.couchSure) this.couchSure = true;
    else this.leaveCouch();
    this.drawPause(true);
  }

  /** The player on controller `pad` sits down as player 2, in a bot's place. */
  private joinCouch(pad: number): void {
    const own = this.ownPad();
    this.freePads = null;
    this.couchAsked = false;
    this.couchJoining = true;
    // (Their place is asked for when their view can be drawn: the match goes on, and nobody is shot behind a picture.)
    this.changeViews({
      change: () => {
        seatSecond(own, newcomer(pad, loadGuests(currentAccount()?.sub ?? null)));
        this.sitCouch(false);
        this.showPauser();
      },
      views: () => this.askPlaces(),
      done: () => !this.couchJoining && this.others.every((o) => o.seat.local?.alive || performance.now() - this.couchSatAt > SAT_MS),
    });
    this.drawPause(true);
  }

  /** The second player leaves: a bot takes the place, the screen is player 1's again (`tell`: the host doesn't know yet). */
  private leaveCouch(tell = true): void {
    this.couchSure = false;
    // (Refused while their picture is held: that change is over, and this one goes under the same picture.)
    this.held.forget();
    this.changeViews({ change: () => this.unseatCouch(tell) });
  }

  private unseatCouch(tell: boolean): void {
    const own = this.ownPad();
    if (tell) this.opts.transport.dropSeat?.(1);
    unseatSecond();
    this.seatOptics.delete(1);
    this.couchJoining = this.couchSure = false;
    this.dropCouch(true);
    // Player 1 keeps the device they have: the controller that is free now must not play them too.
    const owners = new PadOwners([own], [...(navigator.getGamepads?.() ?? [])]);
    this.watchPads(owners);
    this.setSeatPad(0, owners.padOf(0));
    this.pausedBy = 0;
    this.showPauser();
    this.drawPause(true);
  }

  /** Each seat's controller kept through the match (padOwners.ts), and the browser's word that one went. */
  private padOwners: PadOwners | null = null;
  private padsAbort: AbortController | null = null;
  private padNoteAt = 0;

  /** Seat `i`'s input reads `pad` from now, starting afresh (nothing held carries over). */
  private setSeatPad(i: number, pad: PadChoice): void {
    const input = i === 0 ? this.input : this.others[i - 1]?.seat.input;
    if (!input) return;
    input.padChoice = pad;
    input.rebasePad();
    if (i === 0) setFirstPad(pad);
  }

  /**
   * Seats without their controller: the match pauses as the Menu button would pause it (the pause menu, that seat's
   * ask), and every view says who is waiting and how to play on (GPT audit I01: never a silent hand-over).
   */
  private padsLost(seats: readonly number[], pause = true): void {
    if (pause && seats.length) {
      this.pauseAsk = { seat: seats[0]!, at: performance.now(), frame: this.frameNo };
      if (document.pointerLockElement) document.exitPointerLock();
      if (this.input.touchEngaged) this.input.setTouchEngaged(false);
    }
    const text = seats.map((i) => `${seatName(i)}'s controller is disconnected`).join(' · ') + ': reconnect it and press A, or press A on a free controller';
    this.hud.showMessage(text, 5);
    for (const o of this.others) o.seat.hud.showMessage(text, 5);
    this.padNoteAt = performance.now();
  }

  /**
   * Alone again after somebody left, and back in play: any controller plays player 1 as before anybody sat down, once
   * nothing is held on it (the press or the stick that closed the menu, or that the one who left still holds, moves nobody).
   */
  private padBack(owners: PadOwners): boolean {
    const first = standardPads()[0];
    const own = owners.chosen(0);
    if (!$('pause').hidden || (own !== 'none' && own !== first)) return false;
    const pad = first === undefined ? null : navigator.getGamepads?.()[first];
    if (own === 'none' && pad && (pad.buttons.some((b) => b.pressed || b.value > 0.1) || pad.axes.some((v) => Math.abs(v) > 0.25))) return false;
    this.padOwners = null;
    this.padsAbort?.abort();
    this.padsAbort = null;
    this.input.padChoice = 'first';
    setFirstPad('first');
    if (own === 'none') this.input.rebasePad();
    return true;
  }

  /** One frame of the seats' controllers: one gone pauses and says so; A on a free one gives a waiting seat it. */
  private padsFrame(now: number): void {
    const owners = this.padOwners;
    if (!owners) return;
    if (!this.others.length && this.padBack(owners)) return;
    const change = owners.frame([...(navigator.getGamepads?.() ?? [])]);
    for (const i of change.lost) this.setSeatPad(i, owners.padOf(i));
    for (const f of change.found) {
      this.setSeatPad(f.seat, owners.padOf(f.seat));
      const hud = f.seat === 0 ? this.hud : this.others[f.seat - 1]?.seat.hud;
      hud?.showMessage(`${seatName(f.seat)}: this controller is yours`, 3);
    }
    const lost = owners.lostSeats();
    if (change.lost.length) this.padsLost(lost);
    else if (lost.length && now - this.padNoteAt > 5000) this.padsLost(lost, false);
  }

  /**
   * Where this screen hears from, for the looping sounds' reach (loopAudio.ts): `first`, the first player's place, or
   * on a shared screen every local player's.
   */
  /**
   * The indoor levels the map's beds take: the first player's, and on a shared screen each other player's at their own
   * ears (SS-BEDS: before, a second player in a hall heard the campus alone). Solo, the first player's alone.
   */
  private bedIndoorLevels(): number | number[] {
    if (!this.others.length) return this.listenerRoom.level;
    const now = performance.now();
    const out = [this.listenerRoom.level];
    this.others.forEach((o, i) => {
      const e = o.ear();
      if (!e) return;
      const room = (this.seatRooms[i] ??= new ListenerRoom((at) => this.view.roomShape(at)));
      room.update(e.pos, now);
      out.push(room.level);
    });
    return out;
  }

  private earPlaces(first: Vec3): Vec3 | Vec3[] {
    if (!this.others.length) return first;
    const out = [first];
    for (const o of this.others) {
      const e = o.ear();
      if (e) out.push(e.pos);
    }
    return out;
  }

  /** The screen's other players leave with the match (or before the next one is set up). */
  private dropCouch(keep = false): void {
    if (!this.others.length && !this.undoSplit && !this.padOwners) return;
    for (const o of this.others) o.dispose();
    this.others = [];
    this.seatRooms.length = 0;
    // (One pair of ears again: the first player's.)
    this.opts.audio.setEars([]);
    this.undoSplit?.();
    this.undoSplit = null;
    $('two-layout-row').hidden = true;
    this.couchPanel = null;
    setCalmViews(false);
    this.floorWatch = null;
    setRenderRatioCap(null);
    this.quarter = false;
    this.hud.minimap.show(true);
    this.hud.minimap.ring = RING;
    this.input.padChoice = 'first';
    setFirstPad('first');
    this.padOwners = null;
    this.padsAbort?.abort();
    this.padsAbort = null;
    this.input.onMenu = null;
    this.pauseAsk = null;
    this.view.setSeats(1, keep);
    this.view.setSideBySide(false);
    delete (window as unknown as { __couch?: unknown }).__couch;
  }

  /** A further seat's local player: the same world, map and rules as the first's (the welcome's setup). */
  private makeLocal(slot: () => number, hud: Hud): LocalPlayer | null {
    const first = this.local;
    const rules = this.rules;
    if (!first || !rules) return null;
    const local = new LocalPlayer(first.physics);
    local.pads = first.pads;
    local.ladders = first.ladders;
    local.ziplines = first.ziplines;
    local.team = () => hud.team(slot())?.id ?? (rules.mode === 'core.coop' ? 'players' : null);
    local.look = () => this.looks.get(slot());
    // Their own sights (the host's roster has them: optics.ts picksFor), not the page player's.
    local.picks = () => picksFor(slot());
    local.scale = this.sizeOf(slot());
    local.gravity = first.gravity;
    local.rules = first.rules;
    local.combat = first.combat;
    local.liquids = first.liquids;
    local.gravityZones = first.gravityZones;
    local.portals = first.portals;
    if (first.platforms) local.platforms = first.platforms;
    if (first.barrels && this.scenario) local.barrels = new BarrelGive(this.scenario, first.physics);
    if (first.portalOn) local.portalOn = first.portalOn;
    local.zones = first.zones;
    return local;
  }

  /** Everyone on one side against NPCs (co-op missions and Zombies). */
  private get allied(): boolean {
    return this.rules?.mode === 'core.coop' || (this.rules?.mode === 'core.zombies' && !turnedOn(this.rules)) || this.rules?.mode === 'core.horde';
  }

  /**
   * Walking into a prize bubble (within PRIZE_REACH of its middle, alive, not spectating) finds it: kept with your career
   * at once, the bubble gone from your view, and its reward shown after the match (the post-match screen). Nothing else
   * shows during play.
   */
  private touchPrizes(): void {
    const me = this.local;
    if (!me?.alive || this.spectator || this.phase !== 'playing') return;
    const { x, y, z } = me.state.pos;
    for (const p of this.prizes) {
      // (Your middle: the bubble floats at chest height.)
      if (Math.hypot(p.at[0] - x, p.at[1] - (y + 1), p.at[2] - z) > PRIZE_REACH) continue;
      this.prizes = this.prizes.filter((q) => q.key !== p.key);
      this.view.scenario.prizeFound(p.key);
      // The synth Bubble (owner, 2026-12-01): a wobbling upward bloop as the bubble pops (content/sounds.json pickup.prize).
      this.opts.audio.play('pickup.prize', { at: { x: p.at[0], y: p.at[1], z: p.at[2] } });
      if (this.opts.career?.find?.(p.key)) this.matchFinds.push(p.key);
      return;
    }
  }

  /** A wave mode's waves survived at the end (an overrun mid-wave doesn't count that wave), or undefined in other modes. */
  private wavesSurvived(): number | undefined {
    const zb = this.lastWaves;
    if (!zb) return undefined;
    return Math.max(0, zb[2] > 0 ? zb[0] : zb[0] - 1);
  }

  /** Zombies: the wave and how many are left (or the countdown to the next wave) under the mode name. */
  private zombieHud(zb: [number, number, number, number] | undefined): void {
    if (!zb) return;
    const [wave, left, wait, best] = zb;
    const record = best > wave ? ` · best ${best}` : '';
    const name = this.rules ? waveTitle(this.rules) : 'Zombies';
    this.hud.setModeLabel(wave === 0 ? `${name} · first wave in ${wait}s` : wait > 0 ? `${name} · wave ${wave + 1} in ${wait}s${record}` : `${name} · wave ${wave} · ${left} left${record}`);
  }

  /** Several players on this screen: the strip where their views meet, with three the goal in the fourth quarter, and the first one's role (fourStrip.ts). */
  private drawStrip(): void {
    const rules = this.rules;
    if (!rules) return;
    const { hud, scores } = this;
    const slots = [this.slot, ...this.others.map((o) => o.slot)];
    const best = scores.reduce<ScoreEntry | null>((a, s) => (!a || s.k > a.k ? s : a), null);
    hud.showRole(this.modeHud?.role ?? null);
    const now: StripInput = {
      mode: rules.mode,
      phase: this.phase,
      timeLeft: this.timeLeft,
      timed: rules.timeLimitSeconds > 0,
      limit: rules.scoreLimit,
      md: this.modeHud?.state ?? (this.lastWaves ? { ts: [], zb: this.lastWaves } : undefined),
      teams: this.allied ? null : hud.stripTeams(scores),
      seats: slots.map((s, i) => hud.stripSeat(s, scores, SEAT_COLORS[i]!, rules.mode === 'core.lastman' && rules.scoreLimit !== 1)),
      leader: best && { name: hud.rosterName(best.s), kills: best.k },
      allied: this.allied,
      up: hud.stripUp(),
      map: this.map ?? null,
      sectors: this.modeHud?.sectors ?? [],
      nameOf: (s) => hud.rosterName(s),
    };
    if (!this.couchPanel) return hud.setStrip(fourStrip(now));
    const { strip, panel } = threeStrip(now, modeTitle(rules));
    hud.setStrip(strip);
    const html = panelHtml(panel);
    if (html !== this.couchGoal) this.couchPanel.goal.innerHTML = this.couchGoal = html;
  }

  /** Classes: which classes are at the limit on your side (the server refuses them). */
  private classesFull(self = this.slot, current: number | null = this.myClass?.[0] ?? null): boolean[] {
    const limit = this.rules?.classLimit ?? 0;
    const mine = this.hud.team(self)?.id;
    return CLASS_IDS.map((_, i) => {
      if (!limit || current === i) return false;
      let n = 0;
      for (const [slot, cl] of this.classOf) if (slot !== self && cl === i && (!mine || this.hud.team(slot)?.id === mine)) n++;
      return n >= limit;
    });
  }

  /** Has this player turned (claws.ts)? */
  private clawed(slot: number): boolean {
    return clawed(this.rules, this.hud.team(slot)?.id, this.looks.get(slot));
  }

  /** The NPCs' names, and which of them are zombies, for a player's HUD. */
  private nameNpcs(hud: Hud): void {
    hud.npcName = (id) => this.npcLook(id)?.label;
    hud.npcZombie = (id) => !!this.npcLook(id)?.zombie;
  }

  private npcLook(id: number): { color: string; scale: number; size: number; label: string; creature?: CreatureModel; zombie?: boolean; look?: string } | undefined {
    const info = this.npcInfo.get(id);
    if (!info || !this.map) return undefined;
    const faction = mapFactions(this.map)[info.faction];
    const role = NPC_ROLES[info.role] ?? 'trooper';
    // Every zombie wears one of the roster's zombie characters on the soldiers' rig, so it dies as a ragdoll.
    if (role === 'zombie') return { color: '#76866a', scale: info.size, size: info.size, label: 'Zombie', zombie: true, look: zombieLook(id) };
    const spec = NPC_ROLE_SPECS[role];
    // The creature originals wear their own character look, a wave's soldiers the one it gives them.
    const look = (this.rules && waveLook(this.rules, role)) ?? spec.look;
    return { color: faction?.color ?? '#d04a3a', scale: spec.scale * info.size, size: info.size, label: `${faction?.name ?? 'Enemy'} ${spec.label}`, ...(isCreature(role) ? { creature: role } : {}), ...(look ? { look } : {}) };
  }

  /** Objectives, timers, the Use prompt and the objective marker. */
  /** Whether the sentry this player built stands (Classes). */
  private sentryUp(): boolean {
    return !!this.mounts?.mounts.get(BUILT_MOUNT_BASE + this.slot)?.alive;
  }

  /** Touch's context buttons (touchControls.ts): Use in reach of something, Reload when it would load, Throw with a grenade. */
  private touchContext(local: LocalPlayer): TouchContext {
    const alive = local.alive && !this.outOfPlay;
    const def = this.seat ? undefined : weaponByCode(local.held);
    // A shield that plants, with another weapon to hold (the match's plantShield): Reload sets it down.
    const plant = alive && !!def?.deploy && local.inventory.size > 1;
    // Its second trigger (a pair in hand: Fire pulls both guns), and its fire modes.
    const trigger2 = alive && !this.seat && !local.paired ? local.altState() : null;
    const alt = trigger2 && def?.alt ? { word: altWord(def.alt.label), ...trigger2, ...(this.hud.emp.out ? { left: null } : {}) } : null;
    const mode = alive && !!def && !local.paired && fireModeCount(def) > 1;
    const reload = plant || (alive && !!def && (local.reloadTicks > 0 || local.canReload));
    return { use: alive && (this.useHere || !!this.holdUse), reload, throw: alive && !this.seat && (local.throwable?.count ?? 0) > 0, plant, alt, mode, ability: alive && !this.seat && this.classesOn ? abilityButton(this.myClass, this.sentryUp(), local.throwable?.kind === 'airstrike') : null };
  }

  /** The match's world as a Use prompt needs it (usePrompt.ts), the same for every player on the screen; null before the map is in. */
  private useWorld(): UseWorld | null {
    const map = this.map;
    const scenario = this.scenario;
    if (!map || !scenario) return null;
    return { map, scenario, covers: this.covers, ammoBoxes: this.ammoBoxes, mounts: this.mounts, tipped: (m, local) => this.tipped(m, local) };
  }

  private updateScenarioHud(local: LocalPlayer, now: number): void {
    const map = this.map;
    const sc = this.scenario;
    if (!map || !sc) return;
    type Shown = { text: string; state: 'active' | 'complete' | 'failed' | 'gone' };
    const objectives = map.logic.objectives.flatMap((o, i): Shown[] => {
      const state = OBJECTIVE_STATES[sc.objectives[i] ?? 0];
      if (state === 'active') return [{ text: o.text, state: 'active' }];
      if (state === 'complete' || state === 'failed') {
        const age = now - (this.objectiveChanged.get(i) ?? -Infinity);
        if (age < 5000) return [{ text: o.text, state: age < 4000 ? state : 'gone' }];
      }
      return [];
    });
    this.hud.setObjectives(objectives);
    this.hud.setTimers(sc.timers.map((t) => {
      const left = sc.timerLeft(t, now);
      return `${map.logic.timers[t[0]]?.name ?? 'Timer'} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    }));
    this.hud.shareMapLines();

    // Use prompt: get out, get in, or the button or door in front of the player (usePrompt.ts: one rule for every
    // player on the screen).
    const myTeam = this.hud.team(this.slot)?.id ?? (this.rules?.mode === 'core.coop' ? 'players' : null);
    const use = usePrompt(this.useWorld()!, { local, slot: this.slot, yaw: this.input.yaw, pitch: this.input.pitch, team: myTeam, seat: this.seat, holding: !!this.holdUse, key: (a) => hintKey(a), moveKeys, pad: hintMode() === 'pad', vehicleView: (def) => this.vehicleCam.viewFor(def) });
    this.useHere = use.useHere;
    this.hud.setPrompt(use.text, use.denied, use.hint, use.plain);

    // Marker for the first active objective that points at something.
    const marked = map.logic.objectives.find((o, i) => o.marker && OBJECTIVE_STATES[sc.objectives[i] ?? 0] === 'active');
    const markerIndex = marked ? map.entities.findIndex((m) => m.id === marked.marker) : -1;
    const markerEntity = markerIndex >= 0 ? map.entities[markerIndex] : undefined;
    // On a moving platform (the mover itself, or a block or prop it carries): where it is drawn now, at your predicted
    // tick (the frame's applyMovers), not where it was placed. Every seat's marker reads this point.
    const placed = markerEntity ? { x: markerEntity.position[0], y: markerEntity.position[1], z: markerEntity.position[2] } : null;
    const base = placed && sc.movers.defs.length ? (sc.movers.positionOf(markerIndex, local.predTick - 1 + this.acc / TICK_DT) ?? placed) : placed;
    this.objectivePoint = base ? { x: base.x, y: base.y + 1.6, z: base.z } : null;
    if (markerEntity && local.alive) {
      const p = this.objectivePoint!;
      const screen = this.view.project(p);
      const eye = local.eye;
      this.hud.setMarker(screen && { ...screen, dist: Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) });
    } else this.hud.setMarker(null);
  }

  /**
   * You died to `killer`: the kill cam turns to them from by your body, for KILL_CAM_SECONDS or until you
   * respawn (a delay just past that stretches it to the respawn); with a long delay (or none: Elimination)
   * you then watch.
   */
  private startKillCam(killer: number, weapon: string): void {
    const local = this.local!;
    const now = performance.now();
    const hit = this.lastHitBy && this.lastHitBy.slot === killer && now - this.lastHitBy.at < 3000 ? this.lastHitBy.from : null;
    const delay = (this.rules?.respawnDelayTicks ?? 0) / TICK_RATE;
    const seconds = Math.max(KILL_CAM_SECONDS, delay > 0 && delay <= KILL_CAM_SECONDS + 1 ? delay + 0.5 : 0);
    this.specCam.startKillCam({ killer, weapon, body: this.drawnPos, from: hit, yaw: this.input.yaw, pitch: this.input.pitch, seconds });
  }

  /**
   * The camera while out of play (dead, or spectating by choice): the kill cam, then following someone you
   * may watch (spectateRule) or the free camera. Returns the pose set, or null when there is nothing to
   * watch (the view stays where you fell).
   */
  /**
   * The noticed cue each frame (noticedCue.ts): toward each bot the match says is filling its meter on you, with its
   * level; nothing while dead, spectating, or with Options → HUD → Noticed cue off.
   */
  private updateNoticedCue(local: LocalPlayer, poses: readonly RemotePose[], now: number): void {
    const dt = Math.min(0.1, (now - this.noticedAt) / 1000);
    this.noticedAt = now;
    const entries: NoticedEntry[] = [];
    if (this.noticedTest) entries.push(...this.noticedTest);
    else if (local.alive && noticedCueOn()) {
      const pos = local.state.pos;
      for (const [slot, tenths] of this.noticedBy) {
        const p = poses.find((q) => q.slot === slot);
        if (!p || !p.alive) continue;
        entries.push({ dir: Math.atan2(p.x - pos.x, p.z - pos.z) - this.input.yaw, level: tenths / 10 });
      }
    }
    this.noticedCue.update(entries, dt, this.hud.size());
  }

  private spectatorCamera(now: number, local: LocalPlayer, fov: number, picks: { step: number; toggle: boolean }): CameraPose | null {
    const cast = (o: Vec3, d: Vec3, len: number) => local.physics.raycastWorld(o, d, len);
    const poses = this.interp.sample(now);
    // Someone you watch in a vehicle: on their seat, as they are drawn (the blend steps once a frame, below).
    if (this.mounts) this.riderPlacement.place(poses, this.mounts.seatedRiders(), (i, o) => this.view.seatPoint(i, o), 0);
    const rule = this.spectateRule();
    const kc = this.spectator ? null : this.specCam.killCam();
    if (kc) {
      // Any spectator key skips it.
      if (picks.step || picks.toggle) {
        this.specCam.endKillCam();
        picks = { step: 0, toggle: false };
      } else {
        const k = poses.find((p) => p.slot === kc.killer);
        const pose = this.specCam.killCamPose(now, k ? { x: k.x, y: k.y + 1.3, z: k.z } : null, cast)!;
        this.view.setCamera(pose.pos, pose.yaw, pose.pitch, fov);
        const hp = this.hp.get(kc.killer);
        this.hud.setKillCam({ name: this.hud.name(kc.killer), color: kc.killer >= NPC_ID_BASE ? '#e74c3c' : (this.hud.team(kc.killer)?.color ?? slotColor(kc.killer)), weapon: this.hud.struckWith(kc.killer, kc.weapon), hp: k?.alive === false ? 0 : hp === undefined ? null : Math.round(hp * PLAYER.maxHealth), team: kc.killer >= NPC_ID_BASE ? -1 : this.hud.teamIndex(kc.killer) });
        this.hud.setSpectating(null);
        return pose;
      }
    }
    this.hud.setKillCam(null);
    const list = followable(poses, this.slot, rule, (s) => this.hud.team(s)?.id, NPC_ID_BASE);
    const touch = touchHints();
    const hint = (free: boolean) => watchHint({ free, more: list.length > 1, freeCam: rule.freeCam, joins: this.spectator, touch, pad: hintMode() === 'pad', key: hintKey, move: moveKeys() });
    if (picks.toggle && rule.freeCam) {
      const from = this.view.cameraPosition();
      if (!this.specCam.free) {
        // The free camera starts where the view is, looking the same way.
        this.input.yaw = this.view.camera.rotation.y;
        this.input.pitch = -this.view.camera.rotation.x;
      }
      this.specCam.setFree(!this.specCam.free, from);
    }
    // Nobody to follow: a spectator flies instead, until there is somebody.
    if (rule.freeCam) this.specCam.freeAlone(list.length > 0, this.view.cameraPosition());
    if (!rule.freeCam && this.specCam.free) this.specCam.setFree(false, this.view.cameraPosition());
    const at = this.specCam.freeAt;
    if (this.specCam.free && at) {
      const pose = { pos: at, yaw: this.input.yaw, pitch: this.input.pitch };
      this.view.setCamera(at, pose.yaw, pose.pitch, fov);
      this.hud.setSpectating('Free camera', hint(true));
      return pose;
    }
    this.specCam.cycle(picks.step, list);
    const watch = this.specCam.target(list);
    if (!watch) {
      this.hud.setSpectating(rule.teamOnly ? 'No teammates left to watch' : 'Nobody to watch', this.spectator ? `${hintKey('joinGame')}: join the game` : '');
      return null;
    }
    const pose = this.specCam.followPose(watch, cast);
    this.view.setCamera(pose.pos, pose.yaw, pose.pitch, fov);
    this.hud.setSpectating(`Watching ${this.hud.name(watch.slot)}`, hint(false));
    return pose;
  }

  /**
   * The hold ring (sim/holdUse.ts) and the low-health warning (lowHealth.ts) this frame: the ring's progress runs on
   * from the last snapshot by the clock; the warning eases with your health and points at the nearest health.
   */
  private updateHoldAndWarning(local: LocalPlayer, dt: number): void {
    const now = performance.now();
    const h = local.alive ? this.holdUse : null;
    if (h) {
      const done = h.done + ((now - h.at) / 1000) * TICK_RATE;
      const label = HOLD_LABEL[h.kind];
      this.hud.setHold(label, Math.min(1, done / h.total));
    } else this.hud.setHold(null, 0);
    this.hud.setCharge(local.chargeNow);
    const calm = reduceFlashing();
    const w = this.lowHealth.update(now, local.health / PLAYER.maxHealth, local.alive && !this.spectator, calm, this.others.length > 0);
    const breaths = this.dive.step(dt, { alive: local.alive && !this.spectator, under: local.under, used: local.breath });
    this.hud.setAir(this.dive.shown, this.dive.left);
    this.opts.audio.setUnder(this.dive.muffled);
    this.sfx.dive(breaths);
    this.hud.setLowHealth(Math.max(w.edge, this.dive.edge), w.pulse);
    this.view.setGradeSaturation(w.saturation);
    if (w.beat) this.sfx.heartbeat(w.level);
    this.healthHint(local, w.level > 0.01 && local.alive);
  }

  /**
   * Low on health: a marker on the nearest health pack that is there to take (on screen, or an arrow at the edge),
   * with its distance. Placed packs only (a random pickup shows what it holds: `pickupItems`).
   */
  private healthHint(local: LocalPlayer, on: boolean): void {
    if (!on || !this.map) {
      if (this.hintShown) this.hud.setHintMarkers([]);
      this.hintShown = false;
      return;
    }
    const eye = local.eye;
    let best: { x: number; y: number; z: number } | null = null;
    let bestD = Infinity;
    for (const e of this.map.entities) {
      if (e.kind !== 'pickup' || this.taken.has(e.id)) continue;
      const item = getItem(this.pickupItems?.get(e.id) ?? e.item);
      if (item?.effect.kind !== 'health') continue;
      const d = Math.hypot(e.position[0] - eye.x, e.position[2] - eye.z);
      if (d < bestD) {
        bestD = d;
        best = { x: e.position[0], y: e.position[1] + 0.6, z: e.position[2] };
      }
    }
    this.hintShown = true;
    if (!best || bestD < 2) {
      this.hud.setHintMarkers([]);
      return;
    }
    // (This player's own view: with more players on the screen, a part of the window.)
    const { w, h: hgt } = this.hud.size();
    const color = '#8fe3a6';
    const label = `Health ${Math.round(bestD)} m`;
    const screen = this.view.project(best);
    if (screen && screen.x > 30 && screen.x < w - 30 && screen.y > 60 && screen.y < hgt - 30) this.hud.setHintMarkers([{ id: 'health', x: screen.x, y: screen.y, color, icon: '+', label }]);
    else {
      const bearing = Math.atan2(best.x - eye.x, best.z - eye.z) - this.input.yaw;
      const a = Math.atan2(Math.sin(bearing), Math.cos(bearing));
      this.hud.setHintMarkers([{ id: 'health', x: w / 2 + Math.sin(a) * (w / 2 - 70), y: hgt / 2 - Math.cos(a) * (hgt / 2 - 70), color, icon: '+', label, edge: a }]);
    }
  }
  private hintShown = false;

  /**
   * The minimap's dots for the player in `slot` (the first seat, or a split screen seat with its own HUD): teammates,
   * their squad's, the mode's objectives, their team's pings (`pings`, `squad`: a seat's own), and every enemy during their UAV sweep.
   */
  private minimapBlips(slot: number, hud: Hud, poses: readonly { slot: number; x: number; y: number; z: number; alive: boolean }[], uav: boolean, pings?: PingBoard, squad: SquadHud = this.squadHud): MinimapBlip[] {
    // Teammates on the minimap (co-op: every player is one).
    const mine = hud.team(slot);
    const coop = this.allied;
    const shown = poses.filter((p) => p.slot !== slot && p.slot < NPC_ID_BASE && p.alive && (coop || (mine && hud.team(p.slot)?.id === mine.id)));
    const visible = shown.map((p) => p.slot);
    // Teammates wear their team's symbol (Colour vision: teamSymbols.ts).
    const blips: MinimapBlip[] = shown.map((p) => ({ x: p.x, z: p.z, live: true, color: coop ? '#2ecc71' : mine!.color, ...(coop ? {} : { sym: hud.teamIndex(p.slot) }) }));
    // Fireteams: your squadmates in the squad's colour (ringed), and its order's place (Part 2).
    if (squad.current) {
      const mates = new Map(poses.map((p) => [p.slot, p] as const));
      for (let i = blips.length - 1; i >= 0; i--) if (squad.isMate(visible[i]!, slot)) blips.splice(i, 1);
      blips.push(...squad.blips(slot, (slot) => mates.get(slot) ?? null));
    }
    // The mode's objectives as this player's own markers have them, pinned to the rim when out of range.
    blips.push(...((this.others.find((o) => o.slot === slot)?.mode ?? this.modeHud)?.minimapBlips() ?? []));
    // Pings show on the minimap too (pruned for this player as their view's markers are: pings.ts, HU04).
    blips.push(...(pings ?? this.pings).blips({ me: slot, hud, now: performance.now() }));
    // A UAV sweep puts every enemy (and hostile NPC) on the map too, the nearest first past its cap (uavBlips.ts, HU03).
    if (uav) blips.push(...uavEnemyBlips(slot, poses, (s) => coop || (!!mine && hud.team(s)?.id === mine.id), (s) => hud.teamIndex(s)));
    return blips;
  }

  /** Team pings as screen markers (or edge arrows), following a pinged enemy while they're seen. */
  private updatePings(local: LocalPlayer, poses: readonly { slot: number; x: number; y: number; z: number; alive: boolean }[], now: number): void {
    this.hud.setPingMarkers(this.pings.markers({ me: this.slot, hud: this.hud, eye: local.eye, yaw: this.input.yaw, poses, project: (p) => this.view.project(p), now }));
  }

  /** The turret you are gunning (its gun turns with your view), or null. */
  private mannedTurret(): number | null {
    const m = this.seat ? this.mounts?.mounts.get(this.seat[0]) : undefined;
    return m?.def.kind === 'turret' ? m.index : null;
  }

  /** Split screen: the turrets the screen's other players gun, each with its player's seat (none: undefined). */
  private seatTurrets(): ReadonlyMap<number, number> | undefined {
    let out: Map<number, number> | undefined;
    for (const o of this.others) {
      const t = o.mannedTurret();
      if (t !== null) (out ??= new Map()).set(t, o.index);
    }
    return out;
  }

  /**
   * The weapon wheel, once a frame: open while the input holds it (alive, on foot), showing
   * what you carry; when it closes with a pick, switch to it (as a number key would).
   */
  private updateWheel(local: LocalPlayer, building: boolean): void {
    const input = this.input;
    input.canOpenWheel = local.alive && !this.seat && !building && !this.hud.clawed && local.inventory.size > 0;
    input.inVehicle = local.alive && !!this.seat;
    input.swimming = local.alive && !this.seat && local.swimming;
    if (input.wheelOpen && input.wheelKind === 'weapon' && !input.canOpenWheel) input.closeWheel(false);
    if (input.wheelOpen && input.wheelKind === 'weapon') {
      const owned = local.ownedCodes();
      const groups = byCategory(owned);
      const picks = new Map<WheelCategory, number>();
      for (const cat of WHEEL_CATEGORIES) {
        const p = this.categoryPicks.pick(cat, groups.get(cat)!);
        if (p !== null) picks.set(cat, p);
      }
      this.hud.categoryKeys = CATEGORY_ACTIONS.map((a) => hintKey(a));
      this.wheel.keyLabels = hintMode() === 'pad' ? [] : this.hud.categoryKeys;
      this.wheel.show(wheelEntries(owned, local.inventory, this.switchingFrom(local), this.hud.emp.out), picks);
      this.wheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeWheelClose();
    if (closed === null && ((input.wheelOpen && input.wheelKind === 'weapon') || !this.wheel.shown)) return;
    const pick = this.wheel.hide();
    if (closed && pick && local.inventory.has(pick) && pick !== this.switchingFrom(local)) this.requestWeapon(pick);
  }

  /**
   * Fireteams' order wheel, once a frame: it may open while you lead a squad, alive and on foot; open, it shows the
   * six orders (your squad's current one ringed; Defend the objective dimmed where the mode has none); let go on one
   * and it goes to the match (fireteams.ts orderSay), which checks it.
   */
  private updateOrderWheel(local: LocalPlayer): void {
    const input = this.input;
    input.ordersOn = this.squadLed !== null && local.alive && !this.seat && !this.spectator;
    if (input.wheelOpen && input.wheelKind === 'order' && !input.ordersOn) input.closeWheel(false);
    if (input.wheelOpen && input.wheelKind === 'order') {
      // (Spread out / Stay tight: one entry, named for what it does now; Part 2.)
      this.orderWheel.show(orderEntries(this.squadHud.current?.spacing ?? 'normal', this.squadOrder, this.rules?.mode === 'core.tdm'));
      this.orderWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeOrderClose();
    if (closed === null && ((input.wheelOpen && input.wheelKind === 'order') || !this.orderWheel.shown)) return;
    const kind = orderOfPick(this.orderWheel.hide());
    if (closed && kind) input.queueSay(orderSay(kind));
  }

  /**
   * The quick-chat wheel, once a frame (the controller's d-pad up held, touch's Chat button): the quick messages on a
   * ring (on touch, a last slice to type a line); let go on one and it goes with the next input, as from the menu.
   */
  private updateChatWheel(local: LocalPlayer): void {
    const input = this.input;
    // Esc with the mouse locked lets the lock go (the browser's): the box closes with it, and the pause menu opens.
    if (this.chatBox.open && this.chatLocked && !input.locked) this.chatBox.close();
    input.chatOn = this.rules?.emotes !== false && !!local && !this.chatBox.open;
    if (input.wheelOpen && input.wheelKind === 'chat' && !input.chatOn) input.closeWheel(false);
    const typeHere = this.chatHost && input.touchEngaged;
    if (input.wheelOpen && input.wheelKind === 'chat') {
      this.chatWheel.hint = input.wheelLatched ? LATCHED_HINT : '';
      this.chatWheel.show(chatEntries(typeHere));
      this.chatWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeChatClose();
    if (closed === null && ((input.wheelOpen && input.wheelKind === 'chat') || !this.chatWheel.shown)) return;
    const pick = this.chatWheel.hide();
    if (!closed || !pick) return;
    if (pick === CHAT_WHEEL_TYPE) this.openChat();
    else input.queueSay(pick);
  }

  /**
   * The ping wheel, once a frame (the ping key or the controller's d-pad up held, touch's Ping button): Mark (what you
   * aim at, as a tap does) and the callouts (shared PING_KINDS); with a controller, a last slice opens the quick-chat
   * wheel (d-pad up held opened that before). Let go on one and it goes with the next input, rate-limited by the host.
   */
  private updatePingWheel(local: LocalPlayer): void {
    const input = this.input;
    input.pingOn = !!local && local.alive && !this.seat && !this.spectator && this.rules?.emotes !== false;
    if (this.touch) this.touch.pingShown = !!this.hud.team(this.slot) || this.allied;
    if (input.wheelOpen && input.wheelKind === 'ping' && !input.pingOn) input.closeWheel(false);
    const byPad = input.wheelOpener === 'pad';
    if (input.wheelOpen && input.wheelKind === 'ping') {
      this.pingWheel.show(pingEntries(byPad && input.chatOn));
      this.pingWheel.aim(input.wheelAim.x, input.wheelAim.y);
      this.pingWheelBy = input.wheelOpener;
    }
    const closed = input.takePingClose();
    if (closed === null && ((input.wheelOpen && input.wheelKind === 'ping') || !this.pingWheel.shown)) return;
    const pick = this.pingWheel.hide();
    if (!closed || !pick) return;
    if (pick === CHAT_WHEEL_TYPE) input.openWheelFrom(this.pingWheelBy, 'chat');
    else input.queueSay(pick);
  }
  private pingWheelBy: 'key' | 'pad' | 'touch' | null = null;

  /** The death recap shown (deathRecap.ts, its own chunk), and a count so a late load doesn't show an old one. */
  private recapShown = 0;
  /** Last Man Standing: it goes after a few seconds of watching (you are out for the rest of the round). */
  private readonly cardStay = new CardStay();
  private recapModule: typeof import('./deathRecap.ts') | null = null;

  /** Your death recap (the `recap` event): who downed you, with what, and the damage you took by source. */
  private showRecap(ev: Extract<GameEvent, { e: 'recap' }>): void {
    const n = ++this.recapShown;
    this.cardStay.shown();
    const color = (slot: number) => (slot >= NPC_ID_BASE ? '#e74c3c' : (this.hud.team(slot)?.color ?? slotColor(slot)));
    const struck = ev.k >= 0 ? this.hud.struckWith(ev.k, ev.w) : ev.w;
    const killer = ev.k >= 0 ? { name: this.hud.name(ev.k), color: color(ev.k), weapon: struck, weaponName: weaponLabel(struck), hp: ev.hp ?? null } : null;
    const view = {
      killer,
      cause: deathCause(ev.w),
      seconds: RECAP_SECONDS,
      sources: ev.d.map(([slot, w, damage, hits, heads]) => ({ name: slot < 0 ? deathCause(w) : slot === this.slot ? 'You' : this.hud.name(slot), color: slot < 0 || slot === this.slot ? '#c8d0dc' : color(slot), weapon: w, weaponName: slot < 0 ? '' : weaponLabel(this.hud.struckWith(slot, w)), damage, hits, heads, killer: slot === ev.k && w === ev.w })),
    };
    (window as unknown as { __recap?: unknown }).__recap = view;
    const draw = (m: typeof import('./deathRecap.ts')) => {
      this.recapModule = m;
      if (n === this.recapShown && !this.closed) m.showDeathRecap($('hud'), view);
    };
    if (this.recapModule) draw(this.recapModule);
    // (A loader made at module level: one written here kept this session alive from the stylesheet's link, M01.)
    else void loadDeathRecap().then(draw, () => undefined);
  }

  private hideRecap(): void {
    this.recapShown++;
    this.recapModule?.showDeathRecap($('hud'), null);
  }

  /** Whose fighter each view of this screen plays, or watches while its player is out (-1: the free camera, or a kill cam). */
  private fightersSeen(): number[] {
    const of = (slot: number, s: { out: boolean; free: boolean; killCam: number | null; following: number }) => (!s.out ? slot : s.free || s.killCam !== null ? -1 : s.following);
    const mine = { out: this.outOfPlay, free: this.specCam.free, killCam: this.specCam.killCam()?.killer ?? null, following: this.specCam.following };
    return [of(this.slot, mine), ...this.others.map((o) => of(o.slot, o.spec()))];
  }

  /** Open the chat box (`team`: on your team's channel), when the host relays chat and someone else is here. */
  private openChat(team?: boolean): void {
    if (!this.chatHost || this.closed) return;
    const others = this.lastRoster?.some((p) => isPerson(p) && p.slot !== this.slot) ?? false;
    if (!others) return this.hud.showMessage('Nobody else is here to chat with', 2);
    this.input.msgMenu = false;
    this.chatBox.show(team);
  }

  /** A line in the chat log: text chat (`quick`: a quick message) from `from` (-1: the host's answer), unless muted. */
  private chatLine(from: number, text: string, team: boolean, quick = false): void {
    if (from >= 0 && from !== this.slot && this.mutedSlot(from)) return;
    // (A team line this browser got for someone else at its screen is not this player's to read.)
    if (from >= 0 && team && !quick && !chatHears(true, this.hud.team(from)?.id, this.hud.team(this.slot)?.id)) return;
    // (Someone idle writes under their own name, not as "Name (away)": person.ts ownName.)
    const name = from >= 0 ? (this.hud.rosterOf(from)?.aw ?? this.hud.name(from)) : '';
    this.chatBox.add({ from, name, color: from >= 0 ? this.hud.nameColor(from) : '', text, team, quick });
  }

  /** Fireteams' news (the 'squad' event): leading a squad, its orders (the HUD's line), the bots' answers, a refusal. */
  private squadEvent(ev: Extract<GameEvent, { e: 'squad' }>): void {
    const mine = this.hud.team(this.slot)?.id;
    if (ev.team && mine && ev.team !== mine) return;
    const kind = ev.k !== undefined ? ORDER_KINDS[ev.k] : undefined;
    if (ev.a === 'lead') {
      if (ev.s === this.slot) {
        const first = this.squadLed === null;
        this.squadLed = ev.sq ?? null;
        this.squadOrder = 'follow';
        if (first) this.hud.showMessage(`You lead a fireteam of ${ev.n ?? 0} · ${touchHints() ? 'tap Orders to command them' : `hold ${hintKey('quickMessage')} for orders`}`, 4);
      } else if (ev.from === this.slot) this.squadLed = this.squadOrder = null;
    } else if (ev.a === 'order' && kind) {
      // (Spread out / Stay tight keeps the squad's order: only its spacing changes.)
      if (ev.s === this.slot && kind !== 'spacing') {
        this.squadLed = ev.sq ?? this.squadLed;
        this.squadOrder = kind;
      }
      // (The match's own orders, as a squad forms up or an order ends, aren't called out; nor is your own.)
      const said = ev.s !== this.slot ? squadCallout(ev) : null;
      if (said) this.hud.say(said.slot, said.text);
    } else if (ev.a === 'ack' && kind) {
      const said = squadCallout(ev);
      if (said) this.hud.say(said.slot, said.text);
    } else if (ev.a === 'deny' && ev.s === this.slot) this.hud.showMessage(REFUSAL_TEXT[REFUSALS[ev.n ?? 0] ?? 'notLeader'], 2.5);
  }

  /**
   * Fireteams' squad HUD (Part 2), once a snapshot: your squad from the snapshot's squads (`fs`), its order and spacing,
   * and each squadmate's portrait and health.
   */
  private squadSnapshot(fs: readonly (readonly number[])[] | undefined, players: readonly PlayerSnapshot[]): void {
    for (const p of players) this.alive.set(p.s, p.alive === 1);
    const mine = this.squadHud.read(fs, this.slot);
    if (mine && mine.leader === this.slot && mine.order !== 'spacing') this.squadOrder = mine.order;
    this.squadHud.update(this.slot, (slot) => ({ slot, name: this.hud.name(slot), look: this.looks.get(slot), hp: this.hp.get(slot) ?? 1, alive: this.alive.get(slot) ?? true }));
  }
  /** Who is alive, by slot, as the last snapshot had them (the squad HUD's cards). */
  private readonly alive = new Map<number, boolean>();

  /** The weapon in hand, or the one asked for and still held (the base a key, the wheel or scrolling steps on from). */
  private switchingFrom(local: LocalPlayer): number {
    return this.weaponAsk.current(local.held, (c) => local.inventory.has(c));
  }

  private requestWeapon(slot: number): void {
    // Switching weapon cancels a throw being aimed: it stays in the inventory, nothing leaves the hand.
    this.input.cancelThrow();
    const current = this.local ? this.switchingFrom(this.local) : 0;
    if (slot !== current) this.lastWeapon = current;
    this.weaponAsk.ask(slot);
  }

  /**
   * Driving a rigid vehicle (PrivateState.vp): predict it (vehiclePrediction.ts), from the snapshot that first
   * carries it until one doesn't (out of the seat, wrecked, or a host without rigid driving).
   */
  private trackVehicle(vp: readonly number[] | undefined): void {
    const local = this.local;
    if (!local) return;
    const have = local.vehicle;
    if (have && (!vp || vp[0] !== have.mount)) {
      have.dispose();
      local.vehicle = null;
    }
    if (!vp || local.vehicle || !predictVehicles()) return;
    const m = this.mounts?.mounts.get(vp[0]!);
    const setup = m ? rigidOf(m.def) : null;
    if (!m || !setup) return;
    local.vehicle = new VehiclePrediction(m.index, m.def, setup, local.physics, m.body, vp);
  }

  /** Your rigid vehicle is on its side or roof and still: jump flips it back (predicted state, else the snapshots'). */
  private tipped(m: ClientMount, local: LocalPlayer | null = this.local): boolean {
    const v = local?.vehicle;
    if (v && v.mount === m.index) return tippedOver(v.state);
    const t = rigidOf(m.def);
    if (!m.susp || !t) return false;
    // The snapshot's pitch and roll (drawn yaw, pitch, roll): its up axis's height is cos(pitch) cos(roll).
    return Math.cos(m.susp.p) * Math.cos(m.susp.r) < 0.45 && Math.hypot(m.vel.x, m.vel.y, m.vel.z) < 2.5 && m.susp.wheel.filter((w) => w > 0.01 - t.travel).length < 2;
  }

  /** Your predicted vehicle drawn where prediction has it (between its last two ticks), not where the snapshots do. */
  private drawPredictedVehicle(dt: number): void {
    const v = this.local?.vehicle;
    const m = v && this.mounts?.mounts.get(v.mount);
    if (!v || !m || !m.alive) return;
    v.fade(dt);
    const pose = v.pose(this.acc / TICK_DT);
    m.shown.pos = pose.pos;
    m.rideY = m.ridden = pose.pos.y;
    m.shown.yaw = pose.yaw;
    m.susp = { h: 0, p: pose.pitch, r: pose.roll, steer: pose.steer, wheel: pose.comp };
  }

  /** Advance prediction at a fixed 60 Hz and render one frame. */
  /** The tutorial (opts.tutorial) and the first-time tips (opts.tips): coachHud.ts draws both. */
  private coach: CoachHud | null = null;
  /** The first match's key card (opts.keyCard; keyCard.ts), until its seconds of play have passed. */
  private keyCard: { hud: KeyCardHud; timer: KeyCardTimer } | null = null;
  /** This session's `__keyCard` reader (tests), so leaving removes it only while it is still this session's. */
  private keyCardHook: object | null = null;

  /** Each frame: the key card shows while the match is on screen (paused or dead: hidden) and counts the seconds in play. */
  private keyCardFrame(local: LocalPlayer, dt: number): void {
    const k = this.keyCard;
    if (!k) return;
    const onScreen = this.phase === 'playing' && local.alive && !this.spectator && $('pause').hidden && !this.closed;
    k.timer.update(dt, onScreen && this.input.locked);
    k.hud.show(onScreen && !k.timer.done);
    if (k.timer.done && !k.hud.shown) {
      // Gone (faded): its element leaves after the fade.
      const hud = k.hud;
      this.keyCard = null;
      setTimeout(() => hud.dispose(), 600);
    }
  }
  private tutorial: Tutorial | null = null;
  private tips: TipBook | null = null;
  /** Gathered over a frame's ticks for the tutorial: rounds fired, and those fired aiming. */
  private coachShots = 0;
  private coachAimed = 0;
  private coachMoving = false;
  private coachThrowables = -1;
  private coachAlive = false;
  private coachPickups: { x: number; z: number }[] | null = null;

  private setUpCoach(): void {
    const tutorial = !!this.opts.tutorial;
    // The key card (P4): the first match's first 8 seconds of play, unless Options → HUD says otherwise.
    if (this.opts.keyCard && !tutorial && !this.opts.range && keyCardDue(loadKeyCard())) {
      this.keyCard = { hud: new KeyCardHud($('hud'), isTouchDevice()), timer: new KeyCardTimer(() => saveKeyCard({ ...loadKeyCard(), seen: true })) };
      (window as unknown as { __keyCard: unknown }).__keyCard = this.keyCardHook = { shown: () => !!this.keyCard?.hud.shown, played: () => this.keyCard?.timer.played ?? -1, done: () => this.keyCard?.timer.done ?? true };
    }
    // No "You / Leader" score in the tutorial (owner, 2026-11-08): there are no bots and no score to play for.
    if (tutorial || this.opts.range) this.hud.showScorebar(false);
    if (tutorial) this.tutorial = new Tutorial();
    if (this.opts.tips !== false && !tutorial) this.tips = new TipBook();
    if (!this.tutorial && !this.tips) return;
    this.coach = new CoachHud($('hud'), isTouchDevice(), tutorial ? { onSkip: () => this.skipTutorial() } : null);
    // Browser tests: the tip showing, and a situation set off by hand.
    if (this.tips) (window as unknown as { __tips: unknown }).__tips = { current: () => this.tips?.current ?? null, trigger: (id: TipId) => this.tips?.trigger(id, performance.now() / 1000) };
    if (!tutorial) return;
    // Pause menu: Skip tutorial beside Resume.
    const skip = document.createElement('button');
    skip.id = 'pause-skip-tutorial';
    skip.textContent = 'Skip tutorial';
    skip.title = "Leave the tutorial and go back to the main menu (it won't be offered again; the main menu has it any time)";
    skip.addEventListener('click', () => this.skipTutorial(), { signal: this.abort.signal });
    $('resume').after(skip);
    (window as unknown as { __tutorial: unknown }).__tutorial = { state: () => ({ index: this.tutorial?.index ?? -1, step: this.tutorial?.step?.id ?? null, progress: this.tutorial?.progress ?? 0, done: !!this.tutorial?.done }), goTo: (i: number) => this.tutorial?.goTo(i), skip: () => this.skipTutorial() };
  }

  /** Skip (the card, the pause menu): the tutorial counts as seen, and you go back to the main menu. */
  private skipTutorial(): void {
    if (!this.tutorial) return;
    setTutorialState(this.tutorial.done ? 'done' : 'skipped');
    this.exit();
  }

  /** Each frame: the tutorial's step from what you did, the tips' situations, and their HUD. */
  private coachFrame(local: LocalPlayer, now: number, dt: number, ride: { def: { kind: string }; shown: { pos: Vec3 } } | undefined, driving: boolean): void {
    if (!this.coach) return;
    const t = now / 1000;
    const shots = this.coachShots;
    const aimed = this.coachAimed;
    const moving = this.coachMoving;
    this.coachShots = this.coachAimed = 0;
    this.coachMoving = false;
    const count = local.alive ? (local.throwable?.count ?? 0) : -1;
    const thrown = this.coachThrowables > 0 && count >= 0 && count < this.coachThrowables && local.alive ? this.coachThrowables - count : 0;
    this.coachThrowables = count;
    const died = this.coachAlive && !local.alive && this.phase === 'playing';
    this.coachAlive = local.alive;
    if (this.tutorial) {
      const at = driving && ride ? ride.shown.pos : local.state.pos;
      const advanced = this.tutorial.update({
        dt,
        alive: local.alive,
        x: at.x,
        z: at.z,
        yaw: this.input.yaw,
        pitch: this.input.pitch,
        moving,
        sprinting: !!local.state.sprint,
        stance: local.state.stance ?? 0,
        shots,
        aimedShots: aimed,
        reloading: local.reloadTicks > 0 || !!local.reload,
        held: local.held,
        thrown,
        driving,
      });
      if (advanced && this.tutorial.done) setTutorialState('done');
      this.coach.tutorial(this.tutorial, advanced, t);
      // The drive step: the marker points at the nearest vehicle until you're in one.
      if (this.tutorial.step?.id === 'drive' && !this.seat && local.alive && this.mounts) {
        let best: Vec3 | null = null;
        let bestD = Infinity;
        for (const m of this.mounts.mounts.values()) {
          if (!m.alive || m.def.kind !== 'vehicle') continue;
          const d = Math.hypot(m.shown.pos.x - local.state.pos.x, m.shown.pos.z - local.state.pos.z);
          if (d < bestD) [best, bestD] = [m.shown.pos, d];
        }
        if (best) {
          const p = { x: best.x, y: best.y + 2.2, z: best.z };
          const eye = local.eye;
          const { w, h } = this.hud.size();
          let screen = this.view.project(p);
          // Off screen (behind you, or to a side): held at the edge on its side, so it always shows the way.
          if (!screen || screen.x < 40 || screen.x > w - 40 || screen.y < 40 || screen.y > h - 40) {
            const right = (p.x - eye.x) * Math.cos(this.input.yaw) - (p.z - eye.z) * Math.sin(this.input.yaw);
            screen = { x: right >= 0 ? w * 0.78 : w * 0.22, y: h * 0.5 };
          }
          this.hud.setMarker({ ...screen, dist: Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) });
        }
      }
    }
    const tips = this.tips;
    if (!tips) return;
    if (tips.enabled && this.phase === 'playing') {
      if (died) tips.trigger('death', t);
      if (local.alive && !this.seat) {
        const w = local.weapon;
        const ammo = local.inventory.get(local.held);
        if (w?.magazine && ammo && !this.hud.emp.out && ammo[0] <= Math.max(1, Math.floor(w.magazine * 0.25)) && ammo[1] > 0 && local.reloadTicks === 0) tips.trigger('reload', t);
        const enter = this.mounts?.enterable(local.state.pos);
        if (enter && enter.mount.def.kind === 'vehicle') tips.trigger('vehicle', t);
        // Hurt and still standing: the dodge-step and roll (sim/moves.ts).
        if (local.health < PLAYER.maxHealth * 0.7) tips.trigger('dodge', t);
        // A pickup a few metres ahead.
        this.coachPickups ??= (this.map?.entities ?? []).filter((e) => e.kind === 'pickup').map((e) => ({ x: e.position[0], z: e.position[2] }));
        const fx = Math.sin(this.input.yaw);
        const fz = Math.cos(this.input.yaw);
        for (const p of this.coachPickups) {
          const dx = p.x - local.state.pos.x;
          const dz = p.z - local.state.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1 && d < 8 && (dx * fx + dz * fz) / d > 0.7) {
            tips.trigger('pickup', t);
            break;
          }
        }
      }
    }
    this.coach.setTip(tips.update(t), waitsForRound(this.rules?.mode));
  }

  frame(): void {
    this.frameNo++;
    if (this.closed) return;
    const t0 = performance.now();
    this.drawFrame(t0);
    // A tab that has slowed (time outside our frame on late frames, 30 s over 8 ms): say once that a reload helps.
    // Not in a browser test's match (CI draws in software: every frame is late there).
    if (this.toll.frame(t0, performance.now(), currentFrameCap(), document.hidden) && !testMode()) this.hud.showMessage(TAB_SLOWING_TEXT, 10);
  }

  private drawFrame(t0: number): void {
    this.hud.empFrame(t0);
    this.sfx.jammed(this.hud.emp.out, !!this.local?.alive);
    if (!$('pause').hidden) {
      this.couchPads();
      this.pauseMenu.pollPad();
      this.drawPause();
    }
    this.pollFightPad();
    const now = performance.now();
    if (perfProbe.on) {
      perfProbe.beginFrame(t0);
      // The pause menu is HUD.
      perfProbe.add(SYS.hud, t0);
    }
    this.comparing?.frame(t0, !$('pause').hidden);
    // Snapshots that came in a burst and wait merged: this frame draws the newest, not the one before it.
    this.opts.transport.flush?.();
    // Then the local player, reconciled once with the newest of them.
    this.reconcileLocal();
    const dt = Math.min(0.25, (now - this.last) / 1000);
    this.frameEwma += (Math.min(0.25, Math.max(0, (now - this.last) / 1000)) - this.frameEwma) * 0.1;
    this.frameMs = now - this.last;
    // The frame governor: late frames cut optional work the player can't see (frameGovernor.ts).
    governor.frame(now, this.frameMs, frameBudgetMs(currentFrameCap()));
    // Three or four views still missing the floor with every cut made: one step coarser (floorScale.ts).
    if (this.floorWatch?.frame(now, this.frameMs, governor.level)) setRenderRatioCap(FLOOR_RATIO);
    // What this frame's messages started on screen, nearest first, within the frame's share (eventFx.ts).
    if (this.eventFx.waiting) {
      const tFx = perfProbe.on ? performance.now() : 0;
      this.eventFx.drain(this.view.cameraPosition(), governor.level, now);
      if (tFx) perfProbe.add(SYS.fx, tFx);
    }
    this.last = now;
    const local = this.local;

    // Fort Wars: with the Builder out in the build phase, number keys and the wheel pick pieces (R turns them).
    const building = !!local && !!this.forts?.holding(local.held, local.weapon?.id);
    if (local && building) {
      const pick = this.input.takeSlotRequest();
      if (pick) this.forts!.pick(pick - 1);
      const steps = this.input.takeWheel();
      if (steps) this.forts!.cycle(steps);
    }
    if (local) {
      // Each slice of the wheel remembers the weapon you used last in it, however you came to hold it.
      if (local.held && local.held !== this.notedHeld && local.inventory.has(local.held)) this.categoryPicks.note((this.notedHeld = local.held));
      // Weapon selection: a category key (1-8) brings back that category's last pick (again: the next weapon in it);
      // the mouse wheel steps through everything owned.
      const key = this.input.takeSlotRequest();
      if (key) {
        const next = categoryKeyPick(key, local.ownedCodes(), this.switchingFrom(local), this.categoryPicks);
        if (next) this.requestWeapon(next);
      }
      // U: the held weapon's next fire mode (spec §36), with the selector's click; the mode rides in the next input.
      if (this.input.takeFireModeSwitch() && local.alive && !this.seat) {
        const mode = local.cycleFireMode();
        if (mode) this.sfx.fireModeClick();
      }
      this.updateWheel(local, building);
      this.updateOrderWheel(local);
      this.updateChatWheel(local);
      this.updatePingWheel(local);
      this.touch?.update(this.touch ? this.touchContext(local) : undefined);
      const wheel = this.input.takeWheel();
      // Through a scope the wheel steps between its zoom levels instead of switching weapons.
      if (wheel && this.scopedNow && local.weapon?.view.zoomFov) this.zoomLevel = stepZoom(this.zoomLevel, wheel, zoomSteps(local.weapon));
      else if (wheel) {
        const owned = categoryOrder(local.ownedCodes());
        const i = owned.indexOf(this.switchingFrom(local));
        const next = owned[(((i + wheel) % owned.length) + owned.length) % owned.length];
        if (next) this.requestWeapon(next);
      }

      // Out of play: spectating by choice, or dead while the match runs. The controls watch instead of play.
      if (this.spectator) local.alive = false;
      const out = this.spectator || (!local.alive && this.phase === 'playing');
      if (!out && this.outOfPlay) {
        this.specCam.reset();
        this.hud.setKillCam(null);
        this.hideRecap();
        this.hud.setSpectating(null);
      }
      if (out && this.rules?.mode === 'core.lastman' && this.cardStay.over(dt, !this.specCam.killCam())) this.hideRecap();
      this.outOfPlay = out;
      this.input.spectating = out;
      this.input.spectatingFree = out && this.specCam.free;
      this.hud.setWatching(out);
      this.touch?.setWatching(out ? { join: this.spectator } : null);
      const picks = out ? this.input.takeSpectate() : { step: 0, toggle: false, used: false };
      let watched = picks.used || picks.step !== 0 || picks.toggle;
      this.input.frame(dt);
      if (local.alive && !this.seat) this.aimAssist(this.input, this.slot, local.eye, dt, now);
      else this.input.padSlow = 1;
      this.acc += dt;
      let moving = false;
      const viewTick = Math.round(this.interp.renderTick(now));
      while (this.acc >= TICK_DT) {
        this.acc -= TICK_DT;
        const sample = this.input.sample();
        if (this.phase === 'waiting' || this.phase === 'countdown' || this.phase === 'intermission') {
          // Loading, the countdown and the match's end: stand still (looking round is fine); the server holds everyone too.
          sample.forward = 0;
          sample.right = 0;
          sample.buttons = 0;
        }
        if (building && sample.buttons & BUTTON_RELOAD) {
          this.forts!.rotate();
          sample.buttons &= ~BUTTON_RELOAD;
        }
        if (out) {
          // Watching: the keys fly the free camera (if it's up), and nothing goes to the body you don't have.
          const up = this.input.spectateVertical();
          if (this.specCam.moveFree(TICK_DT, sample.forward, sample.right, up, this.input.yaw, this.input.pitch, this.input.freeFast, this.freeBounds)) watched = true;
          if (sample.forward || sample.right || sample.buttons || up) watched = true;
          sample.forward = 0;
          sample.right = 0;
          sample.buttons = 0;
        }
        // Look-to-steer (Options): the driver's vehicle steers toward where they look.
        if (this.seat && local.alive) {
          const ride = this.mounts?.mounts.get(this.seat[0]);
          if (ride && this.vehicleCam.steersByLook(ride.def, this.seat[1])) sample.buttons |= BUTTON_STEER_LOOK;
        }
        // Third person on foot: the host sends your rounds from the eye toward what the crosshair is on.
        if (this.thirdPerson && !this.seat && local.alive) sample.buttons |= BUTTON_THIRD_PERSON | this.shoulder.buttons(this.knowsShoulder);
        // Auto-reload (Options → Controls, on by default): the host starts an empty magazine's reload by itself.
        if (local.alive && autoReloadOn()) sample.buttons |= BUTTON_AUTO_RELOAD;
        // Taps fire at once with sprint held, and a pull while the gun comes up out of a sprint is kept (triggerLatch.ts).
        if (local.alive && !this.seat) sample.buttons = this.triggerLatch.apply(sample.buttons, local.raiseTicks > 0, !!local.state.sprint, local.weapon?.fireIntervalTicks ?? 0, local.paired);
        else this.triggerLatch.reset();
        moving ||= sample.forward !== 0 || sample.right !== 0;
        this.coachMoving ||= sample.forward !== 0 || sample.right !== 0;
        const before = { ...local.state.pos };
        const meleeNow = (sample.buttons & BUTTON_MELEE) !== 0;
        if (meleeNow && !this.meleeHeld && local.alive && !this.seat) this.localStrike(local.weapon, sample.forward, now);
        this.meleeHeld = meleeNow;
        const { input: cmd, shot: shot1, shot2, absorbed } = local.tick(sample, this.input.yaw, this.input.pitch, this.weaponAsk.want, viewTick);
        this.weaponAsk.sent(cmd.seq);
        if (local.portalTurn) {
          // Through a portal: you face the way you came out.
          this.input.yaw += local.portalTurn;
          local.portalTurn = 0;
        }
        // Mouse movement that pulled against the recoil brought the recoil down instead of turning the view.
        if (absorbed) {
          this.input.pitch += absorbed[0];
          this.input.yaw += absorbed[1];
        }
        if (this.forts) cmd.build = this.forts.code;
        const byHand = this.input.takeHandLook();
        const hand = this.handSigns.next(byHand);
        if (hand !== undefined) cmd.sp = hand;
        if (out) {
          // Camera input while watching is activity (the host's idle and away rules: PlayerInput.sp).
          if (watched || byHand) cmd.sp = 1;
          watched = false;
        }
        this.outbox.push(cmd);
        this.sfx.localStep(local, before, local.speedTicks > 0 ? SPEED_BOOST : 1, !!this.seat);
        const ammo = local.inventory.get(local.held);
        if (local.alive && sample.buttons & BUTTON_FIRE && ammo && ammo[0] === 0 && ammo[1] === 0 && local.weapon?.magazine) this.sfx.dryFire(now);
        // (Dual wielding: the second gun's round the same tick is a shot like the first's.)
        for (const shot of shot2 ? [shot1, shot2] : [shot1]) {
          if (!shot) continue;
          this.coachShots++;
          if (this.input.zooming) this.coachAimed++;
          // (A pair's shots sound from the hand that fired: the second gun's a little left, the first's a little right.)
          const hand = shotGun(shot, true);
          this.sfx.localShot(shot.def, shot.alt, shotDelay(this.acc, this.frameEwma), gunPan(local.paired || !!shot.off, hand), undefined, shot.charge);
          // The spray pattern (an option): single-round hitscan guns, round by round.
          if (!shot.alt && shot.def.kind === 'hitscan' && shot.def.pellets === 1 && shot.ends[0]) {
            const e = local.eye;
            const d = { x: shot.ends[0].x - e.x, y: shot.ends[0].y - e.y, z: shot.ends[0].z - e.z };
            const len = Math.hypot(d.x, d.y, d.z);
            if (len > 0.01) this.spray.shot(shot.def.id, { x: d.x / len, y: d.y / len, z: d.z / len }, (cmd.seq * 1000) / TICK_RATE);
          }
          if (isSwing(shot.def, shot.alt)) this.ownSwings.drawn(now);
          this.view.kick(shot.def, shot.alt, this.slot, { off: !!shot.off, tick: cmd.seq, paired: local.paired || !!shot.off, together: !!shot1 && !!shot2 });
          // Your rounds, drawn at once from your gun's muzzle as drawn (the viewmodel's in first person, the second
          // gun's for its own rounds, your character's in third) and kept for the match's word; a big single kick
          // shakes the camera on top of the prediction's mechanical recoil (ownShot.ts: every player on the screen's).
          const visual = drawOwnShot(this.view, this.ownRounds, shot, { eye: local.eye, slot: this.slot, now });
          // Controller vibration (Options → Accessibility): a buzz a round for automatics, a thump for heavy shots.
          if (shot.def.kind !== 'melee' || shot.alt) rumble(fireRumble(visual || 0.4, shot.def.fireIntervalTicks <= 8), this.input.padActive, this.input.padChoice);
        }
      }
      if (netProbe.on) for (const i of this.outbox) netProbe.inputAt.set(i.seq, now);
      this.opts.transport.sendInputs(this.outbox.splice(0));
      this.sfx.localWeapon(local);
      if (!out) this.opts.audio.setListener(local.eye, this.input.yaw, this.input.pitch);

      // Seated: the camera rides the vehicle (cockpit or chase, see VehicleCamera); seat guns replace your own weapon.
      this.mounts?.smooth(dt);
      this.drawPredictedVehicle(dt);
      // (Split screen: each other player's own predicted vehicle too.)
      for (const o of this.others) o.drawVehicle(dt);
      // Vehicles are posed before the camera, so a cockpit view rides the model drawn this frame (no lag, no jitter).
      if (this.mounts) this.view.updateMounts(this.mounts.mounts.values(), this.mannedTurret(), this.seatTurrets());
      const ride = local.alive && this.seat ? this.mounts?.mounts.get(this.seat[0]) : undefined;
      const seatDef = ride?.def.seats[this.seat?.[1] ?? 0];
      // The gun this seat fires: its own, or (the driver) an empty gunner seat's marked driverFires (the Tank's cannon).
      // (rideSeat.ts: the same rule for every player on the screen.)
      const { gunSeat, seatGun, handsBusy, unarmed } = seatHands(ride, this.seat?.[1] ?? 0, this.slot);
      local.seatGun = seatGun ?? null;
      local.unarmed = unarmed;
      const weapon = local.alive && !handsBusy ? local.weapon : undefined;
      const ready = local.raiseTicks === 0 && local.reloadTicks === 0;
      const zoomed = !!weapon?.view.zoomFov && this.input.zooming && ready;
      // Aiming down the sights of any other gun: a slight zoom and the gun brought up to the eye.
      const ads = !!weapon && !weapon.view.zoomFov && weapon.kind !== 'melee' && this.input.zooming && ready;
      if (!zoomed) this.zoomLevel = 0;
      const wantFov = zoomed ? weapon!.view.zoomFov! * (zoomSteps(weapon!)[this.zoomLevel] ?? 1) : ads ? DEFAULT_FOV * ADS_FOV : DEFAULT_FOV;
      // Scopes snap; sights ease in and out.
      this.fov = zoomed ? wantFov : this.fov + (wantFov - this.fov) * Math.min(1, dt * 14);
      this.adsAmount += ((ads ? 1 : 0) - this.adsAmount) * Math.min(1, dt * 14);
      // A real optic (opticView.ts): once the sights are up, the eye comes onto the model's own scope.
      // (The model's own tube, or the 2x optic your loadout put on the gun's top: optics.ts eyepieceOf.)
      const optic = this.opticEye.step(dt, weapon, ads && !this.thirdPerson, this.adsAmount, DEFAULT_FOV, local.rules);
      if (optic) this.fov = optic.fov;
      this.view.setOptic(optic);
      this.hud.setOptic(optic);
      // The optic sways and steadies like a scope once the eye is on it.
      this.scopedNow = zoomed || this.opticEye.blend > 0.5;
      const fov = this.fov;
      // Zoomed look speed: 1:1 with hip fire at the crosshair, times the player's zoom sensitivity.
      this.input.sensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, this.input.mouse.zoomSensitivity);
      this.input.padSensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, this.input.mouse.padZoom);
      // Full-body first person stands your character under the camera only while the camera is your own eyes.
      this.view.firstPersonEye = false;
      if (ride && seatDef) {
        // (rideSeat.ts: the ride as the camera reads it, and a ray that passes through the ride's own box.)
        const pose = this.vehicleCam.update(dt, rideFrame(ride, this.seat![1]!, this.view, this.input.crouchOn), this.input, rideCast((o, d, len) => local.physics.raycastHit(o, d, len), ride), fov, this.view.viewZoom);
        this.rideView = pose.mode;
        this.view.setCockpit(pose.mode === 'cockpit' ? ride.index : null);
        this.view.setCamera(pose.pos, pose.yaw, pose.pitch, pose.fov, pose.roll);
      } else {
        this.vehicleCam.reset();
        this.rideView = null;
        this.view.setCockpit(null);
        // The view eases down and up as you crouch, go prone or stand; between ticks it glides.
        const eye = local.eye;
        const offset = eye.y - local.state.pos.y;
        this.eyeOffset = this.eyeOffset === null || !local.alive ? offset : this.eyeOffset + (offset - this.eyeOffset) * Math.min(1, dt * 12);
        const drawn = local.renderPos(this.acc / TICK_DT);
        // How fast you're going on screen (the weapon bob keeps pace with it).
        const v = dt > 0 ? Math.hypot(drawn.x - this.drawnPos.x, drawn.z - this.drawnPos.z) / dt : 0;
        this.drawnSpeed += ((v > 20 ? 0 : v) - this.drawnSpeed) * Math.min(1, dt * 10);
        this.drawnPos = drawn;
        // The lean moves the eye out to the side (as the host has it: sim/moves.ts eyePoint), about the view's own right.
        const lean = this.leanView(local, dt);
        const head = { x: drawn.x + Math.cos(this.input.yaw) * lean.side, y: drawn.y + this.eyeOffset, z: drawn.z - Math.sin(this.input.yaw) * lean.side };
        // Out of play: the kill cam, following someone, or the free camera (the sound goes where the camera is).
        const watching = out ? this.spectatorCamera(now, local, fov, picks) : null;
        if (watching) {
          this.opts.audio.setListener(watching.pos, watching.yaw, watching.pitch);
        } else if (out) {
          // Nobody to watch: the view stays where you fell.
          this.opts.audio.setListener(local.eye, this.input.yaw, this.input.pitch);
          this.view.setCamera(head, this.input.yaw, this.input.pitch, fov);
        } else if (this.thirdPerson && local.alive) {
          // Over your shoulder, pulled in where a wall is in the way (shared/sim/thirdPerson.ts: the host aims
          // your rounds from the same camera).
          const cam = thirdPersonCamera((o, d, max) => local.physics.raycastWorld(o, d, max), head, this.input.yaw, this.input.pitch, local.shoulderAt(this.acc / TICK_DT, this.shoulder.left && this.knowsShoulder), cameraRoom(local, this.knowsShoulder), local.reachAt(this.acc / TICK_DT));
          // Squeezed in against a wall: your own body would fill the screen, so it isn't drawn.
          this.tpClose = cam.dist < TP_CLOSE;
          this.view.setCamera(cam.pos, this.input.yaw, this.input.pitch, fov, 0, cameraSpace(local, cam.pos, this.input.yaw, this.input.pitch));
        } else {
          // First person: the view carries the weapon's mechanical recoil (it is where your rounds go).
          const aimed = local.aimAngles(this.input.yaw, this.input.pitch);
          this.view.setCamera(head, aimed.yaw, aimed.pitch, fov, this.zipLean(local, dt, now) + lean.roll);
          this.view.firstPersonEye = true;
        }
      }
      // A toggled aim (Options → Accessibility) lets go on a weapon change, death or getting in a vehicle (and on a sprint: input.ts).
      const aimState = `${local.alive ? local.held : -1}:${this.seat ? 1 : 0}`;
      if (aimState !== this.aimState) {
        this.aimState = aimState;
        this.input.cancelAim();
      }
      this.view.setViewmodel(weapon, (this.hud.clawed = this.clawed(this.slot)));
      // A gun built with an optic you have since changed in your loadout is built again (a version check, cheap).
      this.view.refreshOptics();
      // Guns no longer carried free their first-person copies (and a held copy's video memory).
      if (local.inventory !== this.carriedInventory) {
        this.carriedInventory = local.inventory;
        const carried = [...local.inventory.keys()].sort((a, b) => a - b).join(',');
        if (carried !== this.carried) {
          this.carried = carried;
          this.view.trimViewmodels(new Set([...local.inventory.keys()].map((code) => weaponByCode(code)?.id).filter((id): id is string => !!id)));
        }
      }
      // A pair in hand (dual wielding): one hand reloads at a time, so only the gun whose turn it is dips; the second
      // gun comes up over the pair's raise.
      const pairSpec = weapon && local.paired ? akimboOf(weapon) : null;
      const [turn1, turn2] = pairSpec ? local.pairReloading() : [true, false];
      const reloadFrac = weapon && local.reloadTicks > 0 && turn1 ? Math.min(1, local.reloadTicks / 10, ((local.reload?.total ?? weapon.reloadTicks) - local.reloadTicks) / 10) : 0;
      const pairView = weapon && pairSpec ? { raise: akimboRaise(weapon, pairSpec) / TICK_RATE, reload: turn2 ? reloadDipAmount(local.reloadTicks2, local.reload2?.total ?? weapon.reloadTicks) : 0 } : null;
      // A thrown spear has left your hands (inHand: nothing to draw until it is picked up again).
      const thrownAway = !!weapon && inHand(weapon) && local.inventory.get(weaponCode(weapon))?.[0] === 0;
      // The shield arm (shared sim/offhand.ts): a shield you carry, on your left arm beside the blade in hand.
      const shield = local.alive && !this.seat ? sideShield(weapon ?? undefined, this.carriedDefs(local.inventory)) : null;
      this.view.updateViewmodel(dt, { moving, raise: local.state.roll ? 1 : weapon && weapon.raiseTicks ? Math.min(1, local.raiseTicks / weapon.raiseTicks) : 0, reload: reloadFrac, reloadRun: weapon && !pairSpec && local.reloadTicks > 0 && local.reload ? { run: local.reload, def: weapon } : null, hidden: thrownAway || zoomed || (this.thirdPerson && !ride) || this.rideView === 'chase', ads: this.adsAmount, speed: this.drawnSpeed, pair: pairView, braced: (local.state.stance ?? 0) > 0, shield: shield?.id ?? null, shieldUp: local.alive && !this.seat && local.shieldUp, shieldLeft: this.localShieldLeft, rounds: weapon ? local.inventory.get(weaponCode(weapon))?.[0] : undefined, refill: weapon && local.reloadTicks > 0 ? 1 - local.reloadTicks / (local.reload?.total ?? weapon.reloadTicks) : null });
      // The worn shield's health by the ammo readout (docs/GUNPLAY_SPEC.md, "Shields wear down and break").
      const worn = local.alive && !this.seat ? (weapon?.offhand ? weapon : shield) : null;
      this.hud.setShield(worn?.guard?.health ? worn.displayName : null, this.localShieldLeft ?? 100);
      // Planting the shield in hand as cover (Reload; the match's plantShield needs another weapon to hold).
      this.hud.setPlantHint(plantHintFor(weapon, { alive: local.alive, seated: !!this.seat, carried: local.inventory.size }));
      // The scope's reticle (100 units to the shorter side's edge) with its holdover marks (spec §5) at this zoom.
      this.hud.setScope(zoomed, zoomed ? holdoverFor(weapon!, local.rules, this.others.length ? shorterHalfTan(fov, this.view.viewAspect) : Math.tan(fov / 2) * Math.min(1, innerWidth / Math.max(1, innerHeight))) : [], (zoomed && opticFor(weapon!)?.kind.reticle) || 'fine');
      // The HUD's aim dot only for a gun with neither sights nor an optic: irons aim with the front sight, a glass carries its own mark.
      this.hud.setAds(this.thirdPerson ? 0 : this.adsAmount * (1 - this.opticEye.blend), !!weapon && !opticFor(weapon));
      this.scopeHold.step(dt, this.scopedNow, this.input, this.hud);
      this.scopeHold.stepEyeBox(dt, fov, this.scopedNow && !this.thirdPerson && local.alive ? local.aimAngles(this.input.yaw, this.input.pitch) : null, reduceFlashing(), this.input, this.hud);
      this.hud.setHealth(local.health, local.armor, local.alive);
      this.updateHoldAndWarning(local, dt);
      // Took damage since last frame: flash, pointing at the latest shot or blast near you.
      const lost = this.lastHealth + this.lastArmor - local.health - local.armor;
      if (local.alive && lost > 0) {
        const from = this.hurtFrom && performance.now() - this.hurtFrom.at < 400 ? this.hurtFrom : null;
        const pos = local.state.pos;
        const dir = from && Math.hypot(from.x - pos.x, from.z - pos.z) > 0.5 ? Math.atan2(from.x - pos.x, from.z - pos.z) - this.input.yaw : null;
        this.hud.hurt(dir, lost);
      }
      this.lastHealth = local.health;
      this.lastArmor = local.armor;
      this.hud.setStamina(local.state.stamina ?? 1, !!local.state.winded, local.alive, this.seat ? 0 : (local.state.stance ?? 0));
      // On a vehicle or turret gun the crosshair becomes a gunner's reticle (heat shown round it).
      this.hud.setGunnerReticle(seatGun && this.seat ? this.seat[2] : null);
      if (seatGun && this.seat) this.hud.setMountedGun(seatGun.displayName, this.seat[2], this.seat[3], gunSeat === null ? undefined : ride?.def.seats[gunSeat]?.ammo?.max);
      else {
        const second = local.paired ? local.offs.get(local.held) : undefined;
        const load = reloadShown(local);
        this.hud.setWeapons(local.inventory, local.held, !!load?.main, local.alive, handsBusy, second ? { mag: second.mag, reloading: !!load?.off } : null, load);
        if (local.weapon?.projectile?.emp) this.view.empCharge(local.windNow ?? 0);
        if (local.weapon?.projectile?.cover) this.view.foamCharges(this.hud.emp.out ? null : (local.inventory.get(local.held)?.[0] ?? 0));
      }
      // (With a second gun of the held weapon, the fire-mode key is "both guns" or "one gun".)
      const pairMode = local.pairMode();
      const modeShown = pairMode ? { label: pairMode === 'pair' ? 'Pair' : 'One gun', mode: 'semi', burst: pairMode === 'pair' ? { count: 2 } : null } : local.fireMode();
      this.hud.setFireMode(local.alive && !handsBusy && !(seatGun && this.seat) ? modeShown : null, pairMode ? 2 : local.weapon ? fireModeCount(local.weapon) : 1);
      this.hud.setThrowable(local.throwable, local.alive);
      // Holding G: show where the throw will go (bounces and the blast area). Cloaked, G only ends the cloak.
      const aiming = this.input.throwAiming && local.alive && local.throwable && !handsBusy && !endsCloak(this.myClass) ? local.throwable.kind : null;
      aimThrow(this.view, aiming, local.state.pos, this.input.yaw, this.input.pitch);
      // The throwable in your hands while you line it up (first person; your own model in third person throws as before).
      this.view.setThrowHold(aiming && !this.thirdPerson ? aiming : null);
      // A pair in hand (dual wielding): right mouse, LT and touch's Aim are the second gun's trigger, always held (no
      // aiming, so no toggled aim), and touch's Fire pulls both.
      this.input.overShoulder = this.thirdPerson && local.alive && !this.seat;
      this.input.pairTrigger = local.alive && !handsBusy && local.paired;
      // A worn shield the hand leaves free to raise (docs/GUNPLAY_SPEC.md "Shields that block"): right mouse raises it.
      this.input.altTrigger =
        this.input.pairTrigger || (!!local.weapon?.alt && local.weapon.kind === 'melee') || (local.alive && !this.seat && !!raisableShield(local.weapon ?? undefined, this.carriedDefs(local.inventory)));
      // A second trigger that comes first (the Battle Axe's blunderbuss): the trigger fires it, right mouse swings.
      this.input.swapTriggers = !this.input.pairTrigger && !!local.weapon?.alt?.first && !local.seatGun;
      // A scope or optic in hand: Shift holds your breath through it, so it doesn't let a toggled aim go.
      this.input.breathScope = !!local.weapon && (!!local.weapon.view.zoomFov || !!eyepieceOf(local.weapon, opticFor(local.weapon)));
      this.hud.setMessageMenu(this.input.msgMenu && this.rules?.emotes !== false, QUICK_MESSAGES);
      this.hud.setClassMenu(this.classesOn && this.input.classMenu, this.classesOn ? { current: this.myClass?.[0] ?? null, next: this.myClass?.[1] ?? null, full: this.classesFull(), fav: this.favClassIndex(), ...(seatPad(this.input.padChoice) ? { cursor: this.input.classCursor } : {}), pick: (i) => this.input.chooseClass(i) } : null);
      this.hud.setStatusLines(statusLines({ disc: this.myDisc, cls: this.myClass, sentryUp: this.sentryUp(), airstrike: local.throwable?.kind === 'airstrike', key: (a) => (a === 'throw' && touchHints() ? '' : hintKey(a)) }));
      this.hud.setPowerups(local.speedTicks / TICK_RATE, local.damageTicks / TICK_RATE, local.jetFuel === null ? null : local.jetFuel / JET.max, this.uav, this.jam, streakLabel(this.streak, this.rules), local.power);
      // A spectator isn't waiting to respawn: no "Respawning…".
      this.hud.setCountMessage(this.respawnWait.text(this.input.respawnAsked, this.respawnIn, local.alive, now));
      this.input.respawnAsked = false;
      this.hud.setStatus(this.phase, this.timeLeft, local.alive || this.spectator, this.winner, this.outcome, this.winWhy, local.health > 0);
      this.rouletteHud?.frame(now);
      this.updateScenarioHud(local, now);
      this.coachFrame(local, now, dt, ride, !!ride && seatDef?.role === 'driver' && ride.def.kind === 'vehicle');
      this.keyCardFrame(local, dt);
    }
    // Split screen: the screen's other players, each with their own controller, prediction, view and HUD.
    if (this.others.length) {
      const tick = Math.round(this.interp.renderTick(now));
      this.padsFrame(now);
      for (const o of this.others) o.frame(dt, now, tick);
      this.view.useSeat(0);
      // Their ears (docs/SPLIT_SCREEN.md, "Sound"): a sound in the world is heard by the local player nearest to it.
      this.opts.audio.setEars(this.others.map((o) => o.ear()).filter((e): e is Ear => !!e));
    } else this.padsFrame(now);
    if (this.scenario) {
      this.view.scenario.apply(this.scenario.entities, this.scenario);
      // Physics barrels drawn on the remote players' clock (between snapshots, as everyone else is), but the ones somebody
      // on this screen pushes where their own steps have them (barrelGive.ts).
      const gives = this.scenario.barrelIds.length ? this.seatLocals().map((l) => l.barrels) : [];
      if (this.scenario.barrelVersion || this.barrelLead.wanted(gives)) {
        this.view.scenario.applyBarrels(this.barrelLead.apply(this.scenario.barrelPoses(this.interp.renderTick(), this.barrelPoses), this.scenario, gives, dt));
      }
      // Platforms are drawn where you are in time (your predicted tick), so what you stand on stays under your feet.
      if (this.scenario.movers.defs.length && this.local) {
        const tick = this.local.predTick - 1 + this.acc / TICK_DT;
        this.view.scenario.applyMovers(this.scenario.movers, tick);
        this.view.applyMoverProps(this.scenario.movers, tick);
      }
      this.view.applyPropStates(this.scenario.entities);
    }
    this.view.updatePickups(this.taken, now, this.pickupItems);
    this.view.updateDrops(this.drops, now);
    const shells = this.interp.sampleProjectiles(now);
    this.view.updateProjectiles(shells, this.slot);
    // (Effects, for a recording: a new patch of oil or fire lays its mark and lights its flames here.)
    const tZones = perfProbe.on ? performance.now() : 0;
    this.view.updateZones(this.zones, now);
    if (tZones) perfProbe.add(SYS.fx, tZones);
    // Fires crackle, gas hisses, a gravity field pulls and a flare burns while they last (their makers' active sounds).
    // (A shared screen: by the nearest local player's ears.)
    if (!document.hidden) this.activeSound.update(this.zones, shells, this.earPlaces(this.view.cameraPosition()), performance.now());
    else this.activeSound.stop();
    this.updateDayCycle(now);
    this.listenerRoom.update(this.roomEar ?? this.view.cameraPosition(), performance.now());
    if (!document.hidden) {
      const indoors = this.bedIndoorLevels();
      this.ambience?.update(this.view.weather.current, this.view.listenerShelter(), indoors, performance.now());
      this.mapSounds?.update(this.interp.renderTick(now), this.earPlaces(this.view.cameraPosition()), this.view.weather.current, this.ambience?.id === 'night', indoors, performance.now());
    }
    if (this.mounts) {
      const manned = this.seat ? this.mounts.mounts.get(this.seat[0]) : undefined;
      this.hud.setVehicle(manned?.alive ? { name: manned.def.displayName, pct: manned.health, burning: manned.def.kind === 'vehicle' && mountDamageState(manned.health / 100, manned.burning) === 'burning' } : null);
      // Health bars over damaged vehicles and turrets in sight (rideSeat.ts: every player's own, in their own view).
      const cam = this.view.cameraPosition();
      this.hud.setVehicleBars(vehicleBars(this.mounts.mounts.values(), manned, cam, (p) => this.view.project(p)));
      // Engines run while anyone rides: yours unpositioned, the nearest others' from where they are (a shared screen:
      // every local rider's own is round them, the others' by the nearest local player).
      const ridden = this.others.length ? [manned?.alive ? manned.index : -1, ...this.others.map((o) => o.riding())].filter((i) => i >= 0) : null;
      if (!document.hidden) this.engineSound.update(this.mounts.mounts.values(), ridden ?? (manned?.alive ? manned.index : null), this.earPlaces(cam), performance.now());
      else this.engineSound.stop();
      if (!document.hidden) this.weatherSound.update(this.view.weather.current, this.view.listenerShelter(), performance.now());
      if (!local) this.view.updateMounts(this.mounts.mounts.values(), this.mannedTurret(), this.seatTurrets());
    }
    this.hud.setStatusTint(statusColor(this.local?.alive ? this.localStatus : 0));
    // Frozen solid by chill (a Frost-Bore's solid hit, a full chill bar; shared sim/frost.ts): the look held, and the
    // same gentle frost over the view as in a freeze blast's ice (eased in and out, calmer with Reduce flashing).
    // Held in a freeze blast's ice, the look is held too (owner, 2026-12-13).
    const solid = !!this.local?.alive && !this.seat && (!!this.local.iced || (this.localStatus & STATUS_FROZEN) !== 0);
    this.input.lookHeld = solid;
    this.hud.setFrost(solid, reduceFlashing());
    this.hud.tickHurt();
    this.hud.tickHeavy();
    this.hud.tickRewound();
    const poses = this.interp.sample(now);
    // Riders are drawn on their seats of the vehicle as drawn this frame (not where their own, interpolated pose
    // has them: that runs behind the vehicle's clock, and at speed they drifted out of the back of it).
    if (this.mounts) this.riderPlacement.place(poses, this.mounts.seatedRiders(), (i, o) => this.view.seatPoint(i, o), dt);
    // Splashes and ripples where players and projectiles meet water.
    this.view.scenario.liquids.fx.track(poses, shells);
    this.modeHud?.frame(poses, local?.alive ? local.eye : null, this.input.yaw, now);
    this.forts?.frame(local?.alive ? local.eye : null, this.input.yaw, this.input.pitch, !!local?.alive && building, poses.filter((p) => p.slot !== this.slot), local?.alive ? local.state.pos : null);
    // Drawn as others see you: on foot in third person, and in a seat in the chase view (ownBody.ts).
    const bodyDrawn = ownBodyDrawn({ alive: !!local?.alive, seated: !!this.seat, rideView: this.rideView, thirdPerson: this.thirdPerson, tpClose: this.tpClose });
    // Your own character drawn where prediction has you (not the delayed server copy): in third person, and in
    // full-body first person (under the camera).
    // Split screen: only while you watch it yourself (third person). In first person the screen's other players see
    // your character where the match's delayed copy has it, as they see everyone's: their rounds are judged against
    // what they were shown (lag compensation), and a body drawn ahead of that could not be hit where it was drawn.
    const mine = local?.alive && !this.seat ? poses.find((p) => p.slot === this.slot) : undefined;
    // (Split screen, third person: the delayed copy, kept for the other views, which draw your character there: SP01.)
    const judged = mine && bodyDrawn && this.others.length ? { x: mine.x, y: mine.y, z: mine.z } : null;
    if (mine && local && (bodyDrawn || !this.others.length)) Object.assign(mine, ownPose(local, this.drawnPos, this.input.yaw, this.input.pitch), { shield: local.alive && !this.seat ? (sideShield(local.weapon ?? undefined, this.carriedDefs(local.inventory)) ?? undefined) : undefined, shieldUp: local.alive && !this.seat && local.shieldUp });
    const self = bodyDrawn ? mine : undefined;
    this.view.setBodyBack(this.slot, 0, judged, mine);
    // In a seat: the pose riderPlacement put on your seat of the vehicle as drawn (seated and holding as every rider
    // is), turned where you look now rather than where the server last had you.
    const rider = bodyDrawn && this.seat ? poses.find((p) => p.slot === this.slot && p.alive) : undefined;
    if (rider) Object.assign(rider, { yaw: this.input.yaw, pitch: this.input.pitch });
    if (self && local) {
      // The gun points where your rounds go: at what the crosshair is on (ownBody.ts ownAim).
      const aim = ownAim(local, this.input.yaw, this.input.pitch, local.shoulderAt(this.acc / TICK_DT, this.shoulder.left && this.knowsShoulder), this.knowsShoulder, local.reachAt(this.acc / TICK_DT));
      self.pitch = aim.pitch;
      self.aimYaw = aim.aimYaw;
      this.tpAim = { yaw: aim.aimYaw, pitch: aim.pitch };
    }
    // Your own canopy in first person (third person draws it over your character).
    this.view.updateLocalCanopy(local?.alive && !self && !this.seat && local.state.chute ? this.drawnPos : null, this.input.yaw, local?.state.chute ?? 0);
    this.view.updateLocalTrolley(local?.alive && !self && !this.seat && local.state.zip !== undefined ? this.drawnPos : null, local?.state.zip, local?.scale ?? 1);
    // Split screen: another player in third person, or riding with the chase camera, sees their own character too
    // (drawn for every view: GameView.setSeatSlots): on foot where their prediction has them, in a seat turned where
    // they look now (seatPlayer.ts poseBody).
    if (this.others.length) {
      this.view.setSeatSlots([this.slot, ...this.others.map((o) => (o.bodyDrawn ? -1 : o.slot))]);
      for (const o of this.others) o.poseBody(poses);
    }
    // Hostage Rescue: the hostages walk about like everyone else.
    const hostages = this.modeHud?.hostagePoses() ?? [];
    const tAvatars = perfProbe.on ? performance.now() : 0;
    this.view.updateAvatars(
      hostages.length ? [...poses, ...hostages] : poses,
      self || rider ? -1 : this.slot,
      (id) => {
        if (id >= HOSTAGE_SLOT_BASE) return { npc: { color: '#cfc4a8', scale: 1, female: id % 2 === 1 } };
        const npc = this.npcLook(id);
        // About half of each squad uses the female mannequin.
        if (npc?.creature) return npc.size === 1 ? { creature: npc.creature } : { creature: npc.creature, size: npc.size };
        // (A zombie has its claws, not the knife it strikes with.)
        if (npc?.look) return { look: npc.look, ...(npc.scale === 1 ? {} : { size: npc.scale }), ...(npc.zombie ? { bare: true } : {}) };
        if (npc) return { npc: { color: npc.color, scale: npc.scale, female: id % 2 === 1, ...(npc.zombie ? { zombie: true } : {}) } };
        const role = npcLookRole(this.looks.get(id));
        if (role && NPC_ROLE_SPECS[role].creature && isCreature(role)) return { creature: role, armed: true };
        const size = this.sizeOf(id);
        const bare = this.clawed(id) ? { bare: true } : {};
        return size === 1 ? { look: this.looks.get(id), ...bare } : { look: this.looks.get(id), size, ...bare };
      },
      this.phase === 'intermission',
      (id) => {
        // Allies get a calm marker (your choice in Options), enemies a red one so they read as the bad guys.
        const mine = this.hud.team(this.slot);
        const theirs = id < NPC_ID_BASE ? this.hud.team(id) : undefined;
        // Fireteams: your squadmates in your squad's colour (Part 2).
        if (this.squadHud.isMate(id, this.slot)) return SQUAD_COLOR;
        if (mine && theirs && mine.id === theirs.id) return this.markers.ally === 'team' ? mine.color : this.markers.ally;
        if (mine && theirs) return this.markers.enemy;
        // Free-for-all: your party's people get the ally marker (ffaParty.ts).
        if (!mine && id < NPC_ID_BASE && this.hud.partyMate(id)) return this.hud.partyColor;
        return null;
      },
      this.mounts?.riders(),
      this.mounts?.sitters(),
    );
    if (tAvatars) perfProbe.add(SYS.avatars, tAvatars);
    this.updateGlints(dt, poses);
    if (this.prizes.length) this.touchPrizes();
    this.sfx.remoteSteps(poses, this.riderPlacement.placed);
    this.sfx.tick(performance.now());
    this.captions.update(performance.now());
    if (this.fxWatch) {
      const me = this.local;
      this.fxWatch.update(me ? [...poses.filter((p) => p.slot !== this.slot), { slot: this.slot, x: me.state.pos.x, y: me.state.pos.y, z: me.state.pos.z, alive: me.alive, grounded: me.state.grounded, ...(me.state.zip !== undefined ? { zip: me.state.zip } : {}) }] : poses);
    }
    const tHud = perfProbe.on ? performance.now() : 0;
    // After the scoreboard, the post-match screen (Tab brings the board back while held).
    const progressUp = !!this.progress && this.phase === 'intermission' && !this.input.scoreboardShown && !this.cardAway && this.progress.turn.up(performance.now(), this.timeLeft, this.voteHud?.left ?? null, this.cardHold);
    if (progressUp) this.progressScreen!.show(this.progress!.p, this.afterActions(), () => cardResult(this.progress!.result, this.hud.boardData(this.scores, this.slot, true), !!this.opts.story));
    else if (this.progressScreen?.open) this.progressScreen.hide();
    if (progressUp !== this.cardUp) {
      this.cardUp = progressUp;
      // The card's choices want the mouse (as the vote does); the pause menu stays away until Esc asks for it.
      if (progressUp) {
        this.votePause = false;
        if (document.pointerLockElement) document.exitPointerLock();
      }
      this.updatePause();
    }
    this.hud.renderScoreboard(!progressUp && (this.input.scoreboardShown || this.phase === 'intermission' || (this.stagedAt > 0 && (this.loadingUp || performance.now() < this.boardUntil))), this.scores, this.slot, this.phase === 'intermission');
    if (this.hud.compact) this.drawStrip();
    else this.hud.setTeamScore(this.scores, this.slot, this.rules?.scoreLimit ?? 0, this.allied);
    if (local) {
      const blips = mapBlips(this.minimapBlips(this.slot, this.hud, poses, this.uav > 0), this.hud.emp.out);
      // Jammed by an enemy Counter-UAV: no blips at all.
      this.hud.minimap.update(local.eye.x, local.eye.z, this.input.yaw, this.jam > 0 ? [] : blips);
      // The whole map (M): the same dots, the map entire, north up.
      if (this.bigMap && !this.bigMap.hidden) this.hud.minimap.drawWhole(this.bigMap, local.eye.x, local.eye.z, this.input.yaw, this.jam > 0 ? [] : blips, !this.hud.emp.out);
      if (this.couchPanel) this.drawCouchPanel(local);
      this.updatePings(local, poses, now);
      this.damageNumbers.update((p) => this.view.project(p), now);
      this.updateNoticedCue(local, poses, now);
      // On the game's clock (inputs), so a slow frame rate doesn't split a burst or stretch the settle time.
      this.spray.update(local.gun, (local.inputSeq * 1000) / TICK_RATE);
    }

    this.frames++;
    if (now - this.fpsAt >= 1000) {
      const secs = (now - this.fpsAt) / 1000;
      this.fps = this.frames / secs;
      this.correctionsPerSec = ((local?.corrections ?? 0) - this.lastCorrections) / secs;
      this.lastCorrections = local?.corrections ?? 0;
      this.kibPerSec = (this.opts.transport.bytesIn - this.bytesInAt) / 1024 / secs;
      this.bytesInAt = this.opts.transport.bytesIn;
      this.frames = 0;
      this.fpsAt = now;
    }
    this.botDebug?.draw();
    this.hud.renderPerf(
      this.showStats,
      {
        ...(this.showStats ? this.perf.lines() : {}),
        ...(this.showStats ? { tab: `outside our script ${this.toll.lastSecondMs.toFixed(1)} ms a frame (late frames)${this.toll.streak >= 5 ? `, over 8 ms for ${this.toll.streak} s: the tab is slowing, a reload helps` : ''}` } : {}),
        renderer: this.opts.rendererKind,
        match: this.opts.transport.label,
        ...(this.showStats ? {} : { fps: this.fps.toFixed(0), frame: `${this.frameMs.toFixed(1)} ms` }),
        ping: `${this.opts.transport.rttMs.toFixed(0)} ms`,
        'down (client)': `${this.kibPerSec.toFixed(1)} KiB/s`,
        corrections: `${this.correctionsPerSec.toFixed(1)}/s (last ${((local?.lastCorrection ?? 0) * 100).toFixed(1)} cm)`,
        'unacked input': local?.pendingCount ?? 0,
        position: local ? `${local.state.pos.x.toFixed(1)}, ${local.state.pos.y.toFixed(1)}, ${local.state.pos.z.toFixed(1)}` : '-',
      },
      this.serverStats,
      () => this.newest.filter((p) => p.st).map((p) => `  ${this.hud.name(p.s).padEnd(14)} ${p.st}`),
    );
    this.perf.visible = this.showStats;
    if (tHud && perfProbe.on) perfProbe.add(SYS.hud, tHud);
    // Nothing to draw before the welcome (no map yet: the loading screen is up). Drawing the empty scene compiled its
    // sky and effect shaders in one long frame (over a second in software on a busy machine), and the welcome waited
    // behind it: the editor flow's TEST-start flake (2026-11-18). Those shaders build after the map, under the loading screen.
    if (!this.map) return;
    this.view.behindVeil = this.loadingUp && perfOn('veildraws');
    this.held.before(performance.now());
    if (!perfProbe.on) {
      this.view.render();
      return this.held.after(performance.now());
    }
    this.view.countDraws();
    const r0 = performance.now();
    this.view.render();
    this.held.after(performance.now());
    const end = performance.now();
    perfProbe.render = end - r0;
    const counts = this.view.perfCounts();
    // (The probe closes this frame when the next one starts: the recorder gets the frame before, with its own counts.)
    perfProbe.endFrame(end, counts);
    this.perf.noteFrame(counts);
    const engine = this.view.scene.getEngine();
    this.perf.noteDrawn({ width: engine.getRenderWidth(), height: engine.getRenderHeight(), scaling: engine.getHardwareScalingLevel() });
    this.recorder?.noteFrame(counts);
    this.comparing?.noteFrame();
  }
}

/** NPCs ride the same interpolation as players; fields they don't have are zero. */
function npcAsPlayer(n: NpcSnapshot): PlayerSnapshot {
  return { s: n[0], p: [n[1], n[2], n[3]], vy: 0, g: 1, yaw: n[4], pitch: n[5], hp: n[6], ar: 0, alive: n[9], w: n[10], pu: 0 };
}

/** This browser is a phone or tablet (touch first): hosting on it stops when its screen goes off. */
function phoneHost(): boolean {
  try {
    return matchMedia('(pointer: coarse)').matches && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

