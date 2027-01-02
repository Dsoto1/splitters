import { seatPad, type PadChoice } from '../seatPad.ts';
import { LookFilter, browserLookScale } from './lookFilter.ts';
import { AimLatch, combatPrefs } from './combatPrefs.ts';
import { CATEGORY_ACTIONS, bindAction, bindings as loadBindings, onBindingsChange, type Bindings } from './keyBindings.ts';
import { CLASS_SAY_BASE, ROULETTE_SAY_PICK, ROULETTE_SAY_REROLL, EMOTE_DANCE, PING, QUICK_MESSAGES, QUICK_MESSAGE_KEYS, BUTTON_ALT, BUTTON_CROUCH, BUTTON_FIRE, BUTTON_JUMP, BUTTON_MELEE, BUTTON_PRONE, BUTTON_RELOAD, BUTTON_RESPAWN, BUTTON_SPRINT, BUTTON_THROW, BUTTON_USE, BUTTON_USE_HOLD, BUTTON_ZOOM, BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT, BUTTON_DODGE } from '@tiletrigger/shared';

const MOUSE_SENSITIVITY = 0.0022;
const HAS_COALESCED = typeof PointerEvent !== 'undefined' && typeof PointerEvent.prototype.getCoalescedEvents === 'function';

// The mouse and stick settings live in mousePrefs.ts, which the menu's Options read without this module (docs/LOADING.md).
export { loadMousePrefs, saveMousePrefs, type MousePrefs } from './mousePrefs.ts';
import { loadMousePrefs, type MousePrefs } from './mousePrefs.ts';
import { StickTurn, axisPast } from './stickFeel.ts';
/**
 * The keys come from the bindings table (keyBindings.ts; Options → Controls rebinds every action). Fire mode's key,
 * for the HUD's hints.
 */
export { keyLabel } from './keyBindings.ts';
/** Held this long, the wheel key (or a controller's Y) opens the wheel; a shorter press is a tap. */
export const WHEEL_HOLD_MS = 180;
/** A controller's View / Back button let go within this is a tap (the whole map); held longer it is the scoreboard. */
export const PAD_TAP_MS = 200;

/**
 * When a key event happened, on performance.now()'s clock: its own timestamp, not when the page got to it. A tap of
 * the wheel's key is judged by how long the key was down; on a slow frame (a hitch, a loaded machine) the key-up is
 * read a frame late, and a quick tap of Tab was taken for a long hold and showed no scoreboard. A timestamp that's
 * missing or ahead of the clock (a synthetic event) is now.
 */
export function eventTime(e: { timeStamp?: number }): number {
  const now = performance.now();
  const t = e.timeStamp;
  return typeof t === 'number' && t > 0 && t <= now ? t : now;
}
/** A press of the wheel's key shorter than this, where the wheel didn't open, is a tap. */
const TAP_MS = 400;
/** Mouse buttons (PointerEvent.buttons bits) as codes. */
const MOUSE_BITS: readonly [string, number][] = [['Mouse0', 1], ['Mouse2', 2], ['Mouse1', 4], ['MouseSide', 24]];
/** Touch look: radians per pixel dragged, at sensitivity 1. */
const TOUCH_LOOK = 0.0055;

const PITCH_LIMIT = 1.5;
/** Arrow-key turning, radians per second at sensitivity 1. */
const KEY_TURN = 2.4;

/** How long B is held for prone (a tap is the crouch), ms. */
const PAD_PRONE_MS = 400;
/** R3 held this long on a controller switches the fire mode (a tap is the camera). */
const PAD_MODE_MS = 400;

/** A on a controller takes none of Roulette's cards until they have been up this long. */
const PAD_CARDS_MS = 500;

/** Standard-mapping gamepad buttons. */
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const;

/** Keyboard + pointer-lock mouse. View angles accumulate here; movement is sampled once per tick. */
export class InputState {
  yaw = 0;
  pitch = 0;
  /** Zoomed aim lowers look speed by this factor (set by the session each frame: zoomLookScale). */
  sensitivityScale = 1;
  /** The same for the right stick (set by the session each frame: zoomLookScale with the stick's own aim sensitivity). */
  padSensitivityScale = 1;
  /** Locked-pointer deltas, cleaned and summed until the next frame (see lookFilter.ts). */
  readonly look = new LookFilter(browserLookScale(navigator.userAgent, HAS_COALESCED));
  /** Which controller this input reads (seatPad.ts): the first one, until seats are bound to their own. */
  padChoice: PadChoice = 'first';
  /** The player's own look settings (Options / pause menu). */
  mouse: MousePrefs = loadMousePrefs();
  /** Keys and mouse buttons down now, by code (keyBindings.ts: `KeyQ`, `Mouse0`…). */
  private keys = new Set<string>();
  /** Actions an on-screen control holds (touchControls.ts: virtualAction). */
  private readonly virt = new Set<string>();
  /** The bindings table, and code → the actions bound to it. */
  private b: Bindings = loadBindings();
  private byCode = new Map<string, string[]>();
  /** Set by the session each frame: seated in a vehicle or turret (its own keys work, the on-foot moves don't). */
  inVehicle = false;
  /** Set by the session each frame: swimming (the swimming trial). Crouch dives while its key is held, and is no toggle there. */
  swimming = false;
  /** The scoreboard pinned open by a tap of its key (shared with the wheel) or touch's Scores button. */
  scoreboardPinned = false;
  /** Aim down the sights: held or toggled (Options → Accessibility, combatPrefs.ts). */
  private readonly aimLatch = new AimLatch();
  private jumpQueued = false;
  /** A jump for the tick after the next one sampled (jumpAfterStanding). */
  private jumpNext = false;
  private reloadQueued = false;
  private useQueued = false;
  /** A press of Dodge (V; the pad's B while aiming; touch's Dodge) waiting for the next input: sent once, like Use. */
  private dodgeQueued = false;
  private throwQueued = false;
  /** G is held: aiming a throw. */
  throwAiming = false;
  /** Crouch / prone toggles (C, Z). */
  crouchOn = false;
  /**
   * Crouch held with Options → Accessibility → Crouch: Hold (keys only): 'down' while its key is held and no tick has
   * read it yet, 'read' once one has, 'tap' if it was let go before any did (the next tick read still crouches, so a
   * quick tap isn't lost); null when crouch is a toggle's.
   */
  private crouchHold: 'down' | 'read' | 'tap' | null = null;
  /** Respawn asked for (K, or the pause menu): sent with the next input. */
  respawnQueued = false;
  /** The key was sent since the HUD last looked (respawnWait.ts). */
  respawnAsked = false;
  /** The quick-message menu is open (B): digits pick a message instead of a weapon. */
  msgMenu = false;
  /**
   * Fireteams: the order wheel may open now (set by the session: you lead a squad, alive, on foot). Then B held opens
   * the order wheel (a tap still opens the quick-message menu), as does a controller's d-pad up held (a tap pings),
   * and the Orders button on a phone.
   */
  ordersOn = false;
  /** When B (orders on) or the d-pad's up went down (0: not held), and whether that press opened the order wheel. */
  private msgKeyAt = 0;
  private msgWheeled = false;
  private padOrderAt = 0;
  /** How the order wheel last closed, until the session reads it (as wheelClosed is for weapons). */
  private orderClosed: boolean | null = null;
  /** How the quick-chat wheel last closed, until the session reads it (as orderClosed). */
  private chatClosed: boolean | null = null;
  /** The ping wheel (its key held, the controller's d-pad up held, touch's Ping button): closed with a pick (true), without (false), or still open / never (null). */
  private pingClosed: boolean | null = null;
  /** The ping key went down at (performance.now(), 0: not held): a tap pings, a hold opens the ping wheel. */
  private pingKeyAt = 0;
  /** The ping wheel may open (alive, on foot: the session sets it each frame). */
  pingOn = false;
  /** A controller wheel opened from another wheel (no button held for it): A picks, d-pad up lets go. */
  private padLatched = false;
  /** A took such a wheel's pick and is still down: no jump comes of it. */
  private padPicked = false;
  /**
   * The clock a controller's taps and holds are told apart by (ms, never 0). For checks: a page whose frames outlast
   * a tap gives the controller a clock of its own, and leaves the page's alone (work spread over frames is paced by it).
   */
  padClock: () => number = () => performance.now();

  /** Open a wheel from another one's slice (the ping wheel's Quick chat…): by the controller, it stays until A or d-pad up. */
  openWheelFrom(by: 'key' | 'pad' | 'touch' | null, kind: 'chat'): boolean {
    const how = by === 'pad' ? 'pad' : by === 'key' ? 'key' : 'touch';
    if (!this.openWheel(how, kind)) return false;
    if (how === 'pad') this.padLatched = true;
    return true;
  }
  /** Who opened the wheel that is open (key, controller, touch), or null. */
  get wheelOpener(): 'key' | 'pad' | 'touch' | null {
    return this.wheelBy;
  }
  /** The open wheel stays up with no controller button held (opened from another wheel): A picks, d-pad up lets go. */
  get wheelLatched(): boolean {
    return this.padLatched && this.wheelOpen && this.wheelBy === 'pad';
  }
  /**
   * Typing in the chat box (chatBox.ts): the keyboard is the box's, not the game's (keys held went up when it
   * opened). The mouse and a controller still play.
   */
  typing = false;
  /** A quick message or emote to send with the next input. */
  private sayQueued = 0;
  /** Classes: how many classes there are (0: the match has none), and whether the class screen is open (L or ,): digits pick a class. */
  classCount = 0;
  classMenu = false;
  /** The class the controller's d-pad is on, on the class screen. */
  classCursor = 0;
  proneOn = false;
  /** Set by the session: on foot in third person, so L3 while aiming swaps the camera's shoulder. */
  overShoulder = false;
  /** Set by the session: right mouse fires the held weapon's second trigger instead of aiming (melee heavy swings). */
  altTrigger = false;
  /**
   * Set by the session while you hold a pair (dual wielding; with `altTrigger`): the aim button is the second gun's
   * trigger, a press and release of it between two ticks still fires, and on touch the Fire button pulls both.
   */
  pairTrigger = false;
  /**
   * Set by the session while the weapon in hand fires its second trigger first (AltFire.first: the Battle Axe's
   * blunderbuss): the fire and second-trigger buttons trade places, so the trigger fires the barrel and right mouse
   * (LT, middle mouse) swings the axe; holding the barrel's trigger stops a sprint as the trigger always does.
   */
  swapTriggers = false;
  /**
   * Set by the session: the weapon in hand has a scope or optic, so Shift (a controller's sprint) holds your breath
   * through it rather than sprinting, and doesn't let a toggled aim go (sprintPressed).
   */
  breathScope = false;
  /** The aim button went down since the last tick sampled (pairTrigger). */
  private altTap = false;
  /** Weapon category requested with its key (1-based, in the wheel's order; 0 = none pending). */
  private slotRequest = 0;
  /** The fire mode key was pressed (sim/fireModes.ts). */
  private fireModeQueued = false;
  /** Mouse wheel steps since last read (+ = next weapon). */
  private wheelSteps = 0;
  /** Fixed keys' jobs by code (F3, F5). */
  readonly onToggle = new Map<string, () => void>();
  /** Press actions' jobs by action id (keyBindings.ts: lastWeapon, bigMap, thirdPerson, vehicleCamera, specCamera, joinGame, switchTeam). */
  readonly onAction = new Map<string, () => void>();
  /**
   * Out of play (dead, or spectating by choice), set by the session: clicks, the arrow keys (following) and
   * a controller's shoulder buttons pick whom to watch instead of playing (takeSpectate). `spectatingFree`:
   * the free camera flies, so the arrow keys turn it as usual.
   */
  spectating = false;
  spectatingFree = false;
  private specStep = 0;
  private specToggle = false;
  /** A spectator control was used (a pick, the camera toggle, Y): the session sends it as activity. */
  private specUsed = false;
  /** Gamepad state from the last frame: sticks, and which buttons were down (for presses). */
  private pad = { move: { x: 0, y: 0 }, fire: false, zoom: false, sprint: false, breath: false, jump: false, use: false, leanL: false, leanR: false, back: false, alt: false, prev: [] as boolean[] };
  /**
   * The d-pad's left and right, each press told apart where it began: pressed while aiming it is a lean (held, until let
   * go or the aim ends; never a weapon switch); pressed otherwise it is a weapon switch, made when let go, unless the
   * aim began meanwhile. `at` is when it went down, 0 for not held.
   */
  private dpad = { l: { at: 0, lean: false, aimed: false }, r: { at: 0, lean: false, aimed: false } };
  /** D-pad down was pressed while aiming: it is the second trigger, never the respawn, until it is let go or the aim ends. */
  private dpadAlt = false;
  /** When R3 went down on foot (0: not held, or its hold is done): a tap is the camera, made when let go; a hold the fire mode. */
  private padR3At = 0;
  /** When B went down (0: not held), and whether the hold already made prone (a tap is the crouch). */
  private padBAt = 0;
  /** When View / Back went down on the controller (0: not down): a tap is the whole map, held it is the scoreboard. */
  private padBackAt = 0;
  /** The controller's next reading starts afresh (rebasePad), and the one read last (its Gamepad.id). */
  private padRebase = false;
  /** The right stick's turning (stickFeel.ts). */
  private readonly stickTurn = new StickTurn();
  private padId: string | null = null;
  private padBProne = false;
  /** A controller has been used since the page loaded (its sticks and triggers count). */
  padActive = false;
  /** What the browser calls the controller read last (its buttons' names: seatPad.ts padWords), or null. */
  get padModel(): string | null {
    return this.padId;
  }
  /** Set by the session each frame: the right stick's turn speed multiplier from aim assist (aimAssist.ts stickSlowdown; 1: none). */
  padSlow = 1;
  /** Weapon wheel: whether it's open, and where it points (x right, y down; length up to 1). */
  wheelOpen = false;
  /** Which wheel is open: the weapon wheel or (Fireteams) the order wheel. Only one at a time. */
  wheelKind: 'weapon' | 'order' | 'chat' | 'ping' = 'weapon';
  readonly wheelAim = { x: 0, y: 0 };
  /** Set by the session each frame: whether the wheel may open now (alive, on foot). */
  canOpenWheel = true;
  /** What opened the wheel (letting go of it picks), and when the wheel key / Y went down (0: not held). */
  private wheelBy: 'key' | 'pad' | 'touch' | null = null;
  private wheelKeyAt = 0;
  /** The key that is holding the wheel open (or about to). */
  private wheelCode = '';
  private padWheelAt = 0;
  /** How the wheel last closed, until the session reads it: true picks the highlighted weapon, false cancels. */
  private wheelClosed: boolean | null = null;
  /** The fire button that picked from the wheel is still down: no shot until it's let go. */
  private fireLatch = false;
  /**
   * Fire pressed in play since the last tick read: a click that goes down and up between two ticks (a quick click at a
   * low frame rate) still pulls the trigger for one tick (core-feel review G1; a press the gun can't fire yet is kept by
   * the shared step, gunplay.ts triggerBuffer). Not the click that takes the mouse, nor one that picks from the wheel.
   * 'touch' for touch's Fire button (with a pair in hand it pulls both triggers, as holding it does).
   */
  private fireTap: 'key' | 'touch' | null = null;
  /** Phones and tablets (touchControls.ts): play is on without pointer lock, and the on-screen controls feed this class. */
  touchEngaged = false;
  /** An overlay that takes the keys and the mouse (the ranges' weapon picker): out of play while it's up. */
  blocked = false;
  /** On a range: the controller's View button opens the weapon picker (onAction 'rangePicker') instead of holding up the scoreboard. */
  rangePicker = false;
  /** Called when touch play starts or stops (the session shows or hides the pause menu). */
  onEngage?: () => void;
  private readonly touchMove = { x: 0, y: 0 };
  private readonly touchLook = { dx: 0, dy: 0 };
  private readonly abort = new AbortController();

  /**
   * A seat that plays with a controller only (split screen: seats after the first). It has no keys, mouse or pointer
   * lock: it is "locked" (in play) while `padEngaged`, which the session sets.
   */
  readonly padOnly: boolean;
  padEngaged = false;
  /** The window property tests drive this input by (`__autoInput`; seat i after the first: `__autoInput<i>`). */
  private readonly autoKey: string;

  constructor(private readonly canvas: HTMLCanvasElement, seat: { padOnly?: boolean; index?: number } = {}) {
    const opts = { signal: this.abort.signal };
    this.padOnly = !!seat.padOnly;
    this.autoKey = seat.index ? `__autoInput${seat.index}` : '__autoInput';
    this.setBindings(this.b);
    const off = onBindingsChange((b) => this.setBindings(b));
    this.abort.signal.addEventListener?.('abort', off);
    // Its controller gone (GPT audit I03): what it held is let go at once, and when a controller reads here again its
    // first reading is only noted, so a button held through a quick unplug (or on a replacement) fires nothing.
    window.addEventListener?.(
      'gamepaddisconnected',
      (e) => {
        const at = (e as GamepadEvent).gamepad?.index;
        if (this.padChoice === 'first' || this.padChoice === at) this.rebasePad();
      },
      opts,
    );
    if (this.padOnly) return;
    window.addEventListener('gamepadconnected', () => this.checkPadMapping(), opts);
    window.addEventListener(
      'keydown',
      (e) => {
        // The chat box has the keyboard: it handles its own keys (Enter, Esc, Tab).
        if (this.typing) return;
        if (this.locked && !e.repeat) this.noteHand();
        if (e.code === 'Tab' || e.code === 'F3' || e.code === 'F5') e.preventDefault();
        // Safari otherwise acts on plain letter keys in play (e.g. the character/emoji picker).
        else if (this.locked && !e.metaKey && !e.ctrlKey && e.code !== 'Escape' && !/^F\d+$/.test(e.code)) e.preventDefault();
        this.keyDown(e);
      },
      opts,
    );
    window.addEventListener(
      'keyup',
      (e) => {
        // Alt let go on its own would bring up some browsers' menu bar (Left Alt fires by default).
        if (this.locked && (e.code === 'AltLeft' || e.code === 'AltRight')) e.preventDefault();
        this.keyUp(e.code, eventTime(e));
      },
      opts,
    );
    // Play left (BR01, docs/audits/gpt/BROWSER-RESUME.md): the window lost focus (a tab switch, a minimized window),
    // the page hid, or this seat's mouse was let go. What is held is let go, and a press no tick has read yet is
    // dropped, so it doesn't act once play comes back. (A controller seat keeps going when the first player's mouse
    // is let go: its pad is its own.)
    window.addEventListener('blur', () => this.leavePlay(), opts);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && this.leavePlay(), opts);
    document.addEventListener('pointerlockchange', () => !this.padOnly && document.pointerLockElement !== this.canvas && this.leavePlay(), opts);
    // Pointer events, not mouse events: Safari drops the compatibility mousedown under
    // pointer lock (the engine cancels pointerdown). `buttons` also covers chorded presses.
    const buttons = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const press = this.locked || e.target === canvas;
      // Watching: a left click is the next player, a right click the previous one.
      if (this.spectating && this.locked && e.type === 'pointerdown') {
        if (e.buttons & 1 && !this.keys.has('Mouse0')) this.specStep++;
        if (e.buttons & 2 && !this.keys.has('Mouse2')) this.specStep--;
        this.specUsed = true;
      }
      // Each button as a code (Mouse0 left, Mouse2 right, Mouse1 middle, MouseSide either side button): its actions.
      for (const [code, bits] of MOUSE_BITS) {
        const was = this.keys.has(code);
        const now = (e.buttons & bits) !== 0 && (press || was);
        if (now && !was) this.keyDown({ code, repeat: false });
        else if (!now && was) this.keyUp(code);
      }
    };
    window.addEventListener('pointerdown', buttons, opts);
    // (A finger on the screen or a mouse button, whatever is under it; a button on the screen keeps its press to itself.)
    window.addEventListener('pointerdown', () => this.locked && this.noteHand(), { ...opts, capture: true });
    window.addEventListener('pointerup', buttons, opts);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts);
    // The side buttons are quick melee in play, not the browser's back and forward.
    window.addEventListener(
      'mouseup',
      (e) => {
        if (this.locked && (e.button === 3 || e.button === 4)) e.preventDefault();
      },
      opts,
    );
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.locked && !this.wheelOpen) this.scroll(e);
      },
      opts,
    );
    // pointermove, not mousemove: Safari doesn't reliably report locked-pointer movement on mousemove.
    // Deltas go through the look filter and turn the view once per frame (frame()).
    window.addEventListener(
      'pointermove',
      (e) => {
        buttons(e);
        if (!this.locked || e.pointerType === 'touch') return;
        const subs = HAS_COALESCED ? e.getCoalescedEvents() : [];
        this.look.push({ dx: e.movementX, dy: e.movementY, t: e.timeStamp, coalesced: subs.length > 1 ? subs.map((c) => ({ dx: c.movementX, dy: c.movementY })) : undefined });
      },
      opts,
    );
    // A new lock (or coming back to the window) starts afresh: the first move after it can be the cursor's jump.
    document.addEventListener('pointerlockchange', (e) => this.look.reset(e.timeStamp), opts);
    window.addEventListener('focus', (e) => this.look.reset(e.timeStamp), opts);
    // Diagnostics for the console (e.g. in Safari): how many moves were re-summed or dropped.
    (window as unknown as { __lookStats?: unknown }).__lookStats = this.look.stats;
  }

  /** Take a bindings table (keyBindings.ts): read when the match starts and whenever Options changes it. */
  setBindings(b: Bindings): void {
    this.b = b;
    const by = new Map<string, string[]>();
    for (const [action, keys] of Object.entries(b)) for (const k of keys) if (k) by.set(k, [...(by.get(k) ?? []), action]);
    this.byCode = by;
  }

  /** Whether an action is held now: one of its keys (or mouse buttons), or an on-screen control. */
  active(action: string): boolean {
    if (this.virt.has(action)) return true;
    const k = this.b[action];
    return !!k && ((!!k[0] && this.keys.has(k[0])) || (!!k[1] && this.keys.has(k[1])));
  }

  /**
   * A key going down, from the keyboard, the mouse or an on-screen control: each code's actions (keyBindings.ts) do
   * their job here once, so touch plays through the same path.
   */
  private keyDown(e: { code: string; repeat: boolean; timeStamp?: number }): void {
    const code = e.code;
    const acts = this.byCode.get(code) ?? [];
    if (!e.repeat) this.onToggle.get(code)?.();
    this.keys.add(code);
    // An open menu's numbers (fixed: 1-9): Roulette's death screen picks a card, the class screen a class, the
    // quick-message menu a message. Then the key's own actions (a weapon category) wait.
    const digit = /^Digit([1-9])$/.exec(code);
    if (digit && !e.repeat) {
      const n = Number(digit[1]);
      if (this.roulettePick && n <= this.roulettePick) return this.chooseRoulette(ROULETTE_SAY_PICK + n - 1);
      if (this.classMenu) {
        if (n <= this.classCount) this.chooseClass(n - 1);
        return;
      }
    }
    // The quick-message menu's keys (1-9, 0, - and =): a message.
    if (this.msgMenu && !e.repeat) {
      const q = (QUICK_MESSAGE_KEYS as readonly string[]).indexOf(code);
      if (q >= 0) {
        if (q < QUICK_MESSAGES.length) this.sayQueued = q + 1;
        this.msgMenu = false;
        return;
      }
    }
    // The wheel's key: held, it opens the wheel; a tap does the jobs that share the key when let go (keyUp).
    const wheelHere = acts.includes('weaponWheel');
    if (wheelHere && !e.repeat) {
      this.wheelKeyAt = eventTime(e);
      this.wheelCode = code;
      // A key with no tap job of its own opens the wheel at once.
      if (!acts.some((a) => bindAction(a)?.tap)) this.openWheel('key');
    }
    // A click of the fire button with the wheel open picks the weapon it points at (and doesn't fire).
    if (this.wheelOpen && !e.repeat && code.startsWith('Mouse') && acts.includes('fire')) {
      this.closeWheel(true);
      this.fireLatch = true;
    }
    for (const a of acts) if (a !== 'weaponWheel' && !(wheelHere && bindAction(a)?.tap)) this.press(a, e.repeat);
  }

  /** An action's key went down (`repeat`: the key's auto-repeat). */
  private press(a: string, repeat: boolean): void {
    const once = !repeat;
    const foot = !this.inVehicle;
    switch (a) {
      case 'jump':
        if (!foot) return;
        this.jumpQueued = true;
        if (once) this.crouchOn = this.proneOn = false;
        return;
      case 'vehicleUp':
        if (!foot) this.jumpQueued = true;
        return;
      case 'sprint':
        if (once && foot) {
          this.crouchOn = this.proneOn = false;
          this.sprintPressed();
        }
        return;
      case 'reload':
        // Roulette's death screen: the reload key spends a reroll token.
        if (once && this.rouletteReroll) this.chooseRoulette(ROULETTE_SAY_REROLL);
        else this.reloadQueued = true;
        return;
      case 'aim':
        if (once) {
          this.aimLatch.press();
          this.altTap = true;
        }
        return;
      case 'use':
        if (once) this.useQueued = true;
        return;
      case 'dodge':
        if (once && foot) this.dodgeQueued = true;
        return;
      case 'respawn':
        if (once) this.respawnQueued = true;
        return;
      // In play, a click is kept for the next tick read (fireTap); the click that takes the mouse isn't, nor one that
      // picks from the wheel (fireLatch).
      case 'fire':
        if (once && this.locked && !this.fireLatch && !this.wheelOpen) this.fireTap = this.virt.has('fire') ? 'touch' : 'key';
        break;
      // Crouch and prone are toggles (crouch is held instead with Options' Crouch: Hold, on the keys; a touch button
      // and a controller's B still toggle); jumping or sprinting gets you up.
      case 'crouch':
        if (once && foot) {
          const hold = combatPrefs().crouch === 'hold' && !this.virt.has('crouch');
          this.crouchOn = hold || !this.crouchOn;
          this.crouchHold = hold ? 'down' : null;
          this.proneOn = false;
        }
        return;
      case 'prone':
        if (once && foot) {
          this.proneOn = !this.proneOn;
          this.crouchOn = false;
        }
        return;
      // Hold to aim a throw (the arc shows), let go to throw.
      case 'throw':
        if (once) this.throwAiming = true;
        return;
      // The quick-message menu (Fireteams: held, the order wheel instead: frame() opens it, keyUp tells a tap from a hold).
      case 'quickMessage':
        if (!once) return;
        if (this.ordersOn) {
          this.msgKeyAt = performance.now();
          this.msgWheeled = false;
        } else this.msgMenu = !this.msgMenu;
        return;
      case 'fireMode':
        if (once) this.fireModeQueued = true;
        return;
      case 'dance':
        if (once) this.sayQueued = EMOTE_DANCE;
        return;
      // A tap pings what you aim at; held, the ping wheel opens (frame(); the callouts: session.ts updatePingWheel).
      case 'ping':
        if (once) this.pingKeyAt = performance.now();
        return;
      case 'classMenu':
        if (once && this.classCount) {
          this.classMenu = !this.classMenu;
          this.msgMenu = false;
        }
        return;
      case 'nextWeapon':
      case 'prevWeapon':
        if (once) this.wheelSteps += a === 'nextWeapon' ? 1 : -1;
        return;
      // Following someone: the previous or next player (the camera follows them, so turning does nothing).
      case 'specNext':
      case 'specPrev':
        if (once && this.spectating && !this.spectatingFree) {
          this.specStep += a === 'specNext' ? 1 : -1;
          this.specUsed = true;
        }
        return;
    }
    // A weapon category's key (1-8 by default). Not on a key's repeat: holding it doesn't spin through the slice.
    const n = (CATEGORY_ACTIONS as readonly string[]).indexOf(a);
    if (n >= 0) {
      if (once) this.slotRequest = n + 1;
      return;
    }
    if (once) this.onAction.get(a)?.();
  }

  private keyUp(code: string, at = performance.now()): void {
    this.keys.delete(code);
    for (const a of this.byCode.get(code) ?? []) this.release(a, code, at);
  }

  /** A crouch held with Crouch: Hold ends (its key let go, or the window lost the keys): crouch is off; prone stays if you went down meanwhile. */
  private endCrouchHold(): void {
    this.crouchHold = null;
    this.crouchOn = false;
  }

  /** An action's key (`code`) let go (`at`: when, on performance.now()'s clock). */
  private release(a: string, code: string, at = performance.now()): void {
    // Hold to crouch: the last key held for it let go (`code` is '' for a touch button's release). Read by a tick, you
    // stand; not yet, the next tick read crouches once.
    if (a === 'crouch' && code && (this.crouchHold === 'down' || this.crouchHold === 'read') && !this.active(a)) {
      if (this.crouchHold === 'read') this.endCrouchHold();
      else this.crouchHold = 'tap';
    }
    if (a === 'ping' && this.pingKeyAt && !this.active(a)) {
      this.pingKeyAt = 0;
      if (this.wheelOpen && this.wheelKind === 'ping' && this.wheelBy === 'key') this.closeWheel(true);
      else if (!this.wheelOpen) this.sayQueued = PING;
    } else if (a === 'quickMessage' && this.msgKeyAt && !this.active(a)) {
      const wheeled = this.msgWheeled;
      this.msgKeyAt = 0;
      this.msgWheeled = false;
      // Let go of a held key: the order the wheel points at. A tap: the quick-message menu, as without Fireteams.
      if (this.wheelOpen && this.wheelKind === 'order' && this.wheelBy === 'key') this.closeWheel(true);
      else if (!wheeled) this.msgMenu = !this.msgMenu;
    } else if (a === 'weaponWheel' && code === this.wheelCode) {
      const held = this.wheelKeyAt;
      this.wheelKeyAt = 0;
      this.wheelCode = '';
      const taps = (this.byCode.get(code) ?? []).filter((t) => bindAction(t)?.tap);
      if (this.wheelOpen && this.wheelBy === 'key' && this.wheelKind === 'weapon') {
        // Down and up closer than a hold by their own timestamps: a tap, though a frame drawn between the two events
        // opened the wheel (a slow frame: the key-down read late, the key-up not yet). Shut it with no pick; tap.
        const quick = held > 0 && taps.length > 0 && at - held < WHEEL_HOLD_MS;
        this.closeWheel(!quick);
        if (quick) for (const t of taps) this.tap(t);
      }
      // A tap: the jobs that share the key (the scoreboard, the last weapon). A long hold where the wheel couldn't open isn't one.
      else if (held && !this.wheelOpen && at - held < TAP_MS) for (const t of taps) this.tap(t);
    } else if (a === 'throw' && this.throwAiming && !this.active(a)) {
      this.throwAiming = false;
      this.throwQueued = true;
    }
  }

  /**
   * A weapon switch cancels a throw being aimed (G or the pad's LB held; owner, 2026-11-25): letting go then throws
   * nothing, the throwable stays carried. The throw only ever leaves on the release (BUTTON_THROW for one tick), and
   * its fuse starts as it leaves the hand, so nothing reaches the match: host and client agree, no ghost throw.
   * A throw already let go (queued for the next tick) still goes.
   */
  cancelThrow(): void {
    this.throwAiming = false;
  }

  /** A tap action on the wheel's key. */
  private tap(a: string): void {
    if (a === 'scoreboard') this.scoreboardPinned = !this.scoreboardPinned;
    else this.onAction.get(a)?.();
  }

  /** Whether the scoreboard shows: pinned (a tap, touch's Scores), or its own key held (one it shares with the wheel only while the wheel can't open). */
  get scoreboardShown(): boolean {
    if (this.scoreboardPinned || this.pad.back) return true;
    if (!this.active('scoreboard')) return false;
    const wheel = this.b.weaponWheel ?? ['', ''];
    const shared = (this.b.scoreboard ?? ['', '']).every((k) => !k || !this.keys.has(k) || wheel.includes(k));
    return !shared || !this.canOpenWheel;
  }

  /** Touch's Scores button: show or hide the board. */
  toggleScoreboard(): void {
    this.scoreboardPinned = !this.scoreboardPinned;
  }

  /** Touch: jump one tick from now, once the tick sampled next has stood you up. A tap on the pad's middle that a
   * slow page first took for a hold has already crouched you, and a jump pressed while crouched only stands you up
   * (movement.ts): the tap stood you up and never jumped.
   */
  jumpAfterStanding(): void {
    this.jumpNext = true;
  }

  /** An on-screen control pressing or letting go of an action (touchControls.ts): exactly what its key does. */
  virtualAction(action: string, down: boolean): void {
    if (down) {
      const repeat = this.virt.has(action);
      this.virt.add(action);
      this.press(action, repeat);
    } else if (this.virt.delete(action)) this.release(action, '');
  }

  /** Touch: the movement pad (x right, y forward; each −1..1). */
  setTouchMove(x: number, y: number): void {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  /** Touch: a look drag of (dx, dy) pixels, turned into view with the next frame. */
  addTouchLook(dx: number, dy: number): void {
    this.touchLook.dx += dx;
    this.touchLook.dy += dy;
  }

  /** Touch play on or off (Resume, the pause button): it stands in for pointer lock. */
  setTouchEngaged(on: boolean): void {
    if (this.touchEngaged === on) return;
    this.touchEngaged = on;
    if (!on) {
      for (const k of [...this.keys]) this.keyUp(k);
      for (const a of [...this.virt]) this.virtualAction(a, false);
      this.setTouchMove(0, 0);
      this.touchLook.dx = this.touchLook.dy = 0;
      this.closeWheel(false);
    }
    this.onEngage?.();
  }

  /** Open the weapon wheel, or (`kind` 'order') the order wheel, when the session allows it now. True if it opened. */
  openWheel(by: 'key' | 'pad' | 'touch', kind: 'weapon' | 'order' | 'chat' | 'ping' = 'weapon'): boolean {
    if (this.wheelOpen || !(kind === 'order' ? this.ordersOn : kind === 'chat' ? this.chatOn : kind === 'ping' ? this.pingOn : this.canOpenWheel)) return false;
    this.wheelOpen = true;
    this.wheelKind = kind;
    this.wheelBy = by;
    this.wheelAim.x = this.wheelAim.y = 0;
    if (kind === 'order' || kind === 'chat' || kind === 'ping') {
      if (kind === 'order') this.orderClosed = null;
      else if (kind === 'ping') this.pingClosed = null;
      else this.chatClosed = null;
      this.msgMenu = false;
    } else this.wheelClosed = null;
    return true;
  }

  /** Close the wheel: `pick` takes what it points at (the weapon, or the order); otherwise nothing changes. */
  closeWheel(pick: boolean): void {
    if (!this.wheelOpen) return;
    this.wheelOpen = false;
    this.wheelBy = null;
    if (this.wheelKind === 'order') this.orderClosed = pick;
    else if (this.wheelKind === 'chat') this.chatClosed = pick;
    else if (this.wheelKind === 'ping') this.pingClosed = pick;
    else this.wheelClosed = pick;
    this.wheelKind = 'weapon';
  }

  /** How the order wheel closed since last asked: true (give the order it points at), false (cancelled) or null. */
  takeOrderClose(): boolean | null {
    const c = this.orderClosed;
    this.orderClosed = null;
    return c;
  }

  /** How the quick-chat wheel closed since last asked: true (send the line it points at), false (cancelled) or null. */
  /** The ping wheel's close since the last call (true: with a pick), or null. */
  takePingClose(): boolean | null {
    const c = this.pingClosed;
    this.pingClosed = null;
    return c;
  }

  takeChatClose(): boolean | null {
    const c = this.chatClosed;
    this.chatClosed = null;
    return c;
  }

  /** Quick chat may open now (set by the session each frame: quick messages on, in play or watching). */
  chatOn = false;

  /** The chat box opened (on) or closed: the keys held go up, so nothing keeps moving while you type. */
  setTyping(on: boolean): void {
    if (this.typing === on) return;
    this.typing = on;
    if (on) {
      for (const k of [...this.keys]) if (!k.startsWith('Mouse')) this.keyUp(k);
      this.msgMenu = false;
    }
  }

  /** Send `say` (an order: fireteams.ts orderSay) with the next input. */
  queueSay(say: number): void {
    this.sayQueued = say;
  }

  /** How the wheel closed since last asked: true (pick), false (cancelled) or null (it didn't). */
  takeWheelClose(): boolean | null {
    const c = this.wheelClosed;
    this.wheelClosed = null;
    return c;
  }

  /** Point the wheel (x right, y down), kept within the unit circle. */
  aimWheel(x: number, y: number): void {
    const len = Math.hypot(x, y);
    const k = len > 1 ? 1 / len : 1;
    this.wheelAim.x = x * k;
    this.wheelAim.y = y * k;
  }

  dispose(): void {
    this.abort.abort();
  }

  /**
   * Leaving play (BR01): held keys let go (their keyups may never come), and the presses waiting for the next tick read
   * (Jump, Use, Dodge, Reload, a throw, a weapon or fire mode asked for, wheel steps, a click) dropped. A class or
   * Roulette pick and a respawn asked for from the pause menu stay: they are choices, made with the pointer free.
   */
  private leavePlay(): void {
    this.keys.clear();
    this.throwAiming = false;
    this.aimLatch.cancel();
    this.wheelKeyAt = this.padWheelAt = this.padR3At = 0;
    this.closeWheel(false);
    // (Hold to crouch: the key's release won't come now.)
    if (this.crouchHold) this.endCrouchHold();
    this.fireTap = null;
    this.jumpQueued = this.jumpNext = false;
    this.reloadQueued = this.useQueued = this.dodgeQueued = this.throwQueued = this.fireModeQueued = false;
    this.altTap = false;
    this.slotRequest = 0;
    this.wheelSteps = 0;
  }

  /** This seat's controller pressed Menu (split screen: the pause menu says who paused). */
  onMenu: (() => void) | null = null;

  /**
   * Its controller's held buttons let go, and the next reading only noted (a controller gone, or this seat given
   * another one: padOwners.ts). Nothing held through it fires.
   */
  rebasePad(): void {
    this.padRebase = true;
    const p = this.pad;
    p.move = { x: 0, y: 0 };
    p.fire = p.zoom = p.sprint = p.breath = p.jump = p.use = p.leanL = p.leanR = p.back = p.alt = false;
    this.dpad.l.at = this.dpad.r.at = this.padBAt = this.padBackAt = this.padR3At = 0;
    this.dpadAlt = false;
  }

  /** In play: the mouse is captured, or (phones and tablets) touch play is on. */
  get locked(): boolean {
    if (this.padOnly) return !this.blocked && this.padEngaged;
    return !this.blocked && (document.pointerLockElement === this.canvas || this.touchEngaged);
  }

  get zooming(): boolean {
    // (A pair in hand has no aim: the button is the second gun's trigger.)
    if (this.pairTrigger) return false;
    // Tests can hold the aim with window.__autoInput = { zoom: true }.
    return (this.locked && !this.wheelOpen && this.aiming()) || !!(window as unknown as Record<string, { zoom?: boolean } | undefined>)[this.autoKey]?.zoom;
  }

  /**
   * Whether you aim down the sights now: the aim action (right mouse by default, a controller's LT) held, or with Aim
   * set to Toggle, pressed once to aim and again to stop (touch's Aim button too: it holds the action while pressed). A melee
   * weapon's heavy swing (`altTrigger`) is always held.
   */
  private aiming(): boolean {
    const down = this.active('aim') || this.pad.zoom;
    const mode = this.altTrigger ? 'hold' : combatPrefs().aim;
    return (this.aimShown = this.aimLatch.update(down, mode));
  }

  /** Whether you aimed at the last read (touch's Aim button lights with it). */
  aimShown = false;

  /**
   * Sprint pressed (Shift, a controller's L3, touch's Sprint): a toggled aim lets go so you break into a sprint, as in
   * most shooters (held aim still wins while the button is down). Not with a scope or optic in hand, where Shift holds
   * your breath, nor for a melee weapon's heavy swing (always held). A reload keeps a toggled aim: the sights come back
   * up when it ends.
   */
  private sprintPressed(): void {
    if (!this.breathScope && !this.altTrigger) this.aimLatch.cancel();
  }

  /** Let a toggled aim go: a weapon change, death, a vehicle (the session calls it). */
  cancelAim(): void {
    this.aimLatch.cancel();
  }

  /**
   * The sprint key (Shift by default), or a controller's L3 while it is down: through a scope it holds your breath. (On a
   * controller sprint is a toggle that a still stick ends, so it can't stand for this: standing is when you'd want it.)
   */
  get holdingBreath(): boolean {
    return this.active('sprint') || this.pad.breath;
  }

  /**
   * Once per rendered frame: arrow keys and a controller's right stick turn the
   * view; the controller's buttons are read here too (Gamepad API is polled).
   */
  frame(dt: number): void {
    const move = this.look.take();
    const touch = { dx: this.touchLook.dx, dy: this.touchLook.dy };
    this.touchLook.dx = this.touchLook.dy = 0;
    if (!this.locked) {
      this.closeWheel(false);
      this.aimLatch.cancel();
      return;
    }
    // The wheel key held past a tap opens the wheel; so does B (Fireteams), the order wheel.
    if (this.wheelKeyAt && !this.wheelOpen && performance.now() - this.wheelKeyAt >= WHEEL_HOLD_MS) this.openWheel('key');
    if (this.msgKeyAt && !this.msgWheeled && !this.wheelOpen && performance.now() - this.msgKeyAt >= WHEEL_HOLD_MS && this.openWheel('key', 'order')) this.msgWheeled = true;
    if (this.pingKeyAt && !this.wheelOpen && performance.now() - this.pingKeyAt >= WHEEL_HOLD_MS && !this.openWheel('key', 'ping')) this.pingKeyAt = 0;
    if (!this.active('fire') && !this.pad.fire) this.fireLatch = false;
    const scale = this.sensitivityScale * this.mouse.sensitivity;
    const invert = this.mouse.invertY ? -1 : 1;
    if (move.dx || move.dy || touch.dx || touch.dy) this.handLook = true;
    if (this.wheelOpen) {
      // The wheel takes the look: the mouse points it (about 120 pixels to the rim) and the view holds still.
      this.aimWheel(this.wheelAim.x + move.dx / 120, this.wheelAim.y + move.dy / 120);
      this.pollPad(dt, scale, invert);
      return;
    }
    // Frozen solid (the session sets lookHeld): the mouse, keys and sticks don't turn you (the host holds your look too).
    const held: [number, number] | null = this.lookHeld ? [this.yaw, this.pitch] : null;
    this.yaw += move.dx * MOUSE_SENSITIVITY * scale;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - move.dy * MOUSE_SENSITIVITY * scale * invert));
    // A finger dragging on the right of the screen (touchControls.ts).
    this.yaw += touch.dx * TOUCH_LOOK * scale;
    this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - touch.dy * TOUCH_LOOK * scale * invert));
    const key = (pos: string, neg: string) => (this.active(pos) ? 1 : 0) - (this.active(neg) ? 1 : 0);
    // (Following someone, the look keys that also pick players don't turn: the camera follows them.)
    if (!this.spectating || this.spectatingFree) {
      if (key('lookRight', 'lookLeft') || key('lookUp', 'lookDown')) this.handLook = true;
      this.yaw += key('lookRight', 'lookLeft') * KEY_TURN * scale * dt;
      this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch + key('lookUp', 'lookDown') * KEY_TURN * 0.7 * scale * invert * dt));
    }
    this.pollPad(dt, scale, invert);
    if (held) [this.yaw, this.pitch] = held;
  }

  /** A hand turned the view (or would have: held by ice, or taken by the recoil) since it was last asked: mouse, finger, look keys, the right stick past its dead zone. */
  private handLook = false;
  /** A hand did something else that says they are there: any key, button or touch in play, writing in the chat. */
  noteHand(): void {
    this.handLook = true;
  }
  takeHandLook(): boolean {
    const by = this.handLook;
    this.handLook = false;
    return by;
  }

  /** Frozen solid (by chill, shared sim/frost.ts, or in a freeze blast's ice): the look holds still until you thaw. Set by the session each frame. */
  lookHeld = false;

  /** Told once per pad (by id) that its layout isn't standard, so the game ignores it. Set by the session (a HUD message). */
  onNotice: ((text: string) => void) | null = null;
  private noticed = new Set<string>();

  /** A connected pad without the standard layout, and no standard one: say so once per pad (calm, a message, no flash). */
  checkPadMapping(): void {
    const pads = [...(navigator.getGamepads?.() ?? [])].filter((g): g is Gamepad => !!g?.connected);
    if (pads.some((g) => g.mapping === 'standard')) return;
    for (const g of pads) {
      if (this.noticed.has(g.id)) continue;
      this.noticed.add(g.id);
      this.onNotice?.("Controller found, but this browser doesn't report a standard layout for it. Try Chrome or Edge, or an Xbox or PlayStation controller.");
    }
  }

  private pollPad(dt: number, scale: number, invert: number): void {
    this.checkPadMapping();
    const pad = seatPad(this.padChoice);
    const p = this.pad;
    this.padId ??= pad?.id ?? null;
    if (!pad || this.padRebase) {
      p.move = { x: 0, y: 0 };
      p.fire = p.zoom = p.sprint = p.breath = p.jump = p.use = p.leanL = p.leanR = p.back = p.alt = false;
      this.dpad.l.at = this.dpad.r.at = this.padBAt = this.padBackAt = this.padR3At = 0;
    this.dpadAlt = false;
      this.stickTurn.reset();
      // (Its next reading is a fresh start: nothing it held then counts as pressed or let go.)
      if (!pad) {
        this.padRebase = true;
        this.padId = null;
        return;
      }
    }
    // (One reading of the clock a poll: taps and holds are told apart by it.)
    const now = this.padClock();
    const down = pad.buttons.map((b) => b.pressed || b.value > 0.4);
    // A controller read afresh (back, come after none, or another at its index): its buttons now are where it starts.
    if (this.padRebase || (this.padId !== null && pad.id !== this.padId)) {
      this.padRebase = false;
      this.padId = pad.id;
      p.prev = down;
      this.padBackAt = 0;
      return;
    }
    const pressed = (i: number) => !!down[i] && !p.prev[i];
    const dz = this.mouse.padDeadzone;
    const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes.map((v) => axisPast(v, dz));
    // The stick has its own look and aim speeds, apart from the mouse's.
    scale = this.padSensitivityScale * this.mouse.padLook;
    // (LT held or the aim toggled on: the stick doesn't speed up at its rim. A wheel open: the stick points, and turns nothing.)
    const turn = this.stickTurn.rate(this.mouse.padFeel, pad.axes[2] ?? 0, pad.axes[3] ?? 0, dz, dt, !!down[PAD.lt] || this.aimShown);
    if (this.wheelOpen) this.stickTurn.reset();
    if (down.some(Boolean) || lx || ly || rx || ry) this.padActive = true;
    if (rx || ry || turn.x || turn.y || down.some((on, i) => on && !p.prev[i])) this.handLook = true;
    p.move = { x: lx, y: -ly };
    // The right stick turns the view (stickFeel.ts); with the wheel open it points it.
    if (this.wheelOpen) {
      if (Math.hypot(rx, ry) > 0.35) this.aimWheel(rx * 1.5, ry * 1.5);
    } else {
      // Aim assist's slowdown while the crosshair is on an enemy (the stick only: never the mouse).
      const slow = this.padSlow;
      this.yaw += turn.x * scale * slow * dt;
      this.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, this.pitch - turn.y * scale * slow * invert * dt));
    }
    p.alt = false;
    p.fire = !!down[PAD.rt];
    p.zoom = !!down[PAD.lt];
    // View / Back shows the scoreboard while held; Menu opens the pause menu (the page lets the mouse go).
    // (A quick tap of View is the whole map instead: the board waits out a tap's length.)
    if (pressed(PAD.back)) this.padBackAt = now;
    p.back = !this.rangePicker && !!down[PAD.back] && now - this.padBackAt >= PAD_TAP_MS;
    if (!down[PAD.back] && p.prev[PAD.back]) {
      if (!this.rangePicker && this.padBackAt && now - this.padBackAt < PAD_TAP_MS) this.onAction.get('bigMap')?.();
      this.padBackAt = 0;
    }
    if (this.rangePicker && pressed(PAD.back)) this.onAction.get('rangePicker')?.();
    if (pressed(PAD.start)) {
      this.onMenu?.();
      document.exitPointerLock?.();
    }
    // Roulette's death screen: the d-pad goes along the cards, A takes one, X spends a reroll token (rouletteHud.ts). The
    // rest of the buttons watch the others meanwhile, as before.
    // (Not in the cards' first half second: whoever dies jumping would have taken one unread.)
    if (this.roulettePick) {
      const n = this.roulettePick;
      this.rouletteSince ??= now;
      const step = Number(pressed(PAD.right)) - Number(pressed(PAD.left));
      this.rouletteCursor = (this.rouletteCursor + step + n) % n;
      if (pressed(PAD.a) && now - this.rouletteSince >= PAD_CARDS_MS) {
        this.chooseRoulette(ROULETTE_SAY_PICK + this.rouletteCursor);
        this.padPicked = true;
      }
    } else {
      this.rouletteCursor = 0;
      this.rouletteSince = null;
    }
    if (this.rouletteReroll && pressed(PAD.x)) {
      this.chooseRoulette(ROULETTE_SAY_REROLL);
      p.prev = down;
      return;
    }
    // The class screen up (Classes): the d-pad moves over the classes, A picks, B puts it away; nothing else of the
    // buttons plays meanwhile (the sticks still move and look).
    if (this.classMenu && this.classCount && !this.roulettePick) {
      const n = this.classCount;
      if (pressed(PAD.left) || pressed(PAD.up)) this.classCursor = (this.classCursor - 1 + n) % n;
      if (pressed(PAD.right) || pressed(PAD.down)) this.classCursor = (this.classCursor + 1) % n;
      if (pressed(PAD.a)) this.chooseClass(this.classCursor);
      else if (pressed(PAD.b)) this.classMenu = false;
      p.breath = p.jump = p.use = p.leanL = p.leanR = this.dpadAlt = false;
      this.padR3At = 0;
      p.prev = down;
      return;
    }
    if (pressed(PAD.lt) && !this.spectating) this.aimLatch.press();
    // (A wheel opened from another stays up with no button held: A is its pick, not a jump, until A is let go.)
    const latched = this.wheelLatched;
    if (!down[PAD.a]) this.padPicked = false;
    p.jump = !latched && !this.padPicked && !!down[PAD.a];
    p.use = !!down[PAD.rb];
    if (this.spectating) {
      // Watching: the shoulder buttons pick the next or previous player, Y switches the camera (follow / free).
      if (pressed(PAD.rb)) this.specStep++;
      if (pressed(PAD.lb)) this.specStep--;
      if (pressed(PAD.y)) this.specToggle = true;
      p.sprint = !!down[PAD.l3];
      if (down.some(Boolean) || lx || ly || rx || ry) this.specUsed = true;
      p.breath = p.leanL = p.leanR = this.dpadAlt = false;
      this.dpad.l.at = this.dpad.r.at = this.padBAt = this.padR3At = 0;
      p.prev = down;
      return;
    }
    const aimHeldNow = this.altTrigger || combatPrefs().aim === 'hold' ? p.zoom || this.active('aim') : this.aimShown;
    // Through a scope L3 holds your breath while it is down, and starts no sprint.
    const steady = this.breathScope && aimHeldNow && !(this.overShoulder && !this.inVehicle);
    p.breath = steady && !!down[PAD.l3];
    // L3 sprints; on foot in third person, pressed while aiming (LT held or toggled), it swaps the camera's shoulder.
    if (pressed(PAD.l3) && this.overShoulder && !this.inVehicle && aimHeldNow) this.onAction.get('shoulder')?.();
    else if (pressed(PAD.l3) && !steady) {
      p.sprint = !p.sprint;
      if (p.sprint) this.sprintPressed();
    }
    if (!lx && !ly) p.sprint = false;
    if (pressed(PAD.a) && !latched) {
      this.jumpQueued = true;
      this.crouchOn = this.proneOn = false;
    }
    if (pressed(PAD.x)) this.reloadQueued = true;
    if (pressed(PAD.rb)) this.useQueued = true;
    // B: a tap is crouch (a toggle, made when let go); held PAD_PRONE_MS on foot it is prone (a toggle); in a vehicle it
    // is the duck at once. Pressed while aiming (LT held or toggled, as the d-pad's lean) it is Dodge, at once: a dodge-step,
    // or crouched a combat roll; that press never crouches.
    if (!this.inVehicle && pressed(PAD.b) && aimHeldNow) {
      this.dodgeQueued = true;
      this.padBAt = 0;
    } else if (this.inVehicle) {
      if (pressed(PAD.b)) this.crouchOn = !this.crouchOn;
      this.padBAt = 0;
    } else {
      if (pressed(PAD.b)) {
        this.padBAt = now;
        this.padBProne = false;
      }
      if (down[PAD.b] && this.padBAt && !this.padBProne && !this.swimming && now - this.padBAt >= PAD_PRONE_MS) {
        this.padBProne = true;
        this.proneOn = !this.proneOn;
        this.crouchOn = false;
      }
      // (Held in the water it was a dive: let go ashore, no crouch comes of it.)
      if (this.swimming && this.padBAt) this.padBProne = true;
      if (!down[PAD.b] && p.prev[PAD.b] && this.padBAt) {
        if (!this.padBProne) {
          this.crouchOn = !this.crouchOn;
          this.proneOn = false;
        }
        this.padBAt = 0;
      }
    }
    // Y: a tap is the next weapon; held, it opens the weapon wheel (the right stick points, let go to switch).
    if (pressed(PAD.y)) this.padWheelAt = now;
    if (down[PAD.y] && this.padWheelAt && !this.wheelOpen && now - this.padWheelAt >= WHEEL_HOLD_MS) this.openWheel('pad');
    if (!down[PAD.y] && p.prev[PAD.y]) {
      if (this.wheelOpen && this.wheelBy === 'pad' && this.wheelKind === 'weapon') this.closeWheel(true);
      else if (this.padWheelAt && now - this.padWheelAt < WHEEL_HOLD_MS) this.wheelSteps += 1;
      this.padWheelAt = 0;
    }
    // D-pad left / right: aiming (LT held, or the aim toggled on) they lean; otherwise the previous and next weapon.
    // (Held aim is read fresh: the last sample's answer is a frame old. A toggled aim is the latch.)
    const aimingNow = aimHeldNow;
    const dpadSide = (d: { at: number; lean: boolean; aimed: boolean }, i: number): { lean: boolean; switched: boolean } => {
      let switched = false;
      if (pressed(i)) {
        d.at = now;
        d.lean = d.aimed = aimingNow;
      }
      if (d.at) {
        if (aimingNow) d.aimed = true;
        if (!down[i]) {
          switched = !d.aimed;
          d.at = 0;
          d.lean = false;
        }
      }
      return { lean: !!d.at && d.lean && aimingNow, switched };
    };
    const r = dpadSide(this.dpad.r, PAD.right);
    const l = dpadSide(this.dpad.l, PAD.left);
    p.leanR = r.lean;
    p.leanL = l.lean;
    if (r.switched) this.wheelSteps += 1;
    if (l.switched) this.wheelSteps -= 1;
    // A wheel opened from another (the ping wheel's Quick chat…): A takes what it points at, d-pad up again lets it go.
    if (latched) {
      if (pressed(PAD.a)) {
        this.closeWheel(true);
        this.padPicked = true;
      } else if (pressed(PAD.up)) this.closeWheel(false);
      this.padR3At = 0;
      p.prev = down;
      return;
    }
    if (!this.wheelOpen) this.padLatched = false;
    // D-pad up: a tap pings; held, the ping wheel (its last slice: the quick-chat wheel), or (Fireteams, leading a
    // squad) the order wheel (the right stick points, let go to send or give it).
    const upWheel = this.ordersOn ? 'order' : this.pingOn ? 'ping' : 'chat';
    if (pressed(PAD.up)) {
      // (With no wheel to hold for, the ping goes at once.)
      if (this.ordersOn || this.chatOn || this.pingOn) this.padOrderAt = now;
      else this.sayQueued = PING;
    }
    if (down[PAD.up] && this.padOrderAt && !this.wheelOpen && now - this.padOrderAt >= WHEEL_HOLD_MS && !this.openWheel('pad', upWheel)) this.padOrderAt = 0;
    if (!down[PAD.up] && p.prev[PAD.up]) {
      if (this.wheelOpen && this.wheelBy === 'pad' && (this.wheelKind === 'order' || this.wheelKind === 'chat' || this.wheelKind === 'ping')) this.closeWheel(true);
      else if (this.padOrderAt && now - this.padOrderAt < WHEEL_HOLD_MS) this.sayQueued = PING;
      this.padOrderAt = 0;
    }
    // D-pad down: pressed while aiming (LT held, or the aim toggled on) it is the second trigger (middle mouse), held until
    // it is let go or the aim ends, and whatever the gun can do with it, it asks for nothing else; else the respawn.
    // (A pair, a raised shield and a melee weapon have theirs on LT already.)
    const aimHeld = aimingNow || p.zoom;
    if (pressed(PAD.down)) {
      this.dpadAlt = aimHeld;
      if (!aimHeld) this.respawnQueued = true;
    }
    if (!down[PAD.down] || !aimHeld) this.dpadAlt = false;
    p.alt = this.dpadAlt && aimingNow && !this.altTrigger && !this.inVehicle;
    // LB: hold to aim a throw, let go to throw (like G).
    if (pressed(PAD.lb)) this.throwAiming = true;
    if (!down[PAD.lb] && p.prev[PAD.lb] && this.throwAiming) {
      this.throwAiming = false;
      this.throwQueued = true;
    }
    // R3 in a vehicle: its camera, at once (each job checks where you are). On foot a tap is third person, made when let
    // go, and a hold the fire mode, once.
    if (this.inVehicle) {
      this.padR3At = 0;
      if (pressed(PAD.r3)) {
        this.onAction.get('thirdPerson')?.();
        this.onAction.get('vehicleCamera')?.();
      }
    } else if (pressed(PAD.r3)) this.padR3At = now;
    else if (this.padR3At) {
      const kept = now - this.padR3At >= PAD_MODE_MS;
      if (down[PAD.r3] && kept) this.fireModeQueued = true;
      else if (!down[PAD.r3]) this.onAction.get('thirdPerson')?.();
      if (!down[PAD.r3] || kept) this.padR3At = 0;
    }
    p.prev = down;
  }

  /** Consume the spectator picks since last asked: `step` (+ next, - previous), the camera toggle (Space, Y), and whether any control was used. */
  takeSpectate(): { step: number; toggle: boolean; used: boolean } {
    const out = { step: this.specStep, toggle: this.specToggle, used: this.specUsed };
    this.specStep = 0;
    this.specToggle = false;
    this.specUsed = false;
    return out;
  }

  /** The camera key (Space by default; Y on a controller) while watching: switch between following and the free camera. */
  toggleSpectateCamera(): void {
    this.specToggle = true;
    this.specUsed = true;
  }

  /** The free camera's climb: its up key (E; or the right trigger), its down key (Q or Ctrl; or the left trigger). Free camera only. */
  spectateVertical(): number {
    const auto = (window as unknown as Record<string, { up?: number } | undefined>)[this.autoKey];
    if (auto?.up) return auto.up;
    return (this.active('freeUp') || this.pad.fire ? 1 : 0) - (this.active('freeDown') || this.pad.zoom ? 1 : 0);
  }

  /** The free camera's faster key (Shift; the left stick pressed on a controller) held. */
  get freeFast(): boolean {
    return this.active('freeFast') || (this.spectating && this.pad.sprint);
  }

  /** Consume a pending fire mode switch (its key: U). */
  takeFireModeSwitch(): boolean {
    const s = this.fireModeQueued;
    this.fireModeQueued = false;
    return s;
  }

  /** Consume a pending weapon category request (its key's number, 1-based; Fort Wars' builder: the piece). */
  takeSlotRequest(): number {
    const s = this.slotRequest;
    this.slotRequest = 0;
    return s;
  }

  /** Scroll so far towards the next step (pixels), when the last step was, and the last scroll event. */
  private scrollAcc = 0;
  private scrollStepAt = 0;
  private scrollAt = 0;

  /**
   * One weapon step per notch of a mouse wheel, and per ~60 px of a trackpad or smooth-scrolling mouse (which send
   * dozens of small events per flick: one step each skipped through several weapons at once), at most one step per
   * 90 ms, so a flick's momentum doesn't keep cycling.
   */
  private scroll(e: WheelEvent): void {
    const now = e.timeStamp;
    const px = e.deltaMode === 1 ? e.deltaY * 40 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (now - this.scrollAt > 250 || Math.sign(px) !== Math.sign(this.scrollAcc)) this.scrollAcc = 0;
    this.scrollAt = now;
    this.scrollAcc += px;
    if (Math.abs(this.scrollAcc) < 50 || now - this.scrollStepAt < 90) return;
    // A step is a press of WheelDown or WheelUp: the next / previous weapon by default (keyBindings.ts).
    const code = this.scrollAcc > 0 ? 'WheelDown' : 'WheelUp';
    for (const a of this.byCode.get(code) ?? []) this.press(a, false);
    this.scrollAcc = 0;
    this.scrollStepAt = now;
  }

  /** Consume accumulated wheel steps. */
  takeWheel(): number {
    const w = this.wheelSteps;
    this.wheelSteps = 0;
    return w;
  }

  /** Sample movement axes and buttons for one simulation tick. */
  /** Classes: pick class `index` (CLASS_IDS order), sent with the next input; closes the class screen. */
  chooseClass(index: number): void {
    this.sayQueued = CLASS_SAY_BASE + index;
    this.classMenu = false;
  }

  /** Roulette's death screen (rouletteHud.ts): cards of a streak pick on offer (1-3 choose), and a reroll token to spend (R). */
  roulettePick = 0;
  rouletteReroll = false;
  /** The card a controller's d-pad is on (0 the first). */
  rouletteCursor = 0;
  /** Since when the controller has had cards to pick from (padClock), or null: none are up. */
  private rouletteSince: number | null = null;

  /** Roulette: pick a card or spend a reroll token (ROULETTE_SAY_*), sent with the next input (the pointer may be free: a click on a card). */
  chooseRoulette(say: number): void {
    this.sayQueued = say;
  }

  sample(): { forward: number; right: number; buttons: number; say?: number } {
    // Automation hook for browser tests and screenshots (no pointer lock in headless browsers).
    const auto = (window as unknown as Record<string, { forward?: number; right?: number; buttons?: number; once?: number } | undefined>)[this.autoKey];
    if (auto) {
      // `once`: buttons for a single tick (like a key press of E).
      const once = auto.once ?? 0;
      auto.once = 0;
      this.fireTap = null;
      return { forward: auto.forward ?? 0, right: auto.right ?? 0, buttons: (auto.buttons ?? 0) | once };
    }
    if (!this.locked) {
      this.fireTap = null;
      if (this.crouchHold === 'tap') this.endCrouchHold();
      // The class screen works with the pointer free (clicking a class): its pick still goes out (and Roulette's card).
      if (this.sayQueued >= ROULETTE_SAY_PICK || this.sayQueued >= CLASS_SAY_BASE) {
        const say = this.sayQueued;
        this.sayQueued = 0;
        return { forward: 0, right: 0, buttons: 0, say };
      }
      return { forward: 0, right: 0, buttons: 0 };
    }
    const axis = (pos: string, neg: string) => (this.active(pos) ? 1 : 0) - (this.active(neg) ? 1 : 0);
    let buttons = 0;
    if (this.jumpQueued || this.active(this.inVehicle ? 'vehicleUp' : 'jump') || this.pad.jump) buttons |= BUTTON_JUMP;
    if (this.active('fire') || this.pad.fire || this.fireTap) buttons |= BUTTON_FIRE;
    if (this.reloadQueued) buttons |= BUTTON_RELOAD;
    // Right mouse aims down the sights (or scopes); melee weapons swing heavy with it instead.
    const aim = this.aiming();
    if (aim) buttons |= this.altTrigger ? BUTTON_ALT : BUTTON_ZOOM;
    // A pair in hand (dual wielding): a tap of the second trigger between two ticks is not lost, and touch's Fire
    // button (it holds the fire action) pulls both triggers.
    if (this.pairTrigger && (this.altTap || (this.touchEngaged && (this.virt.has('fire') || this.fireTap === 'touch')))) buttons |= BUTTON_ALT;
    this.altTap = false;
    // The second trigger (middle mouse, a controller's LT + D-pad down: grenade launcher, alt fire…).
    if (this.active('altFire') || this.pad.alt) buttons |= BUTTON_ALT;
    if (this.throwQueued) buttons |= BUTTON_THROW;
    // Quick melee (a side mouse button or Y: a punch or kick, or a swing of a melee weapon in hand).
    if (this.active('melee')) buttons |= BUTTON_MELEE;
    // The wheel is open (or the click that picked from it is still held): no shooting, aiming or swinging; moving goes on.
    if (this.wheelOpen) buttons &= ~(BUTTON_FIRE | BUTTON_ZOOM | BUTTON_ALT | BUTTON_MELEE | BUTTON_THROW);
    if (this.fireLatch) buttons &= ~BUTTON_FIRE;
    if (this.swapTriggers) buttons = swapFireButtons(buttons);
    // Shift sprints, except through a scope, where it holds your breath (and not while a first second trigger is held).
    if ((this.active('sprint') || this.pad.sprint) && !aim && !(this.swapTriggers && buttons & BUTTON_ALT)) buttons |= BUTTON_SPRINT;
    // In a vehicle the down key (C) is held, not a toggle: down in an aircraft, ducking where you stand.
    // Swimming, crouch is held too (a dive), whatever Options says: whoever comes in crouched by the toggle floats.
    if (this.swimming && !this.inVehicle && !this.crouchHold) this.crouchOn = false;
    if (this.inVehicle ? this.crouchOn || this.active('vehicleDown') : this.swimming ? this.active('crouch') || this.padBAt > 0 : this.crouchOn) buttons |= BUTTON_CROUCH;
    if (this.proneOn) buttons |= BUTTON_PRONE;
    if (this.useQueued) buttons |= BUTTON_USE;
    if (this.dodgeQueued) buttons |= BUTTON_DODGE;
    // The use key (F; or the pad's RB, or the touch Use button) still down: a hold to use (resupplying) goes on while it is.
    if (this.active('use') || this.pad.use) buttons |= BUTTON_USE_HOLD;
    // The lean keys (Q and E), held (both: upright).
    if (this.active('leanLeft') || this.pad.leanL) buttons |= BUTTON_LEAN_LEFT;
    if (this.active('leanRight') || this.pad.leanR) buttons |= BUTTON_LEAN_RIGHT;
    if (this.respawnQueued) {
      buttons |= BUTTON_RESPAWN;
      this.respawnAsked = true;
    }
    this.respawnQueued = false;
    this.jumpQueued = this.jumpNext;
    this.jumpNext = false;
    this.reloadQueued = false;
    this.useQueued = false;
    this.dodgeQueued = false;
    this.throwQueued = false;
    this.fireTap = null;
    // Hold to crouch: this tick read it (a tap let go before it still crouched this tick; the next stands).
    if (this.crouchHold === 'down') this.crouchHold = 'read';
    else if (this.crouchHold === 'tap') this.endCrouchHold();
    const say = this.sayQueued;
    this.sayQueued = 0;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    return { forward: clamp(axis('forward', 'back') + this.pad.move.y + this.touchMove.y), right: clamp(axis('right', 'left') + this.pad.move.x + this.touchMove.x), buttons, ...(say ? { say } : {}) };
  }
}

/** The fire and second-trigger bits traded (InputState.swapTriggers; its own inverse). */
export function swapFireButtons(buttons: number): number {
  const fire = buttons & BUTTON_FIRE;
  const alt = buttons & BUTTON_ALT;
  return (buttons & ~(BUTTON_FIRE | BUTTON_ALT)) | (fire ? BUTTON_ALT : 0) | (alt ? BUTTON_FIRE : 0);
}
