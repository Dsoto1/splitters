/**
 * A player's input: the buttons, the input itself and the quick messages (split from movement.ts, which re-exports
 * them, 2026-11-18: the menu's key bindings and class cards read the buttons, and reaching movement.ts took the
 * movement code, the nav links and the kit props' table into the menu's first JS; docs/LOADING.md).
 */
export const BUTTON_JUMP = 1;
export const BUTTON_FIRE = 2;
export const BUTTON_RELOAD = 4;
export const BUTTON_ZOOM = 8;
/** Use / interact (E): press buttons, open manual doors. Sent once per key press. */
export const BUTTON_USE = 16;
/** Second trigger (right mouse on weapons that have one). */
export const BUTTON_ALT = 32;
/** Throw the carried grenade or mine (G). */
export const BUTTON_THROW = 64;
/** Sprint while held (Shift): faster forward running that uses stamina. */
export const BUTTON_SPRINT = 128;
/** Wants to crouch / lie prone (held state; the client turns toggle keys into it). */
export const BUTTON_CROUCH = 256;
export const BUTTON_PRONE = 512;
/** Walking speed while aiming down the sights. */
export const ADS_SPEED = 0.75;
/** Ask to respawn now (stuck somewhere): you die where you stand and come back as usual. Counts as a suicide. */
export const BUTTON_RESPAWN = 1024;
/** Quick melee (side mouse button or Y): swing the held melee weapon, or punch / kick when none is held (UNARMED). */
export const BUTTON_MELEE = 2048;
/**
 * Look-to-steer (held while the option is on): a driver's vehicle steers toward where they look (their yaw), the
 * Warthog way, on top of any A/D steering. Ignored on foot and in flyers.
 */
export const BUTTON_STEER_LOOK = 4096;
/**
 * Third-person view on foot (held while it's on): the host sends this player's rounds from the eye toward what
 * the third-person crosshair is on (sim/thirdPerson.ts thirdPersonAim, worked out by the host), not along the
 * view from the eye. Older hosts mask it off (rounds go along the view, as before).
 */
export const BUTTON_THIRD_PERSON = 8192;
/**
 * Auto-reload (held every input while the player's option is on, the default): an empty magazine starts its reload
 * by itself once the gun is ready, without a trigger pull (gunplay.ts autoReloadDue; prediction mirrors the
 * host). Not while sprinting forward or holding quick melee, so both still break a reload. Older hosts mask it off (reloads wait for the trigger, as before).
 */
export const BUTTON_AUTO_RELOAD = 16384;
/**
 * Use (E) is down (held every input while it is): a hold to use (sim/holdUse.ts: resupplying at a Supply Buggy or an
 * Ammo Box) runs while it is. BUTTON_USE stays the press. Older hosts mask it off (a press resupplies at once, as before).
 */
export const BUTTON_USE_HOLD = 32768;
/**
 * Lean (peek) left / right while held (sim/moves.ts stepLean): the head, the gun and the hit shapes move out to that
 * side. Both held, or neither: upright. Older hosts mask them off (no lean, as before).
 */
export const BUTTON_LEAN_LEFT = 65536;
export const BUTTON_LEAN_RIGHT = 131072;
/**
 * Dodge (V; sent once per press, like Use): a quick dodge-step the way you are moving, or a combat roll when crouched or
 * sprinting (sim/moves.ts DODGE, ROLL). Older hosts mask it off (nothing happens, as before).
 */
export const BUTTON_DODGE = 262144;
/**
 * Third person over the left shoulder (held with BUTTON_THIRD_PERSON while it is the side wanted), and the change of side
 * at once instead of the slide across (sim/thirdPerson.ts stepShoulder). Older hosts mask them off and aim from the right:
 * the page sends them only to a host whose welcome says it knows them (`sh`).
 */
export const BUTTON_SHOULDER_LEFT = 524288;
export const BUTTON_SHOULDER_CUT = 1048576;
/**
 * The page keeps the third-person camera's near edge clear of walls (sim/thirdPerson.ts, `room`): the host aims from the same
 * camera, and lets it out again step by step after a wall (stepReach). Sent with BUTTON_THIRD_PERSON to a host whose welcome has `sh`; without it (an older page) the host keeps the older rule.
 */
export const BUTTON_CAMERA_ROOM = 2097152;
/**
 * The light on your guns is switched off (held as long as it is; client game/lightSwitch.ts). The host only passes it on
 * (PlayerSnapshot `lo`): nothing in the match reads it, bots included. Without it, and on older hosts, the light is on.
 */
export const BUTTON_LIGHT_OFF = 4194304;
/**
 * Every button is one of three kinds, and a new one has to say which (a host takes no other: ALL_BUTTONS): what it tells
 * of somebody being there (Match.noteActivity) hangs on it.
 * - PRESS_BUTTONS: a hand is on it for as long as it is sent.
 * - STATE_BUTTONS: on for as long as the player stays so, by one press of a key (crouch and prone toggle by default, aiming does on a phone): only a change is a hand.
 * - OPTION_BUTTONS: the page sends it by itself for as long as an option is on; it says nothing about anybody being there.
 */
export const PRESS_BUTTONS = BUTTON_DODGE | BUTTON_LEAN_LEFT | BUTTON_LEAN_RIGHT | BUTTON_USE_HOLD | BUTTON_JUMP | BUTTON_FIRE | BUTTON_RELOAD | BUTTON_USE | BUTTON_ALT | BUTTON_THROW | BUTTON_SPRINT | BUTTON_RESPAWN | BUTTON_MELEE;
export const STATE_BUTTONS = BUTTON_CROUCH | BUTTON_PRONE | BUTTON_ZOOM;
export const OPTION_BUTTONS = BUTTON_LIGHT_OFF | BUTTON_AUTO_RELOAD | BUTTON_THIRD_PERSON | BUTTON_STEER_LOOK | BUTTON_SHOULDER_LEFT | BUTTON_SHOULDER_CUT | BUTTON_CAMERA_ROOM;
/** Every button a host takes (sanitizeInput masks the rest off). */
export const ALL_BUTTONS = PRESS_BUTTONS | STATE_BUTTONS | OPTION_BUTTONS;

/** One tick of player intent. Humans and Player Bots produce exactly the same structure. */
export interface PlayerInput {
  seq: number;
  /** -1..1 forward/back. */
  forward: number;
  /** -1..1 strafe right/left. */
  right: number;
  yaw: number;
  pitch: number;
  buttons: number;
  /** Weapon code (see weaponCode) the player wants held (0 = keep current). */
  weapon?: number;
  /** Server tick the player was looking at when this input was made (lag compensation). */
  viewTick?: number;
  /**
   * The life whose facing this player's view has taken (PrivateState `lf`, echoed back): the match takes this input's
   * yaw and pitch only once it names the current life, so inputs made before the view saw a respawn or MapMaker's
   * Play from here don't turn the new life back to the old facing (Match.applyInputs). Absent (bots, older clients):
   * the facing is taken as before. -1: no life seen yet.
   */
  lf?: number;
  /**
   * The fire mode wanted for the held weapon (index into its `fireModes`, sim/fireModes.ts), sent with every input
   * while a weapon with modes is held; absent: keep the mode it has. Older hosts ignore it (the first mode).
   * Dual wielding: with a pair of the held weapon, 1 puts the second gun away (one gun, with its sights) and
   * anything else brings it back; sent while you hold a pair.
   */
  fireMode?: number;
  /** A quick message (1-QUICK_MESSAGES.length) or emote (EMOTE_DANCE) sent with this input. */
  say?: number;
  /** Fort Wars Builder: the piece picked (FORT_PIECE_KINDS index) plus quarter turns × 16. */
  build?: number;
  /**
   * Recoil counter (radians, pitch and yaw): how much of this input's mouse
   * movement pulled against the weapon's recoil. The client doesn't move its
   * view by that amount; the server takes it off the recoil offset instead
   * (gunplay.ts counterRecoil), so the aim never overshoots on recovery.
   */
  rc?: [number, number];
  /**
   * Whether a hand turned the view (or wrote in the chat), by the page's own word, for the idle and away rules (Match.noteActivity): 1 when one
   * did, at most once a second; 0 once a second while none does (client game/handSign.ts). The view alone doesn't say:
   * aim assist, the car somebody sits in and a new life turn it too. Whoever watches (a spectator, or the dead: kill cam,
   * follow or free camera) sends 1 with every input in which they turned, moved the free camera or picked whom to watch.
   * Absent for seconds (an older page): the host goes by the view. Older hosts take the 1 and pass over the 0.
   */
  sp?: 0 | 1;
}

/**
 * Quick messages players can send (QUICK_MESSAGE_KEYS while the quick-message menu is open, or the quick-chat wheel):
 * `PlayerInput.say` is the index + 1. New lines go on the end (older hosts drop numbers past their own list).
 */
export const QUICK_MESSAGES = ['Follow me!', 'Need backup!', 'Enemy spotted!', 'On my way!', 'Thanks!', 'Nice shot!', 'Hold here!', 'Need ammo!', 'Defend A!', 'Defend B!', 'Fall back!', 'Sorry!'] as const;
/** The quick-message menu's keys, in QUICK_MESSAGES order (key codes; shown as 1-9, 0, - and =). */
export const QUICK_MESSAGE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'] as const;
/** QUICK_MESSAGES numbers that are also orders to your team's bots. */
export const SAY_FOLLOW = 1;
export const SAY_HOLD = 7;
/** `say` value for a ping: marks what you're aiming at for your team (an enemy in your sights, else an item at the spot, else the spot). */
export const PING = 101;
/**
 * The ping wheel's callouts (owner's request, 2026-11-29; client game/session.ts updatePingWheel): `say` is
 * PING_KIND_BASE + the kind's index. Older hosts ignore them (not a quick message, not PING).
 */
export const PING_KINDS = ['enemy', 'go', 'danger', 'item', 'defend'] as const;
export type PingKind = (typeof PING_KINDS)[number];
export const PING_KIND_BASE = 102;
/** The ping kind a `say` value asks for: null for PING itself (the plain mark), undefined for anything else. */
export function pingKindOf(say: number | undefined): PingKind | null | undefined {
  if (say === PING) return null;
  if (say === undefined || say < PING_KIND_BASE || say >= PING_KIND_BASE + PING_KINDS.length) return undefined;
  return PING_KINDS[say - PING_KIND_BASE];
}
/** `say` value for the dance emote. */
export const EMOTE_DANCE = 100;
/** `PlayerInput.say` values: pick card 0-2 of a streak pick, or spend a reroll token (below the class screen's 200; sim/roulette.ts). */
export const ROULETTE_SAY_PICK = 180;
export const ROULETTE_SAY_REROLL = 185;
/** `PlayerInput.say` values from CLASS_SAY_BASE pick a class (CLASS_IDS order): the class screen sends them (sim/classes.ts). */
export const CLASS_SAY_BASE = 200;
