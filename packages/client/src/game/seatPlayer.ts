import { takeLifeFacing } from './lifeFacing.ts';
import { BUILT_MOUNT_BASE, BUTTON_AUTO_RELOAD, BUTTON_FIRE, BUTTON_MELEE, BUTTON_STEER_LOOK, BUTTON_THIRD_PERSON, CLASS_IDS, CORE_WEAPONS, HOLD_CANCEL_TEXT, HOLD_KINDS, HOLD_LABEL, JET, NPC_ID_BASE, PLAYER, QUICK_MESSAGES, REFUSALS, REFUSAL_TEXT, SPEED_BOOST, getItem, orderSay, type HoldKind, type GameEvent, type PlayerInput, type MatchPhase, type MatchRules, type PlayerSnapshot, type RosterEntry, type ScoreEntry, type SeatState, type ServerMessage, TICK_DT, TICK_RATE, type Vec3, type WeaponDefinition, akimboOf, akimboRaise, fireModeCount, mountDamageState, rigidOf, thirdPersonCamera, raisableShield, sideShield, weaponByCode } from '@tiletrigger/shared';
import { mapsAtStart, mapsHint, nextMaps } from './mapToggle.ts';
import { reloadShown } from './reloadShown.ts';
import { DamageNumbers, autoReloadOn } from './combatReadouts.ts';
import { blastReached } from './blastCue.ts';
import { CRASH_REACH, blastReach, blastShake, crashShake } from './cameraShake.ts';
import { OwnRounds } from './ownRounds.ts';
import type { CaptionEar, SoundCaptions } from './soundCaptions.ts';
import { drawOwnShot, hitKickOf, nearness } from './ownShot.ts';
import { blastRumble, fireRumble, hitRumble, rumble } from './rumble.ts';
import { reduceFlashing } from './reduceFlashing.ts';
import { ownLine } from './ownLines.ts';
import { RespawnWait } from './respawnWait.ts';
import { endsCloak, statusLines } from './statusLines.ts';
import { aimThrow } from './throwArc.ts';
import { streakLabel } from './streakLabel.ts';
import { Dive } from './dive.ts';
import { LowHealthWarning } from './lowHealth.ts';
import type { MinimapBlip } from './minimap.ts';
import { mapBlips } from './empOut.ts';
import { PingBoard } from './pings.ts';
import { ChatBox } from './chatBox.ts';
import { chatHears } from '@tiletrigger/shared/chat';
import { SquadHud, type SquadMate } from './squadHud.ts';
import { clawed } from './claws.ts';
import type { ModeHud } from './modeHud.ts';
import { loadFirstPersonMode } from './graphicsSettings.ts';
import type { EndReason } from './careerTally.ts';
import { HandSigns } from './handSign.ts';
import { awayLine } from './person.ts';
import type { Hud } from './hud.ts';
import { InputState } from './input.ts';
import { loadSeatStickPrefs } from './mousePrefs.ts';
import { aimAssistChoice, loadSeatAimAssist } from './aimAssist.ts';
import { couchLineup } from '../couchSeats.ts';
import { SEAT_COLORS } from './couch.ts';
import { zoomLookScale } from './lookFilter.ts';
import { holdoverFor } from './holdover.ts';
import { OpticEye } from './opticEye.ts';
import { eyepieceOf, opticFor } from './optics.ts';
import { ScopeHold } from './scopeHold.ts';
import { shorterHalfTan } from './viewsProbe.ts';
import { gunPan, reloadDipAmount, shotGun } from './pairView.ts';
import type { SeatSounds } from './sessionAudio.ts';
import type { Ear } from '../audio/ears.ts';
import type { LocalPlayer } from './prediction.ts';
import { rememberSeatControls } from '../couchGuests.ts';
import { Seat } from './seat.ts';
import { ADS_FOV } from './sightPose.ts';
import type { Transport } from './transport.ts';
import { TriggerLatch, shotDelay } from './triggerLatch.ts';
import { DEFAULT_FOV, slotColor, type GameView } from './view.ts';
import { WeaponRequest } from './weaponRequest.ts';
import { CategoryPicks, WHEEL_CATEGORIES, type WheelCategory, byCategory, categoryKeyPick, categoryOrder } from './wheelCategories.ts';
import { CategoryWheel, WeaponWheel, wheelEntries } from './weaponWheel.ts';
import { CHAT_WHEEL_TYPE, LATCHED_HINT, chatEntries, orderEntries, orderOfPick, pingEntries, squadCallout } from './sayWheels.ts';
import { KILL_CAM_SECONDS, SpectatorCam, followable, type CameraPose, type FreeBounds, type SpectateRule } from './spectatorCam.ts';
import { padWords, type PadChoice } from '../seatPad.ts';
import { PAD_HINTS } from './keyBindings.ts';
import { plantHintFor } from './plantHint.ts';
import { usePrompt, type UseWorld } from './usePrompt.ts';
import type { ClientMount } from './mountState.ts';
import { Shoulder, loadShoulderPrefs, saveShoulderPrefs, shoulderPrefs } from './shoulder.ts';
import { TP_CLOSE, cameraRoom, cameraSpace, ownAim, ownBodyDrawn, ownPose, type RideView } from './ownBody.ts';
import type { RemotePose } from './interpolation.ts';
import { rideCast, rideFrame, seatHands, vehicleBars } from './rideSeat.ts';
import { VehicleCamera } from './vehicleCamera.ts';
import { VehiclePrediction, predictVehicles } from './vehiclePrediction.ts';

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;

/** What a seat after the first needs of the session it plays in (session.ts). */
export interface SeatHost {
  readonly view: GameView;
  readonly transport: Transport;
  readonly canvas: HTMLCanvasElement;
  phase(): MatchPhase;
  timeLeft(): number;
  winner(): string | null;
  /** What broke the tie, when a tie-break decided the match, or that nobody won. */
  winWhy?(): EndReason | null;
  rules(): MatchRules | null;
  /** The NPCs' names for this seat's kill feed and kill cam. */
  nameNpcs(hud: Hud): void;
  scores(): ScoreEntry[];
  allied(): boolean;
  /** The pause menu is up, the match is loading, or the first player has not started: nobody plays. */
  playing(): boolean;
  /** Classes are in play, and which are full for the player in `slot` (their own class, `current`, never is). */
  classesOn(): boolean;
  classesFull(slot: number, current: number | null): boolean[];
  /** A local player for this map, set up as the first seat's is (its pads, ladders, rules…). */
  makeLocal(slot: () => number, hud: Hud): LocalPlayer | null;
  /** Everyone as drawn this frame, the minimap's dots for a player, and the scenario's marked objective. */
  poses(): readonly { slot: number; x: number; y: number; z: number; alive: boolean; yaw: number; pitch: number }[];
  minimapBlips(slot: number, hud: Hud, poses: readonly { slot: number; x: number; y: number; z: number; alive: boolean }[], uav: boolean, pings: PingBoard, squad: SquadHud): MinimapBlip[];
  /** A squadmate's card (name, character, health, alive), and a character's portrait. */
  squadMate(slot: number, hud: Hud): SquadMate;
  portraitOf(look: string): Promise<string>;
  objectivePoint(): Vec3 | null;
  /** The match's world as a Use prompt needs it (usePrompt.ts); null before the map is in. */
  useWorld(): UseWorld | null;
  /** The match's turrets and vehicles as this browser has them (mountState.ts), by index; null before the map is in. */
  mounts(): ReadonlyMap<number, ClientMount> | null;
  /** Whom someone out of play may watch (teammates only in a team match that others play in…). */
  spectateRule(pureSpectator: boolean): SpectateRule;
  /** Where the free camera may fly, and someone's health (0 to 1) as last heard. */
  freeBounds(): FreeBounds | null;
  /** Whether the host knows the third-person camera's left shoulder (the welcome's `sh`). */
  knowsShoulder(): boolean;
  /** Muted on this device (their chat and quick messages are not shown). */
  muted(slot: number): boolean;
  health(slot: number): number | undefined;
  /** A hit of this seat's own shot, on their HUD (the first player's rule: head, armor, a shield's ring; the target's name and health). */
  hitFeedback(hud: Hud, hits: readonly (number | null)[]): void;
  /** A player's size as the match plays it (their character's, Roulette's tiny roll): their eye and body follow it. */
  sizeOf(slot: number): number;
  /** Their own Sound captions, in their view's HUD, measured from them (soundCaptions.ts). */
  captions(box: HTMLElement, who: CaptionEar): SoundCaptions;
  /** Aim assist for this seat (session.ts aimAssist): its own strength, the host's rule, its pull and stick slowdown. */
  aimAssist(input: InputState, slot: number, eye: Vec3, dt: number, now: number): void;
  /**
   * This seat's own sounds (sessionAudio.ts SessionAudio.seat: their gun, steps, reloads and hits play centred, as the
   * first player's do), and the smoothed frame time their shots' sounds are spaced by (triggerLatch.ts shotDelay).
   */
  sounds(slot: () => number, head: () => Vec3 | undefined): SeatSounds;
  frameTime(): number;
  /** Three or four players share the screen: each view a quarter (its corner minimap starts hidden: mapToggle.ts). */
  quarter(): boolean;
}

/** How many ticks' halves (the host's `seats` word, the snapshot's own entry) wait for the other. */
const KEPT = 12;

/**
 * Split screen (docs/SPLIT_SCREEN.md, step 2): a local player after the first. It has its own controller, its own
 * prediction, its own view (the renderer's seat) and its own HUD in its view's box; the match, the world and
 * everything drawn in it are the session's, once for everyone.
 *
 * The first cut plays on foot: move, look, jump, crouch, sprint, fire, aim, reload, switch weapons, throw, die and
 * come back. Since then: the class screen, the low-health warning, the minimap, the mode's status and markers, damage
 * numbers, the weapon wheel, spectating, the kill cam and free camera, pings and the squad panel, the chat log and
 * whole map, the order, quick-chat and ping wheels, the Use prompt, and a seat in a turret or vehicle (their own
 * camera, the seat's gun, their driving predicted), their own ears (their gun, steps and hits centred; the world
 * placed from whichever local player is nearest), third person on foot (R3: their own camera over the shoulder,
 * their character where their prediction has them), and their own rounds drawn as they fire, from the gun in their
 * hands (ownShot.ts; a heavy shot, a hit taken and a blast near them shake their own view and their own controller).
 */
export class SeatPlayer {
  readonly seat: Seat;
  /** What a hint shows for an action on their controller, in its own words (a move key: the stick's way). */
  private readonly padKey = (action: string): string => padWords(PAD_HINTS[action] ?? '', this.seat.input.padModel);
  private readonly weaponAsk = new WeaponRequest();
  private readonly triggerLatch = new TriggerLatch();
  private readonly categoryPicks = new CategoryPicks();
  private notedHeld = 0;
  private readonly outbox: PlayerInput[] = [];
  private readonly handSigns = new HandSigns();
  private acc = 0;
  private fov = DEFAULT_FOV;
  private adsAmount = 0;
  /** Their eye on a real optic, as the first player's (opticEye.ts). */
  private readonly opticEye = new OpticEye();
  private eyeOffset: number | null = null;
  private drawnPos: Vec3 = { x: 0, y: 0, z: 0 };
  private drawnSpeed = 0;
  private livedBefore = false;
  private lastHealth = 0;
  private lastArmor = 0;
  private hurtFrom: { x: number; z: number; at: number } | null = null;
  /** The host's word on this seat by snapshot tick (`seats`), until the snapshot itself is read. */
  private readonly states = new Map<number, SeatState>();
  /** This seat's player in the snapshots read, by tick, until the host's word for that tick is here. */
  private readonly bodies = new Map<number, PlayerSnapshot>();
  private paired = -1;
  private toReconcile: Parameters<LocalPlayer['reconcile']> | null = null;
  /** What this seat's player holds on the shield arm, from its own snapshot entry. */
  private shieldLeft: number | undefined;
  /** This seat's class as the host has it (current, next, ability…), Classes only. */
  private myClass: readonly number[] | null = null;
  /** Disc Arena: their power disc and its throws left (PrivateState.dp). */
  private myDisc: readonly number[] | null = null;
  /** Their own low-health warning, damage numbers, UAV and jam seconds, and the mode's HUD (objectives, markers). */
  private readonly lowHealth = new LowHealthWarning();
  /** Their head under water (dive.ts). */
  private readonly dive = new Dive();
  private readonly damageNumbers: DamageNumbers;
  private uav = 0;
  private jam = 0;
  /** Their kill streak. */
  private streak = 0;
  /** Seconds until their respawn key works again (PrivateState `rw`), 0: it does; the line says so once it is pressed. */
  respawnIn = 0;
  private readonly respawnWait = new RespawnWait();
  private modeHud: ModeHud | null = null;
  /** Their own weapon wheel, in their view's HUD (Y held, the right stick points, letting go picks). */
  private readonly wheel: CategoryWheel;
  /**
   * Their own ping, quick-chat and order wheels, in their view's HUD: d-pad up held opens the ping wheel (a tap still
   * marks), or the order wheel while they lead a fireteam; the ping wheel's last slice opens the quick messages.
   */
  private readonly orderWheel: WeaponWheel;
  private readonly chatWheel: WeaponWheel;
  private readonly pingWheel: WeaponWheel;
  /** The fireteam they were told they lead (told once), or null. */
  private squadLed: number | null = null;
  /** Seated in a mount: [its index, the seat, the seat gun's heat, its rounds aboard] (their snapshot's `mo`), or null. */
  private ride: readonly number[] | null = null;
  /**
   * Their camera in a seat (vehicleCamera.ts: the cockpit or the chase view at the wheel, the seat's own view
   * otherwise; R3 switches the driver's, for them alone), and the view it gave this frame (null: on foot).
   */
  private readonly vehicleCam = new VehicleCamera({ remember: false });
  private rideView: RideView = null;
  /**
   * Third person on foot (R3, theirs alone; kept while they sit in this seat), its camera squeezed in against a wall
   * (their own body would fill their view: not drawn there), and their gun's last turn onto the crosshair point.
   */
  private thirdPerson = false;
  /** Its shoulder, theirs alone (shoulder.ts). */
  readonly shoulder: Shoulder;
  private tpClose = false;
  private tpAim: { yaw: number; pitch: number } | null = null;
  /** Their scope: its sway, their breath and its shadow. */
  readonly scopeHold = new ScopeHold();
  /** What a toggled aim lets go on: the weapon held and whether they sit (as the first player's: session.ts aimState). */
  private aimState = '';
  /** A hold to use in progress (sim/holdUse.ts): its ring runs on between snapshots by the clock. */
  private holdUse: { kind: HoldKind; done: number; total: number; at: number } | null = null;
  /** Spectating by choice (the roster's word; the pause menu's Spectate / Join game for whoever paused), and whom they watch. */
  spectator = false;
  private readonly specCam = new SpectatorCam();
  /** Out of play last frame (dead while the match runs, or spectating), and the latest shot that hit them (the kill cam looks there when the killer is out of view). */
  private outOfPlay = false;
  private lastHitBy: { slot: number; from: Vec3; at: number } | null = null;
  /** The team their switch waits for (-1: none), for the pause menu's button. */
  teamPending = -1;
  /** Their team's pings (markers in their view, dots on their minimap) and, Fireteams, their own squad's panel. */
  private readonly pings = new PingBoard();
  /** Their own chat log, in their view (text chat they may hear and quick messages; a controller has no way to type). */
  readonly chatBox: ChatBox;
  /** Their own whole map (a tap of View), in their view. */
  readonly bigMap: HTMLCanvasElement | null;
  private readonly squadHud: SquadHud;
  /** Their own sounds (their gun, steps, reloads and hits, centred as the first player's are), and their ears. */
  private readonly sounds: SeatSounds;
  private heard: Ear | null = null;
  /** Quick melee held last tick (a melee weapon in hand swings with its own sound at the press, as the first player's). */
  private meleeHeld = false;
  /** Their rounds as drawn, settled by the match's word on where they went (ownRounds.ts: one shot, one hole; the session's shot and impact events ask it). */
  readonly ownRounds: OwnRounds;
  /** Their own Sound captions (Options → Accessibility), in their view: what they would hear, from where they face. */
  readonly captions: SoundCaptions;
  /** Their controller vibrates (a couch guest may turn it off on their card). */
  private rumbleOn = true;
  /** The class their couch card picked (a CLASS_IDS index; -1: none), and whether it was taken yet. */
  private cardClass = -1;
  private cardClassTaken = false;

  constructor(
    readonly index: number,
    private readonly host: SeatHost,
    hudBox: HTMLElement,
    pad: PadChoice,
  ) {
    this.seat = new Seat(index, hudBox);
    const input = new InputState(host.canvas, { padOnly: true, index });
    input.padChoice = pad;
    // Their own stick settings (look speeds, dead zone, invert: docs/SPLIT_SCREEN.md, section 9), not the first player's.
    input.mouse = { ...input.mouse, ...loadSeatStickPrefs(index, input.mouse) };
    // Their own aim assist (one may play with the keyboard, the other with a controller: owner, 2026-12-13).
    input.mouse = { ...input.mouse, aimAssist: loadSeatAimAssist(index) };
    // A couch guest's own (the couch screen's card, kept on their record: couchGuests.ts), over the seat's.
    const card = couchLineup()?.[index];
    // The third-person camera's shoulder: a couch guest's from their record, else this seat's.
    this.shoulder = new Shoulder(shoulderPrefs(card?.controls?.shoulder, loadShoulderPrefs(index)), (p) => {
      saveShoulderPrefs(p, index);
      rememberSeatControls(index, { shoulder: p });
    });
    if (card?.controls) {
      const c = card.controls;
      input.mouse = { ...input.mouse, padLook: c.look, padZoom: c.aim, padDeadzone: c.deadzone, invertY: c.invert, aimAssist: aimAssistChoice(c.assist) };
      this.rumbleOn = c.rumble;
    }
    this.cardClass = card?.cls ? CLASS_IDS.indexOf(card.cls as (typeof CLASS_IDS)[number]) : -1;
    this.seat.input = input;
    this.damageNumbers = new DamageNumbers(this.seat.hud.part('damage-numbers'));
    this.sounds = host.sounds(() => this.seat.slot, () => this.seat.local?.eye);
    this.ownRounds = new OwnRounds({ removeHole: (r) => host.view.impacts.removeHole(r), moveHole: (r, by) => host.view.impacts.moveHole(r, by) });
    this.captions = host.captions(this.seat.hud.box, { self: () => this.slot, ear: () => this.ear() });
    // (Their Use prompt names their controller's button, whatever the first player plays with.)
    this.seat.hud.useKey = () => this.padKey('use');
    this.seat.hud.keyOf = this.padKey;
    this.wheel = new CategoryWheel(this.seat.hud.box);
    this.orderWheel = new WeaponWheel(this.seat.hud.box, 'order-wheel');
    this.chatWheel = new WeaponWheel(this.seat.hud.box, 'chat-wheel');
    this.pingWheel = new WeaponWheel(this.seat.hud.box, 'ping-wheel');
    this.squadHud = new SquadHud(this.seat.hud.box, (look) => host.portraitOf(look));
    this.chatBox = new ChatBox(this.seat.hud.box, index);
    this.bigMap = this.seat.hud.part('bigmap') as HTMLCanvasElement | null;
    if (this.bigMap) this.bigMap.hidden = true;
    // Their maps: in a quarter view the corner minimap starts hidden and the button (a tap of View) steps through
    // minimap, big map, nothing (mapToggle.ts).
    this.seat.hud.minimap.show(mapsAtStart(host.quarter()).mini);
    // Two players: their map's ring in their colour, as their frame and badge.
    if (this.seat.hud.box.classList.contains('hud-two')) this.seat.hud.minimap.ring = SEAT_COLORS[index] ?? SEAT_COLORS[0];
    input.onAction.set('bigMap', () => {
      if (!this.bigMap) return;
      const next = nextMaps({ mini: this.seat.hud.minimap.shown, big: !this.bigMap.hidden }, true);
      this.seat.hud.minimap.show(next.mini);
      this.bigMap.hidden = !next.big;
      const hint = mapsHint(next, true, 'tap View');
      if (hint) this.seat.hud.pickup(hint);
    });
    // R3 in a vehicle: the driver's cockpit or chase camera (as the first player's H: session.ts), theirs alone.
    input.onAction.set('vehicleCamera', () => {
      const r = this.seat.local?.alive ? this.rideMount() : undefined;
      if (!r || r.def.kind !== 'vehicle' || r.def.airplane) return;
      const k = this.padKey('vehicleCamera');
      if (VehicleCamera.drives(r.def, this.ride![1]!)) {
        const view = this.vehicleCam.toggle(r.def);
        this.seat.hud.pickup(view === 'chase' ? `Chase camera (${k} for the cockpit)` : `Cockpit view (${k} for the chase camera)`);
      } else this.seat.hud.pickup('Riders look out from their seat (the driver can use the chase camera)');
    });
    // R3 on foot (and on a turret or in a plane, for when they are back on foot): first and third person, theirs
    // alone (as the first player's H: session.ts).
    input.onAction.set('thirdPerson', () => {
      const r = this.seat.local?.alive ? this.rideMount() : undefined;
      if (r && r.def.kind === 'vehicle' && !r.def.airplane) return;
      this.thirdPerson = !this.thirdPerson;
      this.seat.hud.pickup(this.thirdPerson ? `Third-person view (${this.padKey('thirdPerson')} to go back)` : 'First-person view');
    });
    // LT + L3: its shoulder.
    input.onAction.set('shoulder', () => {
      const r = this.seat.local?.alive ? this.rideMount() : undefined;
      if (r && r.def.kind === 'vehicle' && !r.def.airplane) return;
      this.seat.hud.pickup(this.shoulder.press(this.thirdPerson, this.host.knowsShoulder(), { swap: this.padKey('shoulder'), view: this.padKey('thirdPerson') }));
    });
  }

  /** The turret or vehicle they sit in, as this browser has it; undefined on foot. */
  private rideMount(): ClientMount | undefined {
    return this.ride ? this.host.mounts()?.get(this.ride[0]!) : undefined;
  }

  /** This seat's own mode HUD (its flags, its side). */
  get mode(): ModeHud | null {
    return this.modeHud;
  }

  /** The mode's HUD for this seat (the session makes it when the mode has one and the seat is in the match). */
  setModeHud(m: ModeHud | null): void {
    this.modeHud?.dispose();
    this.modeHud = m;
  }

  get slot(): number {
    return this.seat.slot;
  }

  /** The character the portrait in their HUD shows (a late portrait for an earlier body doesn't replace a newer one). */
  private portraitLook: string | null = null;

  /** Their HUD's portrait and their own arms are the character they play now: the couch screen's pick, Random characters' next body, or a zombie's once they turned. */
  showLook(look: string): void {
    this.wearArms(look);
    if (look === this.portraitLook) return;
    this.portraitLook = look;
    void this.host.portraitOf(look).then((src) => this.portraitLook === look && this.seat.hud.setPortrait(src), () => undefined);
  }

  /** The host gave this seat its place in the match (or took it back: -1). */
  seated(slot: number, teams: Parameters<Hud['setTeams']>[0], mode: string, map: string): void {
    this.seat.slot = slot;
    const hud = this.seat.hud;
    hud.self = slot;
    this.host.nameNpcs(hud);
    hud.setTeams(teams);
    hud.setModeLabel(mode);
    hud.setMapName(map);
    hud.show();
    this.seat.local?.vehicle?.dispose();
    this.seat.local?.leave();
    this.seat.local = slot < 0 ? null : this.host.makeLocal(() => this.seat.slot, hud);
    this.look = undefined;
    this.states.clear();
    this.bodies.clear();
    this.paired = -1;
    this.toReconcile = null;
    // (An EMP's too: a place given back hears nothing more of it.)
    hud.emp.told(undefined, 0, 0);
    this.livedBefore = false;
    this.weaponAsk.clear();
    this.damageNumbers.reset();
    this.pings.clear();
    this.squadLed = null;
    this.ride = null;
    this.holdUse = null;
    this.vehicleCam.reset();
    this.rideView = null;
    this.tpClose = false;
    this.tpAim = null;
    // (A wheel left open by the player who sat here goes with them.)
    this.seat.input?.closeWheel(false);
    for (const w of [this.wheel, this.orderWheel, this.chatWheel, this.pingWheel]) w.hide();
    // Classes: the class screen comes up as they sit down, and each time they die.
    const input = this.seat.input;
    this.myClass = null;
    this.myDisc = null;
    if (input) {
      input.classCount = slot >= 0 && this.host.classesOn() ? CLASS_IDS.length : 0;
      input.classMenu = input.classCount > 0;
      // The class their card picked: taken as they first sit down (the class screen comes again when they die, on it).
      if (input.classMenu && this.cardClass >= 0) {
        input.classCursor = this.cardClass;
        if (!this.cardClassTaken) {
          this.cardClassTaken = true;
          input.chooseClass(this.cardClass);
        }
      }
    }
  }

  roster(players: RosterEntry[]): void {
    this.seat.hud.setRoster(players);
    const mine = players.find((p) => p.slot === this.slot);
    this.seat.hud.setAwayLine(mine?.bot ? awayLine('pad') : null);
    if (mine?.look) this.showLook(mine.look);
    const watching = mine?.sp === 1;
    if (watching !== this.spectator) {
      this.spectator = watching;
      this.specCam.reset();
      const hud = this.seat.hud;
      hud.setSpectating(null);
      hud.setWatching(watching);
      hud.showMessage(watching ? 'Spectating · Menu, then Join game, to play again' : 'You joined the game', 3);
      if (watching && this.seat.local) this.seat.local.alive = false;
    }
  }

  /** This seat's own arms in its view are its character's. */
  private wearArms(look: string): void {
    if (look === this.look) return;
    this.look = look;
    const { view } = this.host;
    view.useSeat(this.index);
    view.setLocalLook(look);
    view.setFirstPersonMode(loadFirstPersonMode());
    view.useSeat(0);
  }
  private look: string | undefined;

  /** The host's `seats` message: this seat's part of the snapshot with that tick (either can come first). */
  state(tick: number, s: SeatState): void {
    this.states.set(tick, s);
    this.pair(tick);
  }

  /** A snapshot the session has read: this seat's own player in it. */
  snapshot(msg: Snapshot): void {
    const hud = this.seat.hud;
    hud.setLife(msg.players);
    hud.updateRanks(msg.score, this.slot);
    hud.setTeamLedger(msg.tw?.ts ?? null);
    this.modeHud?.snapshot(msg.md);
    // Fireteams: their own squad (its order line, their squadmates' cards), and the board's squads.
    if (msg.fs || this.squadHud.current) {
      this.squadHud.read(this.slot < 0 ? undefined : msg.fs, this.slot);
      this.squadHud.update(this.slot, (slot) => this.host.squadMate(slot, hud));
    }
    hud.setSquads(msg.fs ?? null);
    const me = msg.players.find((p) => p.s === this.slot);
    if (!me) return;
    this.bodies.set(msg.tick, me);
    this.pair(msg.tick);
  }

  /** Both halves of a tick are here: the seat's player lives, dies and is reconciled by them. */
  private pair(tick: number): void {
    const local = this.seat.local;
    const s = this.states.get(tick);
    const me = this.bodies.get(tick);
    for (const m of [this.states, this.bodies]) for (const k of m.keys()) if (k < tick - KEPT * 4 || (s && me && k <= tick)) m.delete(k);
    if (!local || !s || !me || s.slot !== this.slot || tick <= this.paired) return;
    this.paired = tick;
    this.teamPending = s.me?.tm ?? -1;
    this.seat.hud.emp.told(s.me?.eu, tick, performance.now());
    this.ride = s.me?.mo ?? null;
    this.trackVehicle(local, s.me?.vp);
    this.holdUse = s.me?.hu ? { kind: HOLD_KINDS[s.me.hu[0]] ?? 'resupply', done: s.me.hu[1], total: s.me.hu[2], at: performance.now() } : null;
    // Spectating: a bot plays in their place, and its body is not theirs to follow.
    if (this.spectator || !s.me) return;
    const input = this.seat.input;
    // A new life by its ID, as the first player's (lifeFacing.ts): one whose death a merged burst hid counts too.
    const fresh = takeLifeFacing(input, me, s.me?.lf, local.lifeSeen, local.alive, this.livedBefore);
    if (fresh) {
      this.livedBefore = true;
      this.weaponAsk.clear();
    }
    this.shieldLeft = me.sw;
    this.myClass = s.me?.cl ?? null;
    this.myDisc = s.me?.dp ?? null;
    this.uav = s.me?.uv ?? 0;
    this.jam = s.me?.jm ?? 0;
    this.streak = s.me?.ks ?? 0;
    this.respawnIn = s.me?.rw ?? 0;
    this.damageNumbers.take(s.me?.dd, performance.now());
    if (!me.alive && local.alive && this.host.classesOn()) input.classMenu = true;
    this.toReconcile = [me, s.ack, s.me, tick];
    // (At once while they drive a predicted vehicle: uncorrected, its prediction drifts. As the first player's.)
    if (fresh || (me.alive === 1) !== local.alive || local.vehicle) this.reconcile();
    this.weaponAsk.snapshot(me.w, s.ack);
  }

  private reconcile(): void {
    const r = this.toReconcile;
    if (!r) return;
    this.toReconcile = null;
    this.seat.local?.reconcile(...r);
  }

  /**
   * Driving a rigid vehicle (their private state's `vp`): it is predicted for them as the first player's is
   * (session.ts trackVehicle), from the snapshot that first carries it until one doesn't.
   */
  private trackVehicle(local: LocalPlayer, vp: readonly number[] | undefined): void {
    const have = local.vehicle;
    if (have && (!vp || vp[0] !== have.mount)) {
      have.dispose();
      local.vehicle = null;
    }
    if (!vp || local.vehicle || !predictVehicles()) return;
    const m = this.host.mounts()?.get(vp[0]!);
    const setup = m ? rigidOf(m.def) : null;
    if (!m || !setup) return;
    local.vehicle = new VehiclePrediction(m.index, m.def, setup, local.physics, m.body, vp);
  }

  /**
   * Their predicted vehicle drawn where their prediction has it, not where the snapshots do (as the first player's:
   * session.ts drawPredictedVehicle). The session calls it before the vehicles are posed, which is before this seat's
   * part of the frame: the pose is the one their last frame's inputs ended on.
   */
  drawVehicle(dt: number): void {
    const v = this.seat.local?.vehicle;
    const m = v && this.host.mounts()?.get(v.mount);
    if (!v || !m || !m.alive) return;
    v.fade(dt);
    const pose = v.pose(this.acc / TICK_DT);
    m.shown.pos = pose.pos;
    m.rideY = m.ridden = pose.pos.y;
    m.shown.yaw = pose.yaw;
    m.susp = { h: 0, p: pose.pitch, r: pose.roll, steer: pose.steer, wheel: pose.comp };
  }

  /**
   * Their own character is drawn as everyone sees it, in their own view too (ownBody.ts): on foot in third person,
   * and in a seat with the chase camera.
   */
  get bodyDrawn(): boolean {
    return ownBodyDrawn({ alive: !!this.seat.local?.alive, seated: !!this.ride, rideView: this.rideView, thirdPerson: this.thirdPerson, tpClose: this.tpClose });
  }

  /**
   * Their own character as their view draws it, laid over their entry in the frame's poses (the session calls it
   * before the characters are posed; as the first player's: session.ts). On foot in third person: where their
   * prediction has them, not the snapshots' delayed copy (their camera follows the prediction), the gun turned onto
   * what their crosshair is on. In a seat's chase view: turned where they look now. In first person their entry stays
   * the match's delayed copy: the screen's other players see them where their rounds are judged.
   */
  poseBody(poses: readonly RemotePose[]): void {
    const local = this.seat.local;
    const body = local && this.bodyDrawn ? poses.find((p) => p.slot === this.slot && p.alive) : undefined;
    this.tpAim = null;
    const { view } = this.host;
    view.setBodyBack(this.slot, this.index, null);
    if (!local || !body) return;
    const input = this.seat.input;
    if (this.ride) return void Object.assign(body, { yaw: input.yaw, pitch: input.pitch });
    // The match's delayed copy of them, where the other views draw them (their rounds are judged there: SP01).
    const judged = { x: body.x, y: body.y, z: body.z };
    const aim = ownAim(local, input.yaw, input.pitch, this.shoulderAt(local), this.host.knowsShoulder(), local.reachAt(this.acc / TICK_DT));
    Object.assign(body, ownPose(local, this.drawnPos, input.yaw, aim.pitch), { aimYaw: aim.aimYaw });
    view.setBodyBack(this.slot, this.index, judged, body);
    this.tpAim = { yaw: aim.aimYaw, pitch: aim.pitch };
  }

  /** The side their third-person camera is on as drawn now. */
  private shoulderAt(local: LocalPlayer): number {
    return local.shoulderAt(this.acc / TICK_DT, this.shoulder.left && this.host.knowsShoulder());
  }

  /** For checks: their view on foot (third person, its camera squeezed in, their body drawn, their gun's turn onto the crosshair point). */
  viewState(): { thirdPerson: boolean; close: boolean; body: boolean; aim: { yaw: number; pitch: number } | null } {
    return { thirdPerson: this.thirdPerson, close: this.tpClose, body: this.bodyDrawn, aim: this.tpAim };
  }

  /** The vehicle they ride (its engine is round them, as the first player's: loopAudio.ts), or -1. */
  riding(): number {
    const m = this.seat.local?.alive ? this.rideMount() : undefined;
    return m?.alive && m.def.kind === 'vehicle' ? m.index : -1;
  }

  /** The turret they gun (its gun turns with their own view), or null. */
  mannedTurret(): number | null {
    const m = this.seat.local?.alive ? this.rideMount() : undefined;
    return m?.def.kind === 'turret' ? m.index : null;
  }

  /** For checks: where they sit ([mount, seat] or null), the view their camera has there, and the gun in their hands. */
  rideState(): { seat: readonly number[] | null; view: RideView; seatGun: string | null; unarmed: boolean; predicted: boolean } {
    const local = this.seat.local;
    return { seat: this.ride, view: this.rideView, seatGun: local?.seatGun?.id ?? null, unarmed: !!local?.unarmed, predicted: !!local?.vehicle };
  }

  /** Something happened in the match: what of it is this seat's (its hits, where it was hurt from, the feed). */
  event(ev: GameEvent): void {
    const hud = this.seat.hud;
    const me = this.slot;
    this.modeHud?.event(ev);
    if (ev.e === 'ping') this.pings.event(ev, me, hud);
    else if (ev.e === 'squad') this.squadEvent(ev);
    else if (ev.e === 'streak' || ev.e === 'heal' || ev.e === 'rewind') ownLine(ev, me, hud);
    // (The match's own line, or one for this player alone: the first player's rule, session.ts.)
    else if (ev.e === 'msg') {
      // (Two or four on this screen: the match's own line stands once at the seam, from the first.)
      if (ev.s === me || (ev.s === undefined && !hud.compact)) hud.showMessage(ev.text, ev.secs);
    }
    else if (ev.e === 'pickup') {
      if (ev.s === me) hud.pickup(getItem(ev.item)?.displayName ?? 'Item');
    } else if (ev.e === 'hold') {
      // A hold to use stopped short (sim/holdUse.ts): say why.
      if (ev.s === me) {
        hud.pickup(`${HOLD_KINDS[ev.k] === 'heal' ? 'Healing' : 'Resupply'} stopped: ${HOLD_CANCEL_TEXT[ev.x]}`);
        this.holdUse = null;
      }
    } else if (ev.e === 'resupply') {
      // An ammo box or the Supply Buggy's back (sim/resupply.ts): what they got, or why nothing.
      if (ev.s === me) hud.pickup(ev.ok ? `Resupplied (${ev.left} left)` : ev.left > 0 ? 'Nothing to resupply yet' : 'Out of supplies');
    } else if (ev.e === 'say') {
      // A quick message: team modes, only their own team hears it.
      const mine = hud.team(me)?.id;
      const text = QUICK_MESSAGES[ev.m - 1];
      if (text && (!ev.team || !mine || ev.team === mine) && (ev.s === me || !this.host.muted(ev.s))) this.chatBox.add({ from: ev.s, name: hud.name(ev.s), color: hud.nameColor(ev.s), text, team: !!ev.team && !!mine, quick: true });
    }
    else if (ev.e === 'kill') {
      hud.kill(ev.killer, ev.victim, ev.weapon, me, !!ev.hs, !!ev.tk, ev.as);
      if (ev.victim === me && ev.killer !== null && ev.killer !== me && this.seat.local && !this.spectator && this.host.phase() === 'playing') this.startKillCam(ev.killer, ev.weapon);
    }
    else if (ev.e === 'shot') {
      const hits = ev.hit;
      const def = CORE_WEAPONS[ev.w];
      if (ev.s === me) {
        // Whom they hit (the marker on their crosshair: hud.hitEvent, told by the session).
        this.host.hitFeedback(hud, hits);
        // Their grapple launcher shows its claw gone until it can fire again (view.spent), as the first player's.
        if (def?.grapple && def.view.spent) this.onView((view) => view.spendViewmodel(def, (def.fireIntervalTicks / TICK_RATE) * 1000));
      } else if (hits.includes(me)) {
        this.hurtFrom = { x: ev.from[0], z: ev.from[2], at: performance.now() };
        this.lastHitBy = { slot: ev.s, from: { x: ev.from[0], y: ev.from[1], z: ev.from[2] }, at: performance.now() };
        // (A pellet its share: once for each that hit, as the first player's.)
        for (const h of hits) if (h === me) this.kickMe(def, this.hurtFrom);
      }
    } else if (ev.e === 'impact') {
      // A round that was still flying landed: their hit (before, only a hit within the round's first moment showed
      // on their crosshair: past about 15 m there was no marker), or the round that hit them.
      if (ev.s === me) this.host.hitFeedback(hud, [ev.hit]);
      else if (ev.hit === me) {
        this.hurtFrom = { x: ev.from[0], z: ev.from[2], at: performance.now() };
        if (ev.s >= 0) this.lastHitBy = { slot: ev.s, from: { x: ev.from[0], y: ev.from[1], z: ev.from[2] }, at: performance.now() };
        this.kickMe(CORE_WEAPONS[ev.w], this.hurtFrom);
      }
    } else if (ev.e === 'land') {
      // A bolt, an arrow or a nail that hit them: from where, as the first player's.
      if (ev.hit === me) this.hurtFrom = { x: ev.from[0], z: ev.from[2], at: performance.now() };
      // Their bolt, arrow or nail hurt somebody: whom (its marker: hud.hitEvent).
      if (ev.s === me && ev.z !== undefined) this.host.hitFeedback(hud, [ev.hit]);
    } else if (ev.e === 'explode') {
      // A blast that can have hurt them gives the direction (blastCue.ts). It shakes the camera of anyone near, and their
      // controller (a vehicle going up is felt from further).
      const feet = this.seat.local?.state.pos;
      if (feet && blastReached({ x: ev.p[0], y: ev.p[1], z: ev.p[2] }, ev.r, feet)) this.hurtFrom = { x: ev.p[0], z: ev.p[2], at: performance.now() };
      const vehicle = ev.m !== undefined;
      this.jolt({ x: ev.p[0], y: ev.p[1], z: ev.p[2] }, blastReach(ev.r, vehicle), (near) => blastShake(near, vehicle), (near) => near);
    } else if (ev.e === 'crash') {
      const n = ev.n;
      this.jolt({ x: ev.p[0], y: ev.p[1], z: ev.p[2] }, CRASH_REACH, (near) => crashShake(near, n), (near) => near * n * 0.6);
    }
  }

  /** `fn` with this seat as the view's current one (outside its own part of the frame), then the first again. */
  private onView<T>(fn: (view: GameView) => T): T {
    const { view } = this.host;
    view.useSeat(this.index);
    try {
      return fn(view);
    } finally {
      view.useSeat(0);
    }
  }

  /** A round of `def` fired from `from` hit them: their own view's hit kick and their own controller's thump (ownShot.ts hitKickOf). */
  private kickMe(def: WeaponDefinition | undefined, from: { x: number; z: number }): void {
    const input = this.seat.input;
    if (!def || !input) return;
    const k = this.onView((view) => {
      const kick = hitKickOf(def, from, view.cameraPosition(), input.yaw);
      view.hitKick(kick.power, kick.side);
      return kick;
    });
    if (this.rumbleOn) rumble(hitRumble(k.rumble), input.padActive, input.padChoice);
  }

  /** A blast or crash at `at`, felt out to `reach`: their own camera shakes and their own controller rumbles, by how near they are. */
  private jolt(at: Vec3, reach: number, shake: (near: number) => number, strength: (near: number) => number): void {
    const input = this.seat.input;
    if (!input || this.slot < 0 || !this.seat.local) return;
    const near = this.onView((view) => {
      const n = nearness(view.cameraPosition(), at, reach);
      if (n > 0) view.shake(shake(n));
      return n;
    });
    if (near > 0 && this.rumbleOn) rumble(blastRumble(strength(near)), input.padActive, input.padChoice);
  }

  /**
   * Fireteams' news for this player (as the first player's: session.ts squadEvent): leading a squad (told once, with
   * their controller's way to the orders), their team's orders and the squad's answers in their feed, a refusal.
   */
  private squadEvent(ev: Extract<GameEvent, { e: 'squad' }>): void {
    const hud = this.seat.hud;
    const me = this.slot;
    const mine = hud.team(me)?.id;
    if (ev.team && mine && ev.team !== mine) return;
    if (ev.a === 'lead') {
      if (ev.s === me) {
        const first = this.squadLed === null;
        this.squadLed = ev.sq ?? null;
        if (first) hud.showMessage(`You lead a fireteam of ${ev.n ?? 0} · hold D-pad up for orders`, 4);
      } else if (ev.from === me) this.squadLed = null;
    } else if (ev.a === 'deny') {
      if (ev.s === me) hud.showMessage(REFUSAL_TEXT[REFUSALS[ev.n ?? 0] ?? 'notLeader'], 2.5);
    } else {
      // (Their own order isn't called out to them: the squad's answer is.)
      const said = ev.a === 'order' && ev.s === me ? null : squadCallout(ev);
      if (said) hud.say(said.slot, said.text);
    }
  }

  /** A line of text chat this browser got (not from someone muted): in their log when they may hear it. */
  chat(from: number, text: string, team: boolean): void {
    const hud = this.seat.hud;
    if (this.slot < 0 || !chatHears(team, hud.team(from)?.id, hud.team(this.slot)?.id)) return;
    this.chatBox.add({ from, name: hud.name(from), color: hud.nameColor(from), text, team });
  }

  /** For checks: what this seat watches while out of play. */
  spec(): { spectator: boolean; out: boolean; killCam: number | null; killCamEnd: 'skipped' | 'over' | null; following: number; free: boolean; camera: Vec3 | null } {
    return { spectator: this.spectator, out: this.outOfPlay, killCam: this.specCam.killCam()?.killer ?? null, killCamEnd: this.specCam.killCamEnd, following: this.specCam.following, free: this.specCam.free, camera: this.specCam.freeAt };
  }

  /** They died to `killer`: the kill cam turns to them from by the body (as the first player's: session.ts startKillCam). */
  private startKillCam(killer: number, weapon: string): void {
    const input = this.seat.input;
    const now = performance.now();
    const hit = this.lastHitBy && this.lastHitBy.slot === killer && now - this.lastHitBy.at < 3000 ? this.lastHitBy.from : null;
    const delay = (this.host.rules()?.respawnDelayTicks ?? 0) / TICK_RATE;
    const seconds = Math.max(KILL_CAM_SECONDS, delay > 0 && delay <= KILL_CAM_SECONDS + 1 ? delay + 0.5 : 0);
    this.specCam.startKillCam({ killer, weapon, body: this.drawnPos, from: hit, yaw: input.yaw, pitch: input.pitch, seconds });
  }

  /**
   * The camera while out of play, in this seat's view (as the first player's: session.ts spectatorCamera): the kill cam
   * (any watching button skips it), then following someone they may watch (LB / RB: next player) or the free camera
   * (Y switches; the sticks fly, the triggers climb and sink, the left stick pressed goes faster). Returns the pose
   * set, or null when there is nobody to watch.
   */
  private watchCamera(now: number, local: LocalPlayer, fov: number, picks: { step: number; toggle: boolean }): CameraPose | null {
    const { host } = this;
    const { view } = host;
    const input = this.seat.input;
    const hud = this.seat.hud;
    const cast = (o: Vec3, d: Vec3, len: number) => local.physics.raycastWorld(o, d, len);
    const poses = host.poses();
    const rule = host.spectateRule(this.spectator);
    const kc = this.spectator ? null : this.specCam.killCam();
    if (kc) {
      if (picks.step || picks.toggle) {
        this.specCam.endKillCam();
        picks = { step: 0, toggle: false };
      } else {
        const k = poses.find((p) => p.slot === kc.killer);
        const pose = this.specCam.killCamPose(now, k ? { x: k.x, y: k.y + 1.3, z: k.z } : null, cast)!;
        view.setCamera(pose.pos, pose.yaw, pose.pitch, fov);
        const hp = host.health(kc.killer);
        const npc = kc.killer >= NPC_ID_BASE;
        hud.setKillCam({ name: hud.name(kc.killer), color: npc ? '#e74c3c' : (hud.team(kc.killer)?.color ?? slotColor(kc.killer)), weapon: hud.struckWith(kc.killer, kc.weapon), hp: k?.alive === false ? 0 : hp === undefined ? null : Math.round(hp * PLAYER.maxHealth), team: npc ? -1 : hud.teamIndex(kc.killer), skip: 'LB / RB: skip' });
        hud.setSpectating(null);
        return pose;
      }
    }
    hud.setKillCam(null);
    const list = followable(poses, this.slot, rule, (sl) => hud.team(sl)?.id, NPC_ID_BASE);
    const hint = (free: boolean) => [free ? 'Sticks fly · RT / LT up and down · L3 faster' : list.length > 1 ? 'LB / RB: next player' : '', rule.freeCam ? `Y: ${free ? 'follow players' : 'free camera'}` : '', this.spectator ? 'Menu, then Join game, to play' : ''].filter(Boolean).join(' · ');
    if (picks.toggle && rule.freeCam) {
      const from = view.cameraPosition();
      if (!this.specCam.free) {
        // The free camera starts where the view is, looking the same way.
        input.yaw = view.camera.rotation.y;
        input.pitch = -view.camera.rotation.x;
      }
      this.specCam.setFree(!this.specCam.free, from);
    }
    // Nobody to follow: a spectator flies instead, until there is somebody.
    if (rule.freeCam) this.specCam.freeAlone(list.length > 0, view.cameraPosition());
    if (!rule.freeCam && this.specCam.free) this.specCam.setFree(false, view.cameraPosition());
    const at = this.specCam.freeAt;
    if (this.specCam.free && at) {
      view.setCamera(at, input.yaw, input.pitch, fov);
      hud.setSpectating('Free camera', hint(true));
      return { pos: at, yaw: input.yaw, pitch: input.pitch };
    }
    this.specCam.cycle(picks.step, list);
    const watch = this.specCam.target(list);
    if (!watch) {
      hud.setSpectating(rule.teamOnly ? 'No teammates left to watch' : 'Nobody to watch', this.spectator ? 'Menu, then Join game, to play' : '');
      return null;
    }
    const pose = this.specCam.followPose(watch, cast);
    view.setCamera(pose.pos, pose.yaw, pose.pitch, fov);
    hud.setSpectating(`Watching ${hud.name(watch.slot)}`, hint(false));
    return pose;
  }

  /** Frames this seat has played, and how many reached its HUD (browser tests read them). */
  readonly frames = { all: 0, hud: 0 };

  /** This seat's part of a frame: its controller, its prediction, its camera and gun, its HUD. */
  frame(dt: number, now: number, viewTick: number): void {
    this.frames.all++;
    const { host } = this;
    const { view } = host;
    const input = this.seat.input;
    const hud = this.seat.hud;
    const local = this.seat.local;
    hud.empFrame(now);
    this.sounds.jammed(hud.emp.out, !!local?.alive);
    if (!local || this.slot < 0) return;
    this.reconcile();
    // Their size as the match plays it, as the first player's is kept (session.ts): their character, known only once
    // the roster names it, and Roulette's rolls. It was set once, as they sat down, before their character was known:
    // a bigger or smaller character's eye was off by up to a third of a metre, and with it where their rounds went.
    local.scale = host.sizeOf(this.slot);
    view.useSeat(this.index);
    const phase = host.phase();

    if (local.held && local.held !== this.notedHeld && local.inventory.has(local.held)) this.categoryPicks.note((this.notedHeld = local.held));
    const current = this.weaponAsk.current(local.held, (c) => local.inventory.has(c));
    const key = input.takeSlotRequest();
    if (key) {
      const next = categoryKeyPick(key, local.ownedCodes(), current, this.categoryPicks);
      if (next) this.ask(next);
    }
    // (The selector's click, as the first player's.)
    if (input.takeFireModeSwitch() && local.alive && !this.ride && local.cycleFireMode()) this.sounds.fireModeClick();
    const wheel = input.takeWheel();
    if (wheel) {
      const owned = categoryOrder(local.ownedCodes());
      const i = owned.indexOf(current);
      const next = owned[(((i + wheel) % owned.length) + owned.length) % owned.length];
      if (next) this.ask(next);
    }
    this.updateWheel(local, current);

    if (this.spectator) local.alive = false;
    const out = this.spectator || (!local.alive && phase === 'playing');
    input.padEngaged = host.playing();
    // Out of play: the controls watch instead of play (the kill cam, following someone, the free camera).
    if (!out && this.outOfPlay) {
      this.specCam.reset();
      hud.setKillCam(null);
      hud.setSpectating(null);
    }
    this.outOfPlay = out;
    input.spectating = out;
    input.spectatingFree = out && this.specCam.free;
    hud.setWatching(out);
    this.updateSayWheels(local, out);
    const picks = out ? input.takeSpectate() : null;
    input.frame(dt);
    if (local.alive && !out && !this.ride) host.aimAssist(input, this.slot, local.eye, dt, now);
    else input.padSlow = 1;
    this.acc = Math.min(this.acc + dt, 0.25);
    let moving = false;
    // (Where they sat as these inputs are read: the last snapshot's word.)
    const rode = local.alive ? this.rideMount() : undefined;
    while (this.acc >= TICK_DT) {
      this.acc -= TICK_DT;
      const sample = input.sample();
      // Watching: the sticks fly the free camera (if it's up), and nothing goes to the body they don't have.
      if (out) this.specCam.moveFree(TICK_DT, sample.forward, sample.right, input.spectateVertical(), input.yaw, input.pitch, input.freeFast, host.freeBounds());
      if (phase === 'waiting' || phase === 'countdown' || phase === 'intermission' || out) {
        sample.forward = 0;
        sample.right = 0;
        sample.buttons = 0;
      }
      // Look-to-steer (Options): the driver's vehicle steers toward where they look.
      if (rode && this.vehicleCam.steersByLook(rode.def, this.ride![1]!)) sample.buttons |= BUTTON_STEER_LOOK;
      // Third person on foot: the host sends their rounds from the eye toward what their crosshair is on.
      if (this.thirdPerson && !this.ride && local.alive) sample.buttons |= BUTTON_THIRD_PERSON | this.shoulder.buttons(this.host.knowsShoulder());
      if (local.alive && autoReloadOn()) sample.buttons |= BUTTON_AUTO_RELOAD;
      // (On foot only: a seat's gun fires as its trigger is pulled.)
      if (local.alive && !this.ride) sample.buttons = this.triggerLatch.apply(sample.buttons, local.raiseTicks > 0, !!local.state.sprint, local.weapon?.fireIntervalTicks ?? 0, local.paired);
      else this.triggerLatch.reset();
      moving ||= sample.forward !== 0 || sample.right !== 0;
      const before = { ...local.state.pos };
      // Quick melee with a melee weapon in hand: its swing sounds at the press (a punch or kick's swish comes with
      // the match's word: sessionAudio.ts).
      const meleeNow = (sample.buttons & BUTTON_MELEE) !== 0;
      if (meleeNow && !this.meleeHeld && local.alive && !this.ride && local.weapon?.kind === 'melee') this.sounds.shot(local.weapon);
      this.meleeHeld = meleeNow;
      const { input: cmd, shot: shot1, shot2, absorbed } = local.tick(sample, input.yaw, input.pitch, this.weaponAsk.want, viewTick);
      this.weaponAsk.sent(cmd.seq);
      if (local.portalTurn) {
        input.yaw += local.portalTurn;
        local.portalTurn = 0;
      }
      if (absorbed) {
        input.pitch += absorbed[0];
        input.yaw += absorbed[1];
      }
      const hand = this.handSigns.next(input.takeHandLook());
      if (!out && hand !== undefined) cmd.sp = hand;
      this.outbox.push(cmd);
      // Their own sounds, from their prediction as the first player's are (session.ts): steps and landings, the click
      // of an empty gun, and each shot's report, in the middle (a pair's a little to the hand that fired).
      this.sounds.step(local, before, local.speedTicks > 0 ? SPEED_BOOST : 1, !!this.ride);
      const ammo = local.inventory.get(local.held);
      if (local.alive && sample.buttons & BUTTON_FIRE && ammo && ammo[0] === 0 && ammo[1] === 0 && local.weapon?.magazine) this.sounds.dryFire(now);
      // The gun in this seat's hands kicks, flashes and sounds with its own rounds, and each round is drawn at once
      // from that gun's muzzle and kept for the match's word (ownShot.ts: the first player's rule); a big single kick
      // shakes their own camera, and their own controller rumbles.
      for (const shot of shot2 ? [shot1, shot2] : [shot1]) {
        if (!shot) continue;
        this.sounds.shot(shot.def, shot.alt, shotDelay(this.acc, host.frameTime()), gunPan(local.paired || !!shot.off, shotGun(shot, true)), shot.charge);
        view.kick(shot.def, shot.alt, this.slot, { off: !!shot.off, tick: cmd.seq, paired: local.paired || !!shot.off, together: !!shot1 && !!shot2 });
        const visual = drawOwnShot(view, this.ownRounds, shot, { eye: local.eye, slot: this.slot, now });
        if ((shot.def.kind !== 'melee' || shot.alt) && this.rumbleOn) rumble(fireRumble(visual || 0.4, shot.def.fireIntervalTicks <= 8), input.padActive, input.padChoice);
      }
    }
    host.transport.sendInputs(this.outbox.splice(0), this.index);
    this.sounds.weapon(local);

    // In a seat: the seat's gun takes the place of their own weapon, and at the wheel their hands are on it
    // (rideSeat.ts: the first player's rule).
    const ride = local.alive ? this.rideMount() : undefined;
    const seatIndex = this.ride?.[1] ?? 0;
    const { gunSeat, seatGun, handsBusy, unarmed } = seatHands(ride, seatIndex, this.slot);
    local.seatGun = seatGun ?? null;
    local.unarmed = unarmed;
    const weapon = local.alive && !handsBusy ? local.weapon : undefined;
    const ready = local.raiseTicks === 0 && local.reloadTicks === 0;
    const zoomed = !!weapon?.view.zoomFov && input.zooming && ready;
    const ads = !!weapon && !weapon.view.zoomFov && weapon.kind !== 'melee' && input.zooming && ready;
    const wantFov = zoomed ? weapon!.view.zoomFov! : ads ? DEFAULT_FOV * ADS_FOV : DEFAULT_FOV;
    this.fov = zoomed ? wantFov : this.fov + (wantFov - this.fov) * Math.min(1, dt * 14);
    this.adsAmount += ((ads ? 1 : 0) - this.adsAmount) * Math.min(1, dt * 14);
    const optic = this.opticEye.step(dt, weapon, ads && !this.thirdPerson, this.adsAmount, DEFAULT_FOV, local.rules, this.slot);
    if (optic) this.fov = optic.fov;
    view.setOptic(optic);
    hud.setOptic(optic);
    // An optic sways and steadies like a scope once the eye is on it.
    const scoped = zoomed || this.opticEye.blend > 0.5;
    const fov = this.fov;
    input.sensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, input.mouse.zoomSensitivity);
    input.padSensitivityScale = zoomLookScale(fov, DEFAULT_FOV, DEFAULT_FOV * ADS_FOV, input.mouse.padZoom);

    const eye = local.eye;
    // Their ears (as the first player's: session.ts): at their head while they play, at the camera while they watch.
    this.heard = { pos: eye, yaw: input.yaw, pitch: input.pitch };
    // Full-body first person stands their character under the camera only while the camera is their own eyes.
    view.firstPersonEye = false;
    if (ride && ride.def.seats[seatIndex]) {
      // Their camera rides the vehicle: the cockpit or the chase view at the wheel, the seat's own view otherwise.
      const pose = this.vehicleCam.update(dt, rideFrame(ride, seatIndex, view, input.crouchOn), input, rideCast((o, d, len) => local.physics.raycastHit(o, d, len), ride), fov, view.viewZoom);
      this.rideView = pose.mode;
      view.setCockpit(pose.mode === 'cockpit' ? ride.index : null);
      view.setCamera(pose.pos, pose.yaw, pose.pitch, pose.fov, pose.roll);
    } else {
      this.vehicleCam.reset();
      this.rideView = null;
      view.setCockpit(null);
      const offset = eye.y - local.state.pos.y;
      this.eyeOffset = this.eyeOffset === null || !local.alive ? offset : this.eyeOffset + (offset - this.eyeOffset) * Math.min(1, dt * 12);
      const drawn = local.renderPos(this.acc / TICK_DT);
      const v = dt > 0 ? Math.hypot(drawn.x - this.drawnPos.x, drawn.z - this.drawnPos.z) / dt : 0;
      this.drawnSpeed += ((v > 20 ? 0 : v) - this.drawnSpeed) * Math.min(1, dt * 10);
      this.drawnPos = drawn;
      const head = { x: drawn.x, y: drawn.y + this.eyeOffset, z: drawn.z };
      if (local.alive && this.thirdPerson) {
        // Over their shoulder, pulled in where a wall is in the way (shared/sim/thirdPerson.ts: the host aims
        // their rounds from the same camera).
        const cam = thirdPersonCamera((o, d, max) => local.physics.raycastWorld(o, d, max), head, input.yaw, input.pitch, this.shoulderAt(local), cameraRoom(local, this.host.knowsShoulder()), local.reachAt(this.acc / TICK_DT));
        // Squeezed in against a wall: their own body would fill their view, so it isn't drawn there.
        this.tpClose = cam.dist < TP_CLOSE;
        view.setCamera(cam.pos, input.yaw, input.pitch, fov, 0, cameraSpace(local, cam.pos, input.yaw, input.pitch));
      } else if (local.alive) {
        const aimed = local.aimAngles(input.yaw, input.pitch);
        view.setCamera(head, aimed.yaw, aimed.pitch, fov);
        view.firstPersonEye = true;
      } else {
        // Out of play: the kill cam, then following someone or the free camera; nobody to watch (or the match is not
        // running), the view stays where they fell.
        const watching = out ? this.watchCamera(now, local, fov, picks ?? { step: 0, toggle: false }) : null;
        if (watching) this.heard = { pos: watching.pos, yaw: watching.yaw, pitch: watching.pitch };
        else view.setCamera(head, input.yaw, input.pitch, fov);
      }
    }
    // A toggled aim (Options → Accessibility) lets go on a weapon change, death or getting in a vehicle.
    const aimState = `${local.alive ? local.held : -1}:${this.ride ? 1 : 0}`;
    if (aimState !== this.aimState) {
      this.aimState = aimState;
      input.cancelAim();
    }
    input.overShoulder = this.thirdPerson && local.alive && !this.ride;
    input.pairTrigger = local.alive && !handsBusy && local.paired;
    // What they carry, while the weapon in hand is a shield or goes with one.
    const shieldy = local.alive && !this.ride && (local.weapon?.offhand || local.weapon?.withShield) ? [...local.inventory.keys()].flatMap((c) => weaponByCode(c) ?? []) : null;
    // (The second trigger raises a shield, as the first player's: session.ts.)
    input.altTrigger = input.pairTrigger || (!!local.weapon?.alt && local.weapon.kind === 'melee') || (!!shieldy && !!raisableShield(local.weapon ?? undefined, shieldy));
    input.swapTriggers = !input.pairTrigger && !!local.weapon?.alt?.first && !local.seatGun;
    input.breathScope = !!local.weapon && (!!local.weapon.view.zoomFov || !!eyepieceOf(local.weapon, opticFor(local.weapon, this.slot)));

    const claws = clawed(host.rules(), hud.team(this.slot)?.id, this.look);
    view.setViewmodel(weapon, claws);
    hud.clawed = claws;
    view.refreshOptics();
    const pairSpec = weapon && local.paired ? akimboOf(weapon) : null;
    const [turn1, turn2] = pairSpec ? local.pairReloading() : [true, false];
    const reloadFrac = weapon && local.reloadTicks > 0 && turn1 ? Math.min(1, local.reloadTicks / 10, ((local.reload?.total ?? weapon.reloadTicks) - local.reloadTicks) / 10) : 0;
    const pairView = weapon && pairSpec ? { raise: akimboRaise(weapon, pairSpec) / TICK_RATE, reload: turn2 ? reloadDipAmount(local.reloadTicks2, local.reload2?.total ?? weapon.reloadTicks) : 0 } : null;
    // The shield arm, as the first player's (session.ts): a shield they carry, on the left arm beside the blade in hand.
    const shield = shieldy ? sideShield(weapon, shieldy) : null;
    view.updateViewmodel(dt, {
      moving,
      raise: local.state.roll ? 1 : weapon && weapon.raiseTicks ? Math.min(1, local.raiseTicks / weapon.raiseTicks) : 0,
      reload: reloadFrac, reloadRun: weapon && !pairSpec && local.reloadTicks > 0 && local.reload ? { run: local.reload, def: weapon } : null,
      hidden: zoomed || !local.alive || (this.thirdPerson && !ride) || this.rideView === 'chase',
      ads: this.adsAmount,
      speed: this.drawnSpeed,
      pair: pairView,
      braced: (local.state.stance ?? 0) > 0,
      shield: shield?.id ?? null,
      shieldUp: local.alive && !this.ride && local.shieldUp,
      shieldLeft: this.shieldLeft,
      rounds: local.inventory.get(local.held)?.[0],
      refill: weapon && local.reloadTicks > 0 ? 1 - local.reloadTicks / (local.reload?.total ?? weapon.reloadTicks) : null,
    });

    // The first player's scope (session.ts): its own reticle, and the distance marks for this view's shape.
    hud.setScope(zoomed, zoomed ? holdoverFor(weapon!, local.rules, shorterHalfTan(fov, view.viewAspect)) : [], (zoomed && opticFor(weapon!, this.slot)?.kind.reticle) || 'fine');
    // It sways, steadies and shades as the first player's does, with their own breath.
    this.scopeHold.step(dt, scoped, input, hud);
    this.scopeHold.stepEyeBox(dt, fov, scoped && !this.thirdPerson ? local.aimAngles(input.yaw, input.pitch) : null, reduceFlashing(), input, hud);
    // Their worn shield's health and the key that plants it, as the first player's (session.ts).
    const worn = weapon?.offhand && shieldy ? weapon : shield;
    hud.setShield(worn?.guard?.health ? worn.displayName : null, this.shieldLeft ?? 100);
    hud.setPlantHint(plantHintFor(weapon, { alive: local.alive, seated: !!this.ride, carried: local.inventory.size }));
    hud.setAds(this.thirdPerson ? 0 : this.adsAmount * (1 - this.opticEye.blend), !!weapon && !opticFor(weapon, this.slot));
    hud.setHealth(local.health, local.armor, local.alive);
    const lost = this.lastHealth + this.lastArmor - local.health - local.armor;
    if (local.alive && lost > 0) {
      const from = this.hurtFrom && performance.now() - this.hurtFrom.at < 400 ? this.hurtFrom : null;
      const pos = local.state.pos;
      hud.hurt(from && Math.hypot(from.x - pos.x, from.z - pos.z) > 0.5 ? Math.atan2(from.x - pos.x, from.z - pos.z) - input.yaw : null, lost);
    }
    this.lastHealth = local.health;
    this.lastArmor = local.armor;
    hud.setStamina(local.state.stamina ?? 1, !!local.state.winded, local.alive, this.ride ? 0 : (local.state.stance ?? 0));
    // On a vehicle's or a turret's gun the crosshair becomes a gunner's reticle (its heat round it), and the ammo
    // counter reads the gun's heat or its rounds aboard.
    const onGun = seatGun && this.ride ? this.ride : null;
    hud.setGunnerReticle(onGun ? onGun[2]! : null);
    if (seatGun && onGun) hud.setMountedGun(seatGun.displayName, onGun[2]!, onGun[3], gunSeat === null ? undefined : ride?.def.seats[gunSeat]?.ammo?.max);
    else {
      const second = local.paired ? local.offs.get(local.held) : undefined;
      const load = reloadShown(local);
      hud.setWeapons(local.inventory, local.held, !!load?.main, local.alive, handsBusy, second ? { mag: second.mag, reloading: !!load?.off } : null, load);
      if (local.weapon?.projectile?.emp) view.empCharge(local.windNow ?? 0);
      if (local.weapon?.projectile?.cover) view.foamCharges(hud.emp.out ? null : (local.inventory.get(local.held)?.[0] ?? 0));
    }
    const pairMode = local.pairMode();
    const modeShown = pairMode ? { label: pairMode === 'pair' ? 'Pair' : 'One gun', mode: 'semi', burst: pairMode === 'pair' ? { count: 2 } : null } : local.fireMode();
    hud.setFireMode(local.alive && !handsBusy && !onGun ? modeShown : null, pairMode ? 2 : local.weapon ? fireModeCount(local.weapon) : 1);
    hud.setThrowable(local.throwable, local.alive);
    // Holding the throw: its guide, in this view only (the first player's, session.ts).
    aimThrow(view, input.throwAiming && local.alive && local.throwable && !handsBusy && !endsCloak(this.myClass) ? local.throwable.kind : null, local.state.pos, input.yaw, input.pitch);
    // (The first player's lines, session.ts: what runs out for them, their streak, their power disc and their class.)
    hud.setStatusLines(statusLines({ disc: this.myDisc, cls: this.myClass, airstrike: local.throwable?.kind === 'airstrike', sentryUp: !!host.mounts()?.get(BUILT_MOUNT_BASE + this.slot)?.alive, key: this.padKey }));
    hud.setPowerups(local.speedTicks / TICK_RATE, local.damageTicks / TICK_RATE, local.jetFuel === null ? null : local.jetFuel / JET.max, this.uav, this.jam, streakLabel(this.streak, host.rules()), local.power);
    hud.setCountMessage(this.respawnWait.text(input.respawnAsked, this.respawnIn, local.alive, now));
    input.respawnAsked = false;
    hud.setStatus(phase, host.timeLeft(), local.alive || this.spectator, host.winner(), null, host.winWhy?.() ?? null, local.health > 0);
    // (No scorebar: a further seat's is hidden in every layout, the first view's shows the score for everyone, so its
    // team totals aren't worked out each frame: HU06. style.css `#hud.hud-seat #scorebar`.)
    hud.tickHurt();
    const classes = host.classesOn();
    hud.setClassMenu(classes && input.classMenu, classes ? { current: this.myClass?.[0] ?? null, next: this.myClass?.[1] ?? null, full: host.classesFull(this.slot, this.myClass?.[0] ?? null), cursor: input.classCursor, pick: (i) => input.chooseClass(i) } : null);
    hud.tickHeavy();
    hud.tickRewound();
    // Their own low-health warning (the dark edge, its slow beat and the heartbeat; nobody's greys the picture all seats share: lowHealth.ts).
    const clock = performance.now();
    const w = this.lowHealth.update(clock, local.health / PLAYER.maxHealth, local.alive, reduceFlashing());
    // Their head under water, with their own air and their own ears.
    const breaths = this.dive.step(dt, { alive: local.alive, under: local.under, used: local.breath });
    hud.setAir(this.dive.shown, this.dive.left);
    this.sounds.dive(breaths);
    hud.setLowHealth(Math.max(w.edge, this.dive.edge), w.pulse);
    if (w.beat) this.sounds.heartbeat(w.level);
    // Their own minimap, the mode's objectives and markers, the scenario's marker and their damage numbers, all
    // placed in their own view (GameView.project works in the seat in use).
    const poses = host.poses();
    const blips = this.jam > 0 ? [] : mapBlips(host.minimapBlips(this.slot, hud, poses, this.uav > 0, this.pings, this.squadHud), hud.emp.out);
    hud.minimap.update(eye.x, eye.z, input.yaw, blips);
    if (this.bigMap && !this.bigMap.hidden) hud.minimap.drawWhole(this.bigMap, eye.x, eye.z, input.yaw, blips, !hud.emp.out);
    hud.setPingMarkers(this.pings.markers({ me: this.slot, hud, eye, yaw: input.yaw, poses, project: (p) => view.project(p), now: clock }));
    this.modeHud?.frame(poses as Parameters<ModeHud['frame']>[0], local.alive ? eye : null, input.yaw, now);
    hud.showRole(this.modeHud?.role ?? null);
    const goal = local.alive ? host.objectivePoint() : null;
    const at = goal ? view.project(goal) : null;
    hud.setMarker(goal && at ? { ...at, dist: Math.hypot(goal.x - eye.x, goal.y - eye.y, goal.z - eye.z) } : null);
    this.damageNumbers.update((p) => view.project(p), clock);
    // Their Use prompt (usePrompt.ts: the first player's rule, from their own place, aim, team and seat) and the
    // ring of a hold to use.
    const world = out ? null : host.useWorld();
    const use = world ? usePrompt(world, { local, slot: this.slot, yaw: input.yaw, pitch: input.pitch, team: hud.team(this.slot)?.id ?? (host.rules()?.mode === 'core.coop' ? 'players' : null), seat: this.ride, holding: !!this.holdUse, key: this.padKey, moveKeys: () => 'the left stick', pad: true, vehicleView: (def) => this.vehicleCam.viewFor(def) }) : null;
    hud.setPrompt(use?.text ?? null, use?.denied, use?.hint, use?.plain);
    const h = local.alive && !out ? this.holdUse : null;
    hud.setHold(h ? HOLD_LABEL[h.kind] : null, h ? Math.min(1, (h.done + ((clock - h.at) / 1000) * TICK_RATE) / h.total) : 0);
    hud.setCharge(out ? null : local.chargeNow);
    // The vehicle they are in (its name and health), and health bars over damaged ones in their sight.
    const mounts = host.mounts();
    if (mounts) {
      const manned = this.rideMount();
      hud.setVehicle(manned?.alive ? { name: manned.def.displayName, pct: manned.health, burning: manned.def.kind === 'vehicle' && mountDamageState(manned.health / 100, manned.burning) === 'burning' } : null);
      hud.setVehicleBars(vehicleBars(mounts.values(), manned, view.cameraPosition(), (p) => view.project(p)));
    }
    this.frames.hud++;
    this.captions.update(now);
    view.useSeat(0);
  }

  /**
   * Their weapon wheel, once a frame (as the first seat's, Session.updateWheel): open while their controller holds it
   * (alive, playing), showing what they carry in their own view; closed with a pick, they switch to it.
   */
  private updateWheel(local: LocalPlayer, current: number): void {
    const input = this.seat.input;
    input.canOpenWheel = local.alive && !this.spectator && !this.ride && !this.seat.hud.clawed && local.inventory.size > 0;
    input.inVehicle = local.alive && !!this.ride;
    input.swimming = local.alive && !this.ride && local.swimming;
    if (input.wheelOpen && input.wheelKind === 'weapon' && !input.canOpenWheel) input.closeWheel(false);
    if (input.wheelOpen && input.wheelKind === 'weapon') {
      const owned = local.ownedCodes();
      const groups = byCategory(owned);
      const picks = new Map<WheelCategory, number>();
      for (const cat of WHEEL_CATEGORIES) {
        const p = this.categoryPicks.pick(cat, groups.get(cat)!);
        if (p !== null) picks.set(cat, p);
      }
      // (A controller has no category keys: no key labels on their wheel.)
      this.wheel.keyLabels = WHEEL_CATEGORIES.map(() => '');
      this.wheel.show(wheelEntries(owned, local.inventory, current, this.seat.hud.emp.out), picks);
      this.wheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const closed = input.takeWheelClose();
    if (closed === null && ((input.wheelOpen && input.wheelKind === 'weapon') || !this.wheel.shown)) return;
    const pick = this.wheel.hide();
    if (closed && pick && local.inventory.has(pick) && pick !== current) this.ask(pick);
  }

  /**
   * Their order, quick-chat and ping wheels, once a frame (as the first player's: session.ts updateOrderWheel,
   * updateChatWheel, updatePingWheel), each in their own view. In play, d-pad up held opens the ping wheel, or the
   * order wheel while they lead a fireteam (the right stick points, letting go sends); the ping wheel's last slice
   * opens the quick messages, which stay up until A picks one or d-pad up lets go. What is picked goes with their
   * next input, and the match checks it as it does anyone's.
   */
  private updateSayWheels(local: LocalPlayer, out: boolean): void {
    const input = this.seat.input;
    const rules = this.host.rules();
    const playing = local.alive && !out;
    const squad = this.squadHud.current;
    input.ordersOn = playing && !!squad && squad.leader === this.slot;
    // (Out of play their d-pad isn't read: a wheel left open would have no way shut.)
    input.chatOn = playing && rules?.emotes !== false;
    input.pingOn = playing && rules?.emotes !== false;
    const open = (kind: 'order' | 'chat' | 'ping') => input.wheelOpen && input.wheelKind === kind;

    if (open('order') && !input.ordersOn) input.closeWheel(false);
    if (open('order')) {
      this.orderWheel.show(orderEntries(squad?.spacing ?? 'normal', squad && squad.order !== 'spacing' ? squad.order : null, rules?.mode === 'core.tdm'));
      this.orderWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const ordered = input.takeOrderClose();
    if (ordered !== null || (!open('order') && this.orderWheel.shown)) {
      const kind = orderOfPick(this.orderWheel.hide());
      if (ordered && kind) input.queueSay(orderSay(kind));
    }

    if (open('chat') && !input.chatOn) input.closeWheel(false);
    if (open('chat')) {
      // (A controller can't type a line: no "Type…" slice.)
      this.chatWheel.hint = input.wheelLatched ? LATCHED_HINT : '';
      this.chatWheel.show(chatEntries(false));
      this.chatWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const chatted = input.takeChatClose();
    if (chatted !== null || (!open('chat') && this.chatWheel.shown)) {
      const pick = this.chatWheel.hide();
      if (chatted && pick) input.queueSay(pick);
    }

    if (open('ping') && !input.pingOn) input.closeWheel(false);
    if (open('ping')) {
      this.pingWheel.show(pingEntries(input.chatOn));
      this.pingWheel.aim(input.wheelAim.x, input.wheelAim.y);
    }
    const pinged = input.takePingClose();
    if (pinged !== null || (!open('ping') && this.pingWheel.shown)) {
      const pick = this.pingWheel.hide();
      if (pinged && pick === CHAT_WHEEL_TYPE) input.openWheelFrom('pad', 'chat');
      else if (pinged && pick) input.queueSay(pick);
    }
  }

  /** For checks: their three wheels, and whether each may open now. */
  wheels(): { order: WeaponWheel; chat: WeaponWheel; ping: WeaponWheel; on: { order: boolean; chat: boolean; ping: boolean }; open: string | null } {
    const input = this.seat.input;
    return { order: this.orderWheel, chat: this.chatWheel, ping: this.pingWheel, on: { order: input.ordersOn, chat: input.chatOn, ping: input.pingOn }, open: input.wheelOpen ? input.wheelKind : null };
  }

  private ask(code: number): void {
    this.seat.input.cancelThrow();
    this.weaponAsk.ask(code);
  }

  /**
   * Where they hear from (docs/SPLIT_SCREEN.md, "Sound": the world's sounds are placed from the nearest local
   * player): their head while they play, their camera while they watch; null while they have no place in the match.
   */
  ear(): Ear | null {
    return this.seat.local && this.slot >= 0 && this.heard ? { ...this.heard, under: this.dive.muffled } : null;
  }

  dispose(): void {
    this.sounds.leave();
    // (Its HUD's watch on the page let go with it: M01f.)
    this.seat.hud.leaveMatch();
    this.captions.dispose();
    this.seat.local?.vehicle?.dispose();
    this.seat.local?.leave();
    this.seat.local = null;
    this.seat.input.dispose();
    this.wheel.hide();
    this.wheel.el.remove();
    for (const w of [this.orderWheel, this.chatWheel, this.pingWheel]) w.dispose();
    this.seat.hud.hide();
  }
}
