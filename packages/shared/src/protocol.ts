import type { MapDocument } from './map/schema.ts';
import type { PingKind, PlayerInput } from './sim/movement.ts';
import type { BotSet } from './sim/botSet.ts';
import type { RotationEntry, RotationState } from './sim/rotation.ts';
import type { GameMode, MatchRules } from './sim/rules.ts';
import type { MatchCheckpoint } from './net/handoff.ts';
import type { RoulettePrivate } from './sim/roulette.ts';
import type { MatchAward } from './sim/awards.ts';
import type { VoteState } from './sim/mapVote.ts';

/**
 * Wire protocol, version 1. JSON over WebSocket for Phase 0; the message shapes
 * are kept compact so a binary encoding can replace JSON after measurement
 * without changing gameplay code.
 */
/** 5 (performance round 4): NPC actor IDs from 1000 (they were from 100), so a dedicated host's 128 player slots don't run into them. */
/** The death recap (the `recap` event) covers the damage taken this long before going down (s). */
export const RECAP_SECONDS = 10;
/** The respawn key does nothing until this many seconds after an enemy's last hit: it doesn't take their kill from them. */
export const RESPAWN_KEY_CALM_SECONDS = 5;

/** What broke a tie at the end of a match (round_end `why`): CTF after overtime, flag time then kills. */
export type RoundWinWhy = 'flag' | 'kills';

export const PROTOCOL_VERSION = 5;

/**
 * The reason a host gives a connection it retires because the same browser (or account) joined again from another
 * tab or window: sent as the `reject`, and as the close reason. Final for that tab: it goes back to the menu and says
 * so (client rejoinPolicy.ts), so two tabs never trade the place back and forth.
 */
export const REPLACED_REASON = 'replaced by a new connection';

/**
 * Map formats a guest reads (GPT audit MV01/MV02; owner, 2026-12-15; docs/ADMISSION_COMPATIBILITY.md). A guest's
 * `hello` says the newest map format its build reads (`mf`: its MAP_FORMAT_VERSION). A build that sends no `mf` is
 * older than the one that introduced it, so it reads this format at most.
 */
export const MF_INTRODUCED = 78;
/** The close code (and `reject`) for a guest that can't read the map the host plays. */
export const MAP_FORMAT_CLOSE = 4013;

/**
 * Whether a guest can read the map format a host sends (`sent`: the welcome's `map.formatVersion`), by its hello's
 * `mf`. Null: let it in. Else the refusal's reason, given before the guest takes a place or displaces anyone. A guest
 * with no `mf` (an older build) is refused only when the host sends a format above MF_INTRODUCED, which it surely
 * can't read; at or below, it may read it (as before, it checks the map itself).
 */
export function mapFormatRefusal(sent: number, mf: number | undefined): string | null {
  const reads = mf ?? (sent > MF_INTRODUCED ? MF_INTRODUCED : undefined);
  if (reads === undefined || reads >= sent) return null;
  // One sentence, as the pages' own lines for the same case (client rejoinPolicy.ts leaveMessage, the lobby's tip);
  // an older build shows it as it comes, after "Disconnected: " (MV-WORDING, 2026-12-21).
  return `This game runs a newer map format (v${sent}; yours reads up to v${reads}). Reload the page to update, or pick another game.`;
}

export type Tuple3 = [number, number, number];

export type ClientMessage =
  /** `admin`: a dedicated server's ADMIN_TOKEN (?admin=… in the page address): this player may run the match (HostCommand). */
  /**
   * `pk`: a random key per browser ("p_…", kept in its storage): not proof of anything, only what a guest
   * ban can hold on to. `ticket`: the hub's signed account ticket for this join code (signed-in players;
   * server/src/tickets.ts), so a host knows the account without seeing the player's sign-in token.
   */
  /** `party`: the party tag this player came with (net/party.ts: from the invite link they followed, or their own). */
  /**
   * `op`: the optic this player picked for each gun that may carry more than one (weapon ID → optic kind, only those
   * not the gun's default; sim/opticChoice.ts, docs/MULTIPLAYER_PROTOCOL.md section 27). Older hosts ignore it.
   */
  | { t: 'hello'; protocol: number; name: string; look?: string; admin?: string; pk?: string; ticket?: string; party?: string; rx?: number; op?: Record<string, string>; /** What of the picks has no room in `op`: the shared reader (net/clientMessages.ts) joins it to that; older hosts ignore it. */ op2?: Record<string, string>; /** Your emblem (content/emblems.ts) and title (content/titles.ts): Phase 2 of player profiles; older hosts ignore them. */ em?: string; tt?: string; /** The newest map format this build reads (MV01): a host refuses a guest that can't read its map before it takes a place (mapFormatRefusal). Older hosts ignore it. */ mf?: number; /** Host handoff: what this client reads in a checkpoint (net/handoff.ts CHECKPOINT_READS), so the host prefers a successor that keeps it all. Older hosts ignore it. */ hv?: number }
  /**
   * The player changed their optic choices mid-match (pause menu → Settings → Optic): the whole list, as `hello`'s
   * `op` (empty: every gun its default). The host keeps it and sends the roster again. Older hosts ignore it.
   */
  | { t: 'optics'; op: Record<string, string>; op2?: Record<string, string> }
  /** Between matches: this player's vote for the next map (index into the open vote's options; sim/mapVote.ts). Older hosts ignore it. */
  | { t: 'vote'; i: number }
  | { t: 'input'; inputs: PlayerInput[] }
  /** `rtt`: the sender's measured round trip (ms), shown on everyone's scoreboard. */
  | { t: 'ping'; id: number; ct: number; rtt?: number }
  /** The client has loaded the map, everyone's characters and the weapons: it can start. */
  | { t: 'ready' }
  /** Log in as the dedicated server's admin mid-match (pause menu → Server admin). */
  | { t: 'admin'; token: string }
  /** Run the match: only the host (offline, Host game) or a dedicated server's admin; anyone else gets an error. */
  | { t: 'host'; cmd: HostCommand }
  /** Host handoff: the friend the host asked to stand by has opened `code`, where it would host the match if the host went. */
  | { t: 'standby'; code: string }
  /**
   * Spectate by choice (`on`), or join play again (off): hosts whose welcome said `spectate` act on it;
   * others ignore it. The roster marks spectators (`sp`).
   */
  | { t: 'spectate'; on: boolean }
  /**
   * Switch team (Match.switchTeam): to team `i` (an index into the match's teams; absent: the next one round; -1
   * cancels a waiting switch) at the sender's next spawn. Hosts whose welcome said `ts` act on it; others ignore it.
   * The host answers with a `msg` event for the sender, and their private state's `tm` while the switch waits.
   */
  | { t: 'team'; i?: number }
  /**
   * A line of text chat (net/chat.ts; docs/MULTIPLAYER_PROTOCOL.md section 29): `tm` for the sender's team only.
   * Hosts whose welcome said `ch` clean it, rate-limit it, mask the filter's words and pass it on as a `chat`
   * message; others ignore it.
   */
  | { t: 'chat'; x: string; tm?: 1 };

/** Bot skills and styles a host can switch to mid-match. */
export const HOST_BOT_SKILLS = ['easy', 'normal', 'hard'] as const;
export const HOST_BOT_STYLES = ['mixed', 'arena', 'tactical'] as const;

/**
 * What whoever runs the match can do mid-match (pause menu → Match):
 * `bots` sets the players (free-for-all and co-op: everyone, you included;
 * team modes: per team), bot skill and style, live; `map` travels to another
 * map (servers and Host game: a map of our suite, by ID) in `mode`
 * (default: the current one, else the map's own); `restart` starts the match
 * over; `end` ends it now, to the scoreboard; `rotation` sets the map
 * rotation (the maps played in turn after each match; sim/rotation.ts) or
 * turns its shuffle on or off; `skip` goes on to the rotation's next map now.
 * Hosts that don't know `rotation` and `skip` ignore them (their HostState
 * has no `rotation`, so the pause menu doesn't offer it).
 */
export type HostCommand =
  /**
   * `teamSizes`: every team's own size (uneven teams); `teamSize`: every team the same size. `botSet`: the
   * host's own bots (sim/botSet.ts: names, looks, skills, styles, teams, squads; null: random bots again),
   * swapped in a bot at a time. Hosts that don't know `botSet` ignore it (their HostState has none). `cast`: which
   * looks random bots wear, and so their names (content/botNames.ts: groups and/or name themes; empty: all; null:
   * the map's own); random bots out of it change at once. Hosts that don't know it ignore it (no HostState.cast).
   */
  | { c: 'bots'; fill?: number; teamSize?: number; teamSizes?: number[]; skill?: (typeof HOST_BOT_SKILLS)[number]; style?: (typeof HOST_BOT_STYLES)[number]; botSet?: BotSet | null; cast?: string[] | null }
  /** Rules that take effect when the match restarts (Restart match applies them). */
  | { c: 'rules'; rules: HostRulesPatch }
  | { c: 'map'; map: string; mode?: GameMode }
  | { c: 'restart' }
  | { c: 'end' }
  /** Remove a player (not a bot) from the match; they may rejoin. */
  | { c: 'kick'; slot: number; reason?: string }
  /** Remove a player and keep them out: their account when signed in, else their browser key and address (weak). `minutes`: 0 or absent, for good. */
  | { c: 'ban'; slot: number; minutes?: number; reason?: string }
  /**
   * The whole list (each map of our suite, in a mode it plays; at most ROTATION_MAX), and/or shuffle, and/or `vote`:
   * everyone votes on the next map at the end of a match (sim/mapVote.ts; on by default), or plain rotation (off).
   * Hosts that don't know `vote` ignore it (their RotationState has no `vote`).
   */
  | { c: 'rotation'; entries?: RotationEntry[]; shuffle?: boolean; vote?: boolean }
  | { c: 'skip' };

/** Commands about one player (kick, ban): the host's connections handle them, not the match. */
export type PlayerCommand = Extract<HostCommand, { c: 'kick' | 'ban' }>;
/** The map rotation's commands: whoever hosts keeps the rotation (it outlives each match). */
export type RotationCommand = Extract<HostCommand, { c: 'rotation' | 'skip' }>;
/** Commands the match itself runs (HostControl). */
export type MatchCommand = Exclude<HostCommand, { c: 'map' } | PlayerCommand | RotationCommand>;

/** Rules a host can change mid-match; they wait for the next restart (all but mixPickups, dropWeapons and weaponSet, which apply at once). */
export interface HostRulesPatch {
  scoreLimit?: number;
  timeLimitSeconds?: number;
  friendlyFire?: 'off' | 'half' | 'on';
  respawnDelayTicks?: number;
  /** Mix up weapon pickups (MatchRules.mixPickups): takes effect at once, not at the restart. */
  mixPickups?: boolean;
  /** Drop weapon on death (MatchRules.dropWeapons): takes effect at once (off clears the drops lying about). */
  dropWeapons?: boolean;
  /** Breakthrough (MatchRules): reinforcements per attacker, each sector's seconds, a second round with the sides swapped. */
  breakthroughPool?: number;
  breakthroughSectorSeconds?: number;
  breakthroughSwap?: boolean;
  /**
   * The weapon set (MatchRules.weaponSet; sim/weaponSets.ts), null for the map's default: takes effect at once (the
   * pickups roll within it now, everyone's next life spawns with its loadout). Hosts that don't know it ignore it
   * (their HostState.rules has no weaponSet, so the pause menu offers none).
   */
  weaponSet?: string | null;
  /**
   * The weather (MatchRules.weather; map/weather.ts WEATHER_CHOICES), null for the map's own: plays from the next
   * match (the weather is fixed while one plays). Hosts that don't know it ignore it (their HostState.rules has no
   * weather, so the pause menu offers none).
   */
  weather?: string | null;
  /**
   * The day cycle (MatchRules.dayCycle; map/dayCycle.ts): 0 off, else minutes a whole day; null for the map's own. Plays
   * from the next match. Hosts that don't know it ignore it (their HostState.rules has none: the pause menu offers none).
   */
  dayCycle?: number | null;
}

/** The match's host settings, for the pause menu of whoever runs it. */
export interface HostState {
  /** Team modes: every team's size, name and colour, in team order (empty otherwise). */
  sizes?: number[];
  teamNames?: string[];
  teamColors?: string[];
  /** The restart-only rules as they play now, and any change waiting for the restart. */
  rules?: Required<HostRulesPatch>;
  pending?: HostRulesPatch;
  /** Players to keep, bots included (team modes: teams × teamSize). */
  fill: number;
  /** Team modes: players per team (the largest team, when they differ); null otherwise. */
  teamSize: number | null;
  /** Teams in play (0 outside team modes). */
  teams: number;
  /** Most players the match can hold. */
  max: number;
  skill: (typeof HOST_BOT_SKILLS)[number];
  style: (typeof HOST_BOT_STYLES)[number];
  /** The current map (ID) and mode. */
  map: string;
  mode: GameMode;
  /** The map rotation (hosts that have one; absent from older ones). */
  rotation?: RotationState;
  /** The host's bot set (null: random bots). Absent from older hosts: the pause menu then offers no Bots… window. */
  botSet?: BotSet | null;
  /** The set in play is the map's own (MapDocument.bots), not one the host chose: a map change doesn't carry it on. */
  mapBots?: boolean;
  /** Bot characters the host chose (null: the map's own, `mapCast`). Absent from older hosts: the pause menu then offers none. */
  cast?: string[] | null;
  /** The map's own bot characters (empty: all). */
  mapCast?: string[];
  /** The map's own default weapon set (MapDocument.weaponSet; standard when it names none). */
  mapWeaponSet?: string;
  /** The map's own weather, in a few words (map/weather.ts weatherLabel). */
  mapWeather?: string;
  /** The map's own day cycle (minutes a whole day, 0: off; map/dayCycle.ts mapDayCycle). */
  mapDayCycle?: number;
}

export interface PlayerSnapshot {
  /** Slot index, 0..MAX_PLAYER_SLOTS-1. */
  s: number;
  p: Tuple3;
  vy: number;
  g: 0 | 1;
  yaw: number;
  pitch: number;
  hp: number;
  /** Armor points. */
  ar: number;
  alive: 0 | 1;
  /** Held weapon code (see weaponCode; for third-person models and HUD). */
  w: number;
  /** Active powerups (POWERUP_*_BIT): speed, damage, overdrive, rapid, vampire, regen, moon, bottomless. Phantom isn't here (it would give you away): FX_PHANTOM. */
  pu: number;
  /** Knockback / slide velocity (m/s), when non-zero. */
  vx?: number;
  vz?: number;
  /** Status effects (STATUS_* bits), when any. */
  fx?: number;
  /** Bot AI state for the debug overlay; absent for humans. */
  st?: string;
  /** Crouching (1) or prone (2); absent when standing. */
  sn?: 1 | 2;
  /** Dancing (emote). */
  em?: 1;
  /** Sprinting this tick. */
  sr?: 1;
  /** Classes: the player's class (index into CLASS_IDS). */
  cl?: number;
  /** Under an open canopy: parachute (1) or glider (2). */
  ch?: 1 | 2;
  /** The parachute's automatic opener is armed (jumped out of the plane or a flyer). */
  dr?: 1;
  /** Riding a zipline: [line (index in mapZiplines), metres along it from its start, signed speed along it (m/s, + toward its end)]. */
  zl?: [number, number, number];
  /**
   * Aiming through a magnified optic (a 2-3x optic or a sniper scope: content/optics.json kinds with `mag`): the
   * scope picture is up (sim/match.ts `scopeUp`). Absent otherwise, and from hosts older than the field. Others see
   * a sniper scope's glint by it (GUNPLAY_SPEC section 15).
   */
  zm?: 1;
  /**
   * Dual wielding: a pair is drawn, a gun in each hand (the weapon in hand has its second gun and it is out;
   * sim/match.ts `pairDrawn`). Absent otherwise, and from hosts older than the field (docs/MULTIPLAYER_PROTOCOL.md
   * section 24).
   */
  dw?: 1;
  /**
   * Sliding (sprint, then crouch: sim/moves.ts SLIDE): drawn as a slide. Absent otherwise, and from hosts older than the
   * field (docs/MULTIPLAYER_PROTOCOL.md section 26).
   */
  sd?: 1;
  /**
   * Leaning (peek), in steps: -10 full left .. 10 full right (sim/moves.ts LEAN.steps); absent upright. The head, gun and
   * hit shapes are out to that side (section 26).
   */
  ln?: number;
  /**
   * A dodge under way (sim/moves.ts DODGE, ROLL): [1 a dodge-step or 2 a combat roll, ticks into it]. Drawn as the step
   * or the roll, the way the body moves. Absent otherwise, and from older hosts (docs/MULTIPLAYER_PROTOCOL.md section 27).
   */
  dg?: [number, number];
  /**
   * A shield on the left arm beside the blade in hand (sim/offhand.ts sideShield): its weapon code. Drawn there and
   * guarding. Absent otherwise (a shield in hand by itself is `w`), and from older hosts (docs/MULTIPLAYER_PROTOCOL.md
   * section 30).
   */
  oh?: number;
  /**
   * The shield on their off arm (in hand, or `oh`) raised in front (the second trigger: docs/GUNPLAY_SPEC.md, "Shields
   * that block"): drawn up over the chest and face, where its hit shape is. Absent otherwise, and from older hosts
   * (docs/MULTIPLAYER_PROTOCOL.md section 32).
   */
  sb?: 1;
  /**
   * The worn shield's health left (on the off arm, in hand or `oh`), in whole percent 0..99 (docs/GUNPLAY_SPEC.md,
   * "Shields wear down and break"): drawn dented and cracked under 50, splintered under 20, and as the holder's bar.
   * Absent while it is whole, without one, and from older hosts (docs/MULTIPLAYER_PROTOCOL.md section 34).
   */
  sw?: number;
  /**
   * A gun with a wind-up or charge sound (WeaponView `wind`: the Hyper Lumen's charge, the Repulsion Cannon's wind-up)
   * winding: how far, in whole percent 1..100, so everyone near hears it. Absent otherwise, and from older hosts
   * (docs/MULTIPLAYER_PROTOCOL.md section 38).
   */
  wu?: number;
}

/** State only the owning player receives: inventory and timers for HUD and prediction. */
export interface PrivateState {
  /**
   * This life's start (the tick it spawned, or MapMaker's Play from here turned it): the view echoes it back in its
   * inputs (PlayerInput `lf`) once it has taken this life's facing. Older clients ignore it.
   */
  lf?: number;
  /** Owned weapons as [weapon code, magazine, reserve, second-trigger rounds, heat % (heat weapons; 100+ = overheated)]. */
  inv: [number, number, number, number, number?][];
  /** Switch team: the team (index) this player moves to at their next spawn, while that waits. */
  tm?: number;
  /** Movement multiplier from status effects (slow, chill, frozen) ×1000, when not 1000. */
  ms?: number;
  /**
   * Seated in a mount: [map entity index, seat, heat % of the gun you fire, and its rounds aboard when limited
   * (SeatDef.ammo: the Tank's shells)]. A driver working an empty gunner seat's gun (driverFires) gets that gun's.
   */
  mo?: [number, number, number] | [number, number, number, number];
  /**
   * Driving a rigid vehicle (sim/wheelPhysics.ts): its whole state, to predict it from (rigidWire: [mount index,
   * position, orientation, velocity, spin, steering, tipped, righting, air ticks, flags, take-off controls, hull solver]).
   * Older clients ignore it.
   */
  vp?: number[];
  /** Carried grenades or mines as [index into THROWABLES, count]; absent = none. */
  gr?: [number, number];
  /** A hold to use in progress (sim/holdUse.ts): [kind (HOLD_KINDS index), ticks held, ticks it takes]. */
  hu?: [number, number, number];
  /** Ticks left on reload / weapon raise (0 = ready). */
  rl: number;
  rs: number;
  /** The reload in progress: [kind (RELOAD_KINDS index), inputs into it, total, stage reached], for prediction. */
  rd?: [number, number, number, number];
  /** Weapon codes with a magazine in but no round chambered (an empty reload stopped early). */
  uc?: number[];
  /**
   * Dual wielding: the second guns you hold, as [weapon code, magazine, flags] in code order (the reserve is the
   * weapon's one, in `inv`). Flags (left out when 0): 1 its magazine is in but no round chambered, 2 it is put away
   * (one gun in hand). Absent without a second gun.
   */
  ow?: [number, number, number?][];
  /** The second gun's reload, as `rl` and `rd` are the first's (absent when it isn't reloading). A run at 0 inputs beside a first-gun reload under way is waiting its turn. */
  rl2?: number;
  rd2?: [number, number, number, number];
  /**
   * Damage you dealt lately (the HUD's optional damage numbers): [tick, amount, flags, x, y, z], one entry per target
   * per tick (a shotgun shell's pellets summed), the last few snapshots' worth (the client shows each tick once).
   * Flags: 1 a head hit, 2 armour took part of it, 4 it killed, 8 a target (a board, crate or barrel), not a body.
   */
  dd?: [number, number, number, number, number, number][];
  /** Remaining inputs of speed / damage boost. */
  sp: number;
  dm: number;
  /** Remaining inputs of the other power-ups, in sim/powerups.ts EXTRA_POWERUPS order; absent when none runs. */
  px?: number[];
  /**
   * Lifted by a Gravity Inverter: [ticks gone, its ticks in all, its height in dm] (MoveEnv `float`; client prediction
   * floats the same and counts it on); absent when not floating.
   */
  fl?: [number, number, number];
  /** Jetpack fuel units (see JET); absent without a jetpack. */
  jp?: number;
  /** Air used up under water, in ticks (sim/liquids.ts stepBreath); absent with your lungs full. Older clients ignore it. */
  br?: number;
  /** Carrying a glider (canopies open as gliders). */
  gl?: 1;
  /** Your body's own movement (size class and character stats): [speed, jump, stamina] ×1000, when any is not 1000. */
  bs?: [number, number, number];
  /** Seconds of UAV sweep left for your side (enemies on the minimap). */
  uv?: number;
  /** Seconds your minimap stays jammed by an enemy Counter-UAV. */
  jm?: number;
  /** An enemy's EMP has your minimap, hit markers and ammo count: the tick they come back. Older clients ignore it. */
  eu?: number;
  /** The vehicle or turret you sit in is off, stopped by an EMP: the last tick it stands still, to predict it by. Older clients ignore it. */
  eo?: number;
  /** Seconds until the respawn key works again (an enemy hit you: RESPAWN_KEY_CALM_SECONDS), while it doesn't. Older clients ignore it. */
  rw?: number;
  /** Your kill streak (kills since you last died), when above zero. */
  ks?: number;
  /** Stamina for sprinting, when not full: [stamina ×1000, rest ticks, winded 0/1]. */
  sta?: [number, number, number];
  /**
   * A slide under way and the stamina moves' cooldown, when either is: [ticks into the slide (0: none), cooldown ticks
   * left], and with a dodge-step or roll under way two more: [.., ticks into it, 1 a roll / 0 a step] (sim/moves.ts).
   */
  mv?: [number, number] | [number, number, number, number];
  /**
   * Classes: [class (index into CLASS_IDS), class asked for at the next spawn, ability 0-100 (charge, energy
   * or readiness), ability active 0/1, air jumps used + 4 while jump is held (for predicting double jumps)].
   */
  cl?: [number, number, number, number, number];
  /** Disc Arena: the power disc you hold (index into DISC_POWERS) and throws left. */
  dp?: [number, number];
  /** Roulette: your next card, tokens, a streak pick on offer, this life's roll (sim/roulette.ts RoulettePrivate). */
  rp?: RoulettePrivate;
  /**
   * Noticed cue (bots/notice.ts; docs/BOTS.md "Noticing"): enemy bots whose notice meter on you is filling, as [bot slot,
   * level in tenths 1-9], the fullest two (absent: none). Older clients ignore it.
   */
  nb?: [number, number][];
}

export const STATUS_BURN = 1;
export const STATUS_POISON = 2;
export const STATUS_SLOW = 4;
export const STATUS_FROZEN = 8;
export const STATUS_CHILL = 16;
/** Not statuses, but carried in the same bits for drawing: jetpack firing, swimming. */
export const FX_JET = 32;
export const FX_SWIM = 64;
/** Classes: cloaked (drawn nearly invisible to enemies). */
export const FX_CLOAK = 128;
/** Classes: overcharged (can't be hurt for a few seconds). */
export const FX_OVERCHARGE = 256;
/** Roulette: under spawn protection (a soft shimmer), and playing a jackpot roll (a steady glow). */
export const FX_PROTECTED = 512;
export const FX_JACKPOT = 1024;
/** Phantom power-up: a shimmer to enemies, until firing shows you for a moment (sim/powerups.ts). */
export const FX_PHANTOM = 2048;

/**
 * A turret, sentry or vehicle: [map entity index, x, y, z, yaw, aim yaw, aim
 * pitch, health %, state bits (MOUNT_FLAG_ALIVE, MOUNT_FLAG_WRECK,
 * MOUNT_FLAG_BURNING, an arc sentry's MOUNT_FLAG_CHARGING and MOUNT_FLAG_ARC, MOUNT_FLAG_OFF: stopped by an EMP; 0 = gone), ...occupant slot per seat (-1 = empty),
 * then, for a mount with MountDef.resupply (the Supply Buggy), its resupplies left]. A
 * sentry a player built (Classes) has index BUILT_MOUNT_BASE + their slot.
 */
export type MountSnapshot = number[];
/**
 * Deployed cover: [id, x, y (ground), z, yaw, health %, kind, planter]. `kind` absent: sandbags; else a weapon's code. With
 * a `planter`, the weapon planted (a `deploy` weapon, the Riot Shield: docs/GUNPLAY_SPEC.md, "A planted shield"), drawn
 * and sized as its `deploy`; `planter` is the slot that planted it (only they take it back). Without one, what the
 * weapon shot (the Barrier Foam Cannon's wall, sized as its projectile's `cover`): nobody's to take, so nobody is named
 * (a page from before the cannon would offer it with Use otherwise).
 */
export type CoverSnapshot = [number, number, number, number, number, number] | [number, number, number, number, number, number, number] | [number, number, number, number, number, number, number, number];
/** A freeze blast's block of ice (sim/match.ts IceBlock): [id, the slot it holds, x, y (ground), z, half width, half height]. */
export type IceSnapshot = [number, number, number, number, number, number, number];

/** A ground hazard or field: [index into ZONE_KINDS, x, y, z, radius, seconds left]. */
/** [kind (ZONE_KINDS), x, y, z, radius, seconds left, its maker (zoneMakerCode: a weapon's code, a throwable's -(code + 1), 0 none; sound pass 2)]. */
export type ZoneSnapshot = [number, number, number, number, number, number, number?];

export const POWERUP_SPEED_BIT = 1;
export const POWERUP_DAMAGE_BIT = 2;
export const POWERUP_OVERDRIVE_BIT = 4;
export const POWERUP_RAPID_BIT = 8;
export const POWERUP_VAMPIRE_BIT = 16;
export const POWERUP_REGEN_BIT = 32;
export const POWERUP_MOON_BIT = 64;
export const POWERUP_BOTTOMLESS_BIT = 128;

export type GameEvent =
  /** One trigger pull: `to`/`hit` hold one entry per pellet (one for most weapons). */
  | {
      e: 'shot'; s: number; w: string; from: Tuple3; to: Tuple3[]; hit: (number | null)[]; /** Body zone per hit (0 body, 1 head, 2 legs, 3 arms), parallel to `hit`. */ z?: number[]; /** Second trigger. */ alt?: 1; /** Dual wielding: the second gun of a pair fired it. */ off?: 1;
      /** Ballistic bullets: muzzle speed (m/s) and gravity (m/s²) they fly with, for client tracers. */ v?: number; g?: number;
      /** Pellet indices still in flight (their `to` is where they were when this was sent; an `impact` event follows). */ fl?: number[];
      /** A hit landed on armor. */ ar?: 1;
      /** Surfaces rounds went through or glanced off (drawn as impacts). */ pn?: Tuple3[];
      /** A person's shot: the input that fired it (its seq), so their own page pairs it with the round it drew. */ q?: number;
      /** A charge weapon's shot (the Hyper Lumen): how full the charge was, 0-1 (older clients ignore it). */ c?: number;
    }
  /**
   * A cone of force went off (the Repulsion Cannon; Match.coneBlast): from the shooter's eye `from`, along `d` (a unit
   * vector), `r` m long. Clients draw its ripple and push bodies lying in it (older clients ignore it).
   */
  | { e: 'wave'; s: number; from: Tuple3; d: Tuple3; r: number }
  /**
   * A Gravity Inverter went off (Match.lift) at `p`: the players `t` float up for `n` ticks to about `h` m; `pop`: shot,
   * it broke and lifted no one. Clients draw its pulse and the floaters' glow (older clients ignore it).
   */
  | { e: 'float'; s: number; p: Tuple3; t: number[]; n: number; h: number; pop?: 1 }
  /**
   * An EMP burst at `p`, `r` m wide (Match.pulse): the mounts (`m`, their index) and the mines (`n`, their id) it caught.
   * It doesn't name the players caught: that would show the shooter's side where they are (older clients ignore it).
   */
  | { e: 'emp'; s: number; p: Tuple3; r: number; m: number[]; n: number[] }
  /**
   * A Rewind Mine at `p` was stepped on (Match.sendBack): `t`, each one sent back 3 s, from where to where; `none`: those
   * on it who had no free place to go back to, for whom nothing changed. `pop`: shot, it broke and sent no one back.
   * Clients draw its trail and cue, and cut to the new place (older clients ignore it).
   */
  | { e: 'rewind'; s: number; p: Tuple3; t: [slot: number, from: Tuple3, to: Tuple3][]; none?: number[]; pop?: 1 }
  /** A bullet that was in flight landed: on a player (`hit`), a surface, or nowhere (`gone`, out of range). */
  // (`s` -1: its shooter has left the match since firing it; the round lands for nobody. docs/GAME_MODES.md, "A round in flight is its shooter's".)
  | { e: 'impact'; s: number; w: string; from: Tuple3; to: Tuple3; hit: number | null; z?: number; ar?: 1; pn?: Tuple3[]; gone?: 1; /** A person's round: the input that fired it. */ q?: number }
  /**
   * A projectile with no blast of its own landed (sim/match.ts landEvent): on a player (`hit`) or a surface, flying from
   * `from` to `to`; `v` its look (PROJECTILE_VISUALS index), `b` a bounce it flies on from (a nail, a shard, a disc).
   * Drawn as its impact (the Blaster X-42's energy splash and scorch, a nail's sparks, an arrow's splinters) with the
   * weapon's Impact sound.
   */
  // (`s` -1 on `land`, `bounce`, `float`, `rewind`, `knock` and a projectile's `explode`: its shooter has left the match or changed team since; it lands for nobody. docs/GAME_MODES.md, "A round in flight is its shooter's".)
  // (`z`, where somebody was hurt by it: 0 the body, 4 a raised shield's face; absent: a wall, a heal, a frost, your own on you. `ar`: on armour, as a
  // round's. `n`: the tick it left the gun, the same for every shard of one blast. The shooter's marker and hit sound, 2027-01-02.)
  | { e: 'land'; s: number; w: string; v: number; from: Tuple3; to: Tuple3; hit: number | null; b?: 1; z?: 0 | 4; ar?: 1; n?: number }
  /** A thrown or launched projectile knocked on a surface at `p` and bounced on (not a disc), `n` m/s into it (sound pass 2: its bounce sound by surface). */
  | { e: 'bounce'; s: number; w: string; p: Tuple3; n: number }
  /**
   * Lightning through `pts` (from the first): a gun's chain (from the muzzle on), an electric fence (`s` -1), an arc
   * sentry's arc (`m`: its mount index), or a lightning bolt's leap (`b`: the Stormvolt's; from where the bolt struck,
   * not from the muzzle).
   */
  | { e: 'arc'; s: number; pts: Tuple3[]; m?: number; b?: 1 }
  /** Someone got into a seat (seat ≥ 0) or out of one (seat -1); `m` is the mount's map entity index. */
  | { e: 'mount'; s: number; m: number; seat: number }
  /** Someone threw a grenade or mine. */
  | { e: 'throw'; s: number }
  /** `s` planted their shield as cover `c` (`on` 1), or took it back (`on` 0: it goes without breaking). */
  | { e: 'plant'; s: number; c: number; on: 0 | 1 }
  /**
   * `s`'s worn shield (weapon code `w`) wore past a stage (docs/GUNPLAY_SPEC.md, "Shields wear down and break"): `k` 1
   * cracked (under half), 2 splintered (under a fifth), 3 broke (it is gone: debris at `p`, the shield's middle, flying
   * along `d`, the way the hit that broke it went).
   */
  | { e: 'shield'; s: number; w: number; k: 1 | 2 | 3; p: Tuple3; d?: Tuple3 }
  | { e: 'melee'; s: number; hit: number | null; /** Unarmed: 1 punch, 2 kick. */ u?: 1 | 2; /** The strike met the face of the target's shield (docs/GUNPLAY_SPEC.md, "Shields that block"). */ bl?: 1 }
  /** `m`: a mount (map entity index) blowing up, drawn as a bigger, layered vehicle explosion. `w`: what blew (a weapon id, `core.barrel`, `core.trap_<type>`, `core.bomb`), for its look (content/vfx.json map.explosions). */
  | { e: 'explode'; s: number; p: Tuple3; r: number; m?: number; w?: string }
  /** A freeze blast froze `s` in a block of ice at `p` (`on` 1), or the block went (`on` 0: melted, or `x` shattered). */
  | { e: 'ice'; s: number; p: Tuple3; on: 0 | 1; x?: 1 }
  /** A Harpoon Bolter's harpoon reels `t` toward `s` (`on` 1: its rope drawn between them), or the reel ended (`on` 0; `x`: the line broke). Older clients ignore it. */
  | { e: 'reel'; s: number; t: number; on: 0 | 1; x?: 1 }
  /** A vehicle hit something hard (another vehicle, a wreck, a turret, a person): `n` 0..1 how hard. */
  | { e: 'crash'; p: Tuple3; n: number }
  /** Disc Arena: `s`'s disc struck `t` and knocked them about (no damage). */
  | { e: 'knock'; s: number; t: number }
  | { e: 'pickup'; s: number; id: string; item: string }
  /**
   * `s` used a resupply point (sim/resupply.ts): on mount `m` (map entity index), or ammo box `b` (`m` -1). `ok`
   * resupplied, else nothing given (full, empty or waiting); `left` uses left.
   */
  | { e: 'resupply'; s: number; m: number; b?: number; left: number; ok: boolean }
  /** A hold to use (sim/holdUse.ts) stopped short: `s`'s hold of kind `k` (HOLD_KINDS index), and why. */
  | { e: 'hold'; s: number; k: number; x: 'released' | 'moved' | 'fired' | 'swapped' | 'hurt' | 'gone' }
  /** An ammo box was destroyed at `p` and cooks off (its blasts follow as `explode` events); `n` the share of stock it held. */
  | { e: 'boxcook'; p: Tuple3; n: number }
  | { e: 'kill'; killer: number | null; victim: number; weapon: string; /** The killing blow was a head hit (never on a team kill). */ hs?: 1; /** A team kill: the killer downed a teammate (friendly fire); the feed marks it and nothing rewards it. */ tk?: 1; /** Assists: the players and bots who hurt the victim lately (sim/squadScores.ts AssistTracker), the latest hit first; only when any. */ as?: number[] }
  | { e: 'spawn'; s: number; /** Random characters: the look this life plays (sim/randomLooks.ts). */ l?: string;
      /** Roulette: this life's roll (1 jackpot, 2 tiny), and the cards the player is dealt next (the client preloads them). */ j?: 1 | 2; nx?: string[] }
  /**
   * Roulette (sim/roulette.ts): `s` rolled a jackpot (`jackpot`, as look `l`); earned a streak pick (`pick`) or a reroll
   * token (`token`, `n` held); chose card look `l` of a pick (`chose`); spent a token on a new next card `l` (`reroll`,
   * `n` left); downed large `t` as a small one (`giant`), made an air kill (`air`) or a kill as a new character (`variety`,
   * `n` characters scored as); became their victim's look `l` (`swap`). The gravity storm (`storm`): `n` 1 its warning,
   * 2 it blows, 0 it's over; `g` its gravity.
   */
  | { e: 'rl'; a: 'jackpot' | 'pick' | 'token' | 'chose' | 'reroll' | 'giant' | 'air' | 'variety' | 'swap' | 'storm'; s?: number; t?: number; l?: string; n?: number; g?: number }
  /** The match's awards (sim/awards.ts; Roulette's too, in Roulette), with the round's end: the scoreboard shows them. */
  | { e: 'awards'; aw: MatchAward[] }
  /** A callout (sim/awards.ts): `s` got revenge on `t` (`revenge`), or became `t`'s nemesis, `n` kills in a row (`nemesis`). */
  | { e: 'callout'; a: 'revenge' | 'nemesis'; s: number; t: number; n?: number }
  /**
   * A hit worth showing (content/match-play.json heavyHit): `s` took `n` damage in one hit (`big`) from `k` at `p`, or
   * the hit that broke their armour (`armor`).
   */
  | { e: 'hurt'; a: 'big' | 'armor'; s: number; k?: number; n?: number; p: Tuple3 }
  /** `outcome` is set when a co-op mission ends (victory or defeat). */
  | { e: 'round_end'; winner: number | null; outcome?: 'victory' | 'defeat'; /** Winning team (faction ID) in Team Deathmatch; null for a draw. */ team?: string | null; /** "Next map" logic: the suite map ID everyone goes on to. */ next?: string;
      /** A tie-break decided it (CTF level after overtime): more time carrying the enemy flag, or more kills. */ why?: RoundWinWhy;
      /** The map rotation's next map (its display name) and mode, where the match goes after the scoreboard. */ up?: { map: string; mode: GameMode } }
  | { e: 'round_start' }
  // Objective modes. `team` is a team (faction) ID.
  /** Capture the Flag: `team`'s flag was taken, dropped, returned home or captured; `s` is who did it (null: it went home on its own). */
  | { e: 'flag'; a: FlagAction; team: string; s: number | null }
  /** King of the Hill: the hill moved to entity `i`, or `team` took it (null: nobody holds it, or it is contested). */
  | { e: 'hill'; a: 'move' | 'hold'; i: number; team: string | null }
  /** Last Man Standing: the player in slot `s` won round `round` (null: nobody), on its clock (`why`) or as the last alive; or it started. */
  | { e: 'last'; a: 'win' | 'start'; round: number; s: number | null; why?: 'time' }
  /** Elimination: `team` won round `round` (null: a draw), or round `round` started. */
  | { e: 'elim'; a: 'win' | 'start'; round: number; team: string | null; /** The round was decided by its clock running out (absent from older hosts). */ why?: 'time' }
  /** Bomb and Hostage Rescue: the sides swapped at half, before round `round`; `team` attacks (rescues) from now on. */
  | { e: 'sides'; a: 'swap'; round: number; team: string }
  /** Bomb mode: picked up, dropped, planted (at site entity `i`), defused or exploded; `s` who did it (null: nobody). */
  /** Hostage Rescue: hostage `i` (index in ModeSnapshot.hg) started following `s`, was left behind, or was rescued. */
  | { e: 'hostage'; a: 'follow' | 'stop' | 'rescue'; i: number; s: number | null }
  | { e: 'bomb'; a: 'pickup' | 'drop' | 'plant' | 'defuse' | 'explode'; s: number | null; i?: number; p?: Tuple3 }
  /**
   * Breakthrough (`i`: an objective's entity index): a zone captured (`capture`); a charge planted at a target by `s`,
   * defused by `s`, or gone off (`destroy`, at `p`); sector `n` (0-based) fallen to `team` (`sector`); round `n` won
   * by `team` (`round`); round `n` starting with `team` attacking (`start`); the attackers' reinforcements down to `n`
   * (`pool`: at a quarter, and when spent).
   */
  | { e: 'bt'; a: 'capture' | 'plant' | 'defuse' | 'destroy' | 'sector' | 'round' | 'start' | 'pool'; s?: number | null; i?: number; n?: number; team?: string | null; p?: Tuple3 }
  // Scenario events. `i` is the entity's index in map.entities (or the objective's index in map.logic.objectives).
  /** Creator message from a logic rule. */
  | { e: 'msg'; text: string; secs: number; /** Only for this player (others ignore it). */ s?: number }
  /** A medkit use: `s` healed `t` (maybe themselves) by `n`. */
  | { e: 'heal'; s: number; t: number; n: number }
  /** A quick message (QUICK_MESSAGES index + 1) from player `s`; team modes send it to their team only (`team`). */
  | { e: 'say'; s: number; m: number; team?: string }
  /**
   * Fireteams (sim/fireteams.ts): `s` leads squad `sq` of `n` now (`lead`; `from` the leader before, a person when
   * `h`), `s` gave their squad order `k` (ORDER_KINDS index; `auto`: the match did, as the squad formed up or an order
   * ended), bot `s` answers order `k` (`ack`, the callout), or leader `s`'s order was refused (`deny`, `n` its
   * REFUSALS index). Team modes send it to the squad's team only (`team`).
   */
  | { e: 'squad'; a: 'lead' | 'order' | 'ack' | 'deny'; s: number; sq?: number; k?: number; n?: number; h?: 1; from?: number; auto?: 1; team?: string }
  /**
   * A ping from `s` at `p` (an enemy when `t` is set); team modes send it to their team only (`team`). `k`: the
   * callout from the ping wheel (PING_KINDS: enemy, go, danger, item, defend; absent: a plain mark, or an older host),
   * `i`: the item pinged (an item ID: its pickup's place is `p`). Older clients draw any of them as a plain mark.
   */
  | { e: 'ping'; s: number; p: Tuple3; t?: number; team?: string; k?: PingKind; i?: string }
  /**
   * The death recap, for the player who went down (`s`): who downed them (`k`, -1 for nobody: a fall, a hazard) with
   * what (`w`), that player's health left (`hp`, when alive), and the damage they took in their last RECAP_SECONDS by
   * source: [attacker slot (-1: none), weapon ID, damage, hits, head hits], most first. Older clients ignore it.
   */
  | { e: 'recap'; s: number; k: number; w: string; hp?: number; d: [number, string, number, number, number][] }
  /** A kill-streak reward: `s` earned `r` (index into STREAK_REWARDS). */
  | { e: 'streak'; s: number; r: number }
  /** Sound cue from a logic rule (alarm, chime, buzzer, boom); positionless. */
  | { e: 'cue'; cue: string }
  /** Objective changed state (index into OBJECTIVE_STATES). */
  | { e: 'obj'; i: number; st: number }
  /** A trap fired (or a proximity trap started its warning when `warn` is set). */
  | { e: 'trap'; i: number; warn?: 1 }
  | { e: 'door'; i: number; open: 0 | 1 }
  /** A destructible broke. */
  | { e: 'broken'; i: number }
  /** Bulletproof glass at scenario index `i` took a hit and cracked further (sim/glass.ts). */
  | { e: 'crack'; i: number }
  /**
   * A Practice Target at entity index `i` was hit by `s` (null: a blast nobody owns): `z` the zone (0 body, 1 head,
   * 2 legs), `n` what that hit would do to a player there (after falloff; pellets of one shot summed), `p` the pellets
   * that struck when more than one, `d` the shooter's distance in metres.
   */
  | { e: 'thit'; i: number; s: number | null; z: 0 | 1 | 2; n: number; d: number; p?: number }
  /** A player pressed a button, or was refused (locked door, disabled button). */
  | { e: 'use'; s: number; i: number; ok: 0 | 1 }
  /** Team leaders: `s` now leads `team` ('lead'), or `team`'s leader went down ('down'; Leader variant: `n` points to the killer's side). */
  | { e: 'leader'; a: 'lead' | 'down'; s: number; team: string; n?: number }
  /** A player `to` joined mid-match in slot `s`, replacing the bot `from` (removed to make room; the player spawns normally); or, with `bot`, the bot `to` took over for `from`, a player who left, where they stood. */
  | { e: 'takeover'; s: number; from: string; to: string; bot?: 1 };

/**
 * Scenario state. Sent as a delta (only what changed since the previous
 * snapshot) plus a full keyframe every couple of seconds; the welcome message
 * carries a full copy.
 */
export interface ScenarioSnapshot {
  /** Entity states as [entity index, a, b]. door: open 0..100, locked; button: enabled, lit; destructible: health %, 0;
   *  zone: enabled, players inside; trap: flags (TRAP_* bits), 0.
   *  A door that opens away from people has a fourth number, -1, while it stands to its -z side (older pages read three). */
  es?: [number, number, number, number?][];
  /** Every objective's state (index into OBJECTIVE_STATES), when any changed. */
  ob?: number[];
  /** Visible running timers as [timer index, seconds left], when the list changed. */
  tm?: [number, number][];
}

/**
 * One NPC: [actor id, x, y, z, yaw, pitch, health %, role (index into NPC_ROLES),
 * faction (index into the map's factions), alive 0/1, held weapon code, body size (only when not 1)].
 */
export type NpcSnapshot = [number, number, number, number, number, number, number, number, number, 0 | 1, number, number?];

export const TRAP_ENABLED = 1;
export const TRAP_ACTIVE = 2;
export const TRAP_WARNING = 4;
/** A mine that has gone off and not rearmed yet. */
export const TRAP_SPENT = 8;

export interface ScoreEntry {
  s: number;
  k: number;
  /** Assists (every mode: enemies they hurt that someone else downed within ASSIST_SECONDS; only when > 0). The player's own score, never the team's. */
  a?: number;
  d: number;
  /** Suicides (already taken off `k`); they don't count against the team. */
  x?: number;
  /** Objective plays: flag captures, bomb plants and defuses, hostage rescues (only when > 0). */
  o?: number;
  /** Fireteams: their squad points (sim/squadScores.ts; only when > 0). */
  p?: number;
}

export interface RosterEntry {
  slot: number;
  name: string;
  bot: boolean;
  /** Character look ID (CORE_LOOKS). */
  look: string;
  /** Team (faction ID) in Team Deathmatch; null otherwise. */
  team: string | null;
  /** A signed-in player whose name is their username (checked by the host: account ticket). Other people are guests. */
  acct?: 1;
  /** An idle person a bot plays for (`bot` is true, `name` says "(away)"), still connected: their own name. Absent: nobody is away here, their link is gone, or an older host. */
  aw?: string;
  /** A spectator by choice: not in the match (no body, no team, no score in the snapshot); their slot is kept for them. */
  sp?: 1;
  /** The party this person came with (net/party.ts): people sharing it are marked as your party on the scoreboard. */
  py?: string;
  /** A person's career rank points as their browser sent them on joining (content/ranks.ts; Options → Ranks & badges). Absent: none sent (an older browser). */
  rx?: number;
  /** A person's emblem (content/emblems.ts, "<id>.<colour>") and title (content/titles.ts) as their browser sent them. Absent: none (or an older browser). */
  em?: string;
  tt?: string;
  /**
   * A person's optic choices (sim/opticChoice.ts: weapon ID → optic kind, only guns not on their default), so every
   * client draws the optic they picked. Absent: every gun its default (bots, people who picked none, older hosts).
   */
  op?: Record<string, string>;
}

export interface ServerStats {
  /** Simulation tick cost over the last second. */
  tickMsAvg: number;
  tickMsMax: number;
  /** Portion of tick time spent in bot AI. */
  aiMsAvg: number;
  /** Mean serialised snapshot size. */
  snapshotBytes: number;
  /** Outbound bytes per second, averaged over connected clients. */
  bytesPerSecPerClient: number;
  humans: number;
  bots: number;
  /** Ticks the server fell behind schedule in the last second. */
  lateTicks: number;
  /**
   * Where a tick's time went over the last second (ms a tick, averaged): sim sections (bots, players, mounts,
   * projectiles, scenario), bot AI parts (think, perceive, path, aim) and snapshot building (server stats.ts).
   */
  split?: Record<string, number>;
  /** Snapshot bytes per client: the largest this second. */
  snapshotBytesMax?: number;
  /** Ticks over budget this second (each written to the host's spike log). */
  spikes?: number;
}

/**
 * `waiting`: the match is up but its players are still loading (see Match `startGate`);
 * `countdown`: everyone stands frozen at their spawn for a few seconds; then `playing`.
 */
export type MatchPhase = 'waiting' | 'countdown' | 'playing' | 'intermission';

export type FlagAction = 'take' | 'drop' | 'return' | 'capture';
export const FLAG_HOME = 0;
export const FLAG_CARRIED = 1;
export const FLAG_DROPPED = 2;

/** Snapshot `tw`: the teams' lock and Team Deathmatch's points. */
export interface TeamState {
  tl?: 1;
  ts?: number[];
}

/**
 * State of an objective mode (Capture the Flag, King of the Hill,
 * Elimination). Team indices follow the match's team list (mapTeams).
 */
export interface ModeSnapshot {
  /** Team scores in team order: captures, hill seconds or rounds won. */
  ts: number[];
  /** Flags as [team index, state (FLAG_*), x, y, z, carrier slot (-1 none), seconds until it goes home (dropped)]. */
  fl?: [number, number, number, number, number, number, number][];
  /**
   * Capture the Flag and Fort Wars, in overtime only: whole seconds each team has carried the enemy flag, in team order:
   * what decides it if nobody captures (sim/modes/ctf.ts ctfTieBreak counts ticks). Absent before it and from older hosts.
   */
  ft?: number[];
  /** The hill: [entity index, holder team index (-1 nobody, -2 contested), seconds until it moves]. */
  hl?: [number, number, number];
  /** Last Man Standing: [round, seconds until the next round starts (0 while in play), players still in the round]. */
  lm?: [number, number, number];
  /** Elimination: [round, seconds until the next round starts (0 while in play), ...players alive per team]. */
  el?: number[];
  /**
   * Elimination, Bomb, Hostage Rescue: seconds left of the round's own clock, the one that decides it. Absent between
   * rounds, while a side is empty, once the bomb is planted, and from older hosts: nothing is shown.
   */
  rs?: number;
  /** Zombies: [wave, zombies left this wave, seconds until the next wave (0 during one), best wave]. */
  zb?: [number, number, number, number];
  /**
   * Bomb: [state (BOMB_*), x, y, z, carrier slot (-1 none), seconds left on the fuse (planted),
   * plant/defuse progress 0-100 (-1 none), who is planting/defusing (-1 none), site entity index (-1 none)].
   */
  bm?: [number, number, number, number, number, number, number, number, number];
  /** Hostage Rescue: per hostage [x, y, z, yaw, state (HOSTAGE_*), following slot (-1 none)]. */
  hg?: [number, number, number, number, number, number][];
  /**
   * Bomb and Hostage Rescue: the attacking (rescuing) team's index once the sides have swapped at half (1); absent: the
   * first team attacks (the first half, and every host before the swap).
   */
  sd?: number;
  /**
   * Fort Wars: [phase (FORT_BUILD / FORT_COMBAT), seconds left in it, cycle (1-based), cycles,
   * points left per team (2), pieces per team (2), budget per team].
   */
  fo?: [number, number, number, number, number, number, number, number, number];
  /**
   * Fort Wars pieces as [id, kind (FORT_PIECE_KINDS index), team index, x, y, z (footprint centre, bottom), quarter turns, health %].
   * Sent when the pieces change (and every few seconds); absent means unchanged.
   */
  fp?: [number, number, number, number, number, number, number, number][];
  /**
   * Breakthrough: [round (1-based), rounds (1, or 2 with the sides swapped), attacking team index, sector in play
   * (0-based; the sector count once the last has fallen), reinforcements left, seconds left on the clock, seconds
   * until the next round (0 while in play), how the round stands (BT_ROUND_*)].
   */
  bt?: [number, number, number, number, number, number, number, number];
  /**
   * Breakthrough objectives, all of the map's in map order: [entity index, state (BT_OBJ_*), progress 0-100 (a zone's
   * capture; a target's plant or defuse under way, -1 none), who stands in a zone (BT_IN_*) or a planted charge's
   * fuse in seconds, the slot planting or defusing (-1 nobody)].
   */
  bo?: [number, number, number, number, number][];
  /** Breakthrough: defenders behind the line, as [slot, seconds before it starts to hurt (0: hurting now)]. */
  bf?: [number, number][];
}

/** Breakthrough objective states (ModeSnapshot.bo): a later sector's, in play, a charge planted at it, captured or destroyed, or not needed (its sector fell without it). */
export const BT_OBJ_WAITING = 0;
export const BT_OBJ_ACTIVE = 1;
export const BT_OBJ_PLANTED = 2;
export const BT_OBJ_DONE = 3;
export const BT_OBJ_SKIPPED = 4;
/** Who stands in a Breakthrough zone (ModeSnapshot.bo): nobody, attackers only, defenders only, both (contested). */
export const BT_IN_NOBODY = 0;
export const BT_IN_ATTACKERS = 1;
export const BT_IN_DEFENDERS = 2;
export const BT_IN_BOTH = 3;
/** How a Breakthrough round stands (ModeSnapshot.bt): in play, won by the attackers, held by the defenders. */
export const BT_ROUND_PLAYING = 0;
export const BT_ROUND_ATTACKERS = 1;
export const BT_ROUND_DEFENDERS = 2;

export const HOSTAGE_WAITING = 0;
export const HOSTAGE_FOLLOWING = 1;
export const HOSTAGE_RESCUED = 2;

/** Bomb states in ModeSnapshot.bm. */
export const BOMB_CARRIED = 0;
export const BOMB_DROPPED = 1;
export const BOMB_PLANTED = 2;
export const BOMB_DEFUSED = 3;
export const BOMB_EXPLODED = 4;

/** One more local player's own part of a snapshot (ServerMessage `seats`). */
export interface SeatState {
  /** The seat on its screen (1 to 3). */
  i: number;
  slot: number;
  /** Last input sequence the host applied for this seat. */
  ack: number;
  /** Absent while the seat's player is not in the match. */
  me?: PrivateState;
}

export type ServerMessage =
  | {
      t: 'welcome';
      protocol: number;
      slot: number;
      maxSlots: number;
      tickRate: number;
      snapshotInterval: number;
      map: MapDocument;
      rules: MatchRules;
      /** Full scenario state at join time. */
      sc?: ScenarioSnapshot;
      /** Dedicated servers: their LAN join addresses (ws://192.168.…:7777), for the pause menu to share. */
      lan?: string[];
      /**
       * A dedicated server or Host Service (not a player's browser): it may have an admin
       * (ADMIN_TOKEN), so the pause menu offers the Server admin login, also to players who joined by code.
       */
      dedicated?: boolean;
      /** The host lets players spectate by choice (ClientMessage spectate); absent from older hosts. */
      spectate?: 1;
      /** The host lets players switch team mid-match (ClientMessage team); absent from older hosts. */
      ts?: 1;
      /** The host relays text chat (ClientMessage chat → ServerMessage chat); absent from older hosts: no chat box. */
      ch?: 1;
      /** The host knows the third-person camera's left shoulder (BUTTON_SHOULDER_LEFT); absent from older hosts: the page stays on the right. */
      sh?: 1;
    }
  | { t: 'reject'; reason: string }
  /**
   * Split screen (docs/SPLIT_SCREEN.md): the answer to a seat asking to join or leave. `i`: the seat on that
   * screen (1 to 3; seat 0 is the welcome's own slot). `slot`: its player's slot in the match, or null (it left, or
   * could not join: `reason`). Older clients ignore it.
   */
  | { t: 'seat'; i: number; slot: number | null; reason?: string }
  /**
   * Split screen: after each snapshot, what the snapshot's `ack` and `me` are for seat 0, for the screen's other
   * seats (`tick`: the snapshot's). Sent only while the screen has more than one seat. Older clients ignore it.
   */
  | { t: 'seats'; tick: number; s: SeatState[] }
  | { t: 'roster'; players: RosterEntry[] }
  | {
      t: 'snapshot';
      /** Last input sequence the server applied for the receiving player. */
      ack: number;
      tick: number;
      phase: MatchPhase;
      /** Seconds left in the round (0 when untimed). */
      timeLeft: number;
      /**
       * Players. On the wire (protocol 4) others may come as changes since the copy last sent on this
       * connection (PlayerDelta, net/interest.ts); the receiving transport rebuilds them (SnapshotDecoder)
       * before anything reads the snapshot.
       */
      players: PlayerSnapshot[];
      score: ScoreEntry[];
      ev: GameEvent[];
      /**
       * Live projectiles as [id, x, y, z, look (index into PROJECTILE_VISUALS)], and for a shot a gun has fired
       * (STREAM_VISUALS; not throws, bomblets or a mounted gun's) the shooter's slot after them.
       */
      pr: ([number, number, number, number, number] | [number, number, number, number, number, number])[];
      /** IDs of pickups currently taken (waiting to respawn). */
      pk: string[];
      /** Random weapon pickups holding something other than what was placed: [pickup ID, item ID] (absent: none). */
      pw?: [string, string][];
      /**
       * Weapons dropped by the fallen (MatchRules.dropWeapons), lying now: [drop ID, item ID, x, y, z, yaw] (absent:
       * none), and for half a second after it landed the height it fell from (clients show the fall; older ones ignore it).
       */
      dw?: ([number, string, number, number, number, number] | [number, string, number, number, number, number, number])[];
      /** Ground hazards and fields (oil, fire, toxic clouds, goo, singularities), when any. */
      zn?: ZoneSnapshot[];
      /** Turrets, sentries and vehicles, when the map has any. */
      mt?: MountSnapshot[];
      /**
       * Vehicles with raycast suspension (alive): [mount index, body height (cm), pitch (mrad, + nose up), roll
       * (mrad, + leaning right), steering (-100..100), ...each wheel's hub offset (cm, + compressed)]
       * (sim/suspension.ts suspensionSnapshot). Absent: none. Older clients ignore it.
       */
      ms?: number[][];
      /** Deployed cover walls, when any stand (absent means none). */
      cv?: CoverSnapshot[];
      /** Blocks of ice round frozen players (the Freeze Ray's freeze blast), when any stand. Older clients ignore it. */
      ic?: IceSnapshot[];
      /**
       * Ammo boxes standing (sim/resupply.ts): [id, x, y (ground), z, yaw, health %, uses left, 1 when deployed (0:
       * a map's Ammo Box)]. Absent: none stands. Older clients ignore it.
       */
      ab?: number[][];
      /**
       * Physics barrels moved from where they were placed (sim/barrels.ts barrelSnapshot; MULTIPLAYER_PROTOCOL section
       * 35): [entity index, x, y, z (cm; the barrel's middle), qx, qy, qz, qw (× 1000), flags (BARREL_LIT: its fuse
       * burns)]. Absent: none has moved. Older clients ignore it (they draw them where they were placed).
       */
      bp?: number[][];
      /** Receiving player's private state (absent while not in the match). */
      me?: PrivateState;
      /** Scenario state changes (absent when nothing changed). */
      sc?: ScenarioSnapshot;
      /** NPCs (living and recently dead). */
      np: NpcSnapshot[];
      /** Objective mode state (CTF, KOTH, Elimination). */
      md?: ModeSnapshot;
      /**
       * Interest management (big matches): players left out of this snapshot
       * because they are far from the receiver. They are still in the match:
       * keep drawing them from the snapshots that had them (see net/interest.ts).
       */
      hold?: number[];
      /** Team leaders (rules.leaders): each team's leader slot, in team order (-1: none). */
      ld?: number[];
      /**
       * Fireteams' squads (sim/fireteams.ts squadSnapshot; the squad HUD, its minimap markers and its colour): per squad
       * [id, team index, leader slot (-1: none), order (ORDER_KINDS index), spacing (SQUAD_SPACINGS index), formation
       * (FORMATION_SHAPES index), a person leads it (1/0), the order's place x and z (dm; 0 0 with none, see the order), the
       * squad's points (Part 3, sim/squadScores.ts),
       * ...member slots]. Absent: the variant is off. Sent when it changes.
       */
      fs?: number[][];
      /**
       * Team modes (not Zombies): the teams' state as the host keeps it (Match.teamState; docs/MULTIPLAYER_PROTOCOL.md,
       * "Switch team"). `tl` 1: teams are locked for the rest of this match (no voluntary switches). `ts`: Team
       * Deathmatch's points per team in team order, as credited when earned (Match.teamScores); the board and scorebar
       * should read these instead of adding up the players on each team now. Older clients ignore it.
       */
      tw?: TeamState;
      /** Roulette with Lunar: the gravity storm, [phase (0 calm, 1 warning, 2 blowing), seconds left in it, gravity now ×100, the storm's gravity ×100]. */
      rl?: [number, number, number, number];
    }
  | { t: 'pong'; id: number; ct: number }
  /**
   * A line of text chat from player `s` (CHAT_SYSTEM, -1: the host's answer to the receiver's own refused line),
   * cleaned and filtered by the host; `tm`: team chat, sent to the sender's team only. Older clients ignore it.
   */
  | { t: 'chat'; s: number; x: string; tm?: 1 }
  /** Online: each human's round trip for the scoreboard, as flat [slot, ms, slot, ms, …] (every couple of seconds). */
  | { t: 'pings'; p: number[] }
  /** The server is changing map (a scenario chain, or its host changed it): reconnect in a moment to play `map` (its display name). */
  | { t: 'travel'; map: string }
  /** You run this match (HostCommand): its settings now (`state`), or why a command was refused (`error`; `state` null when you may not run it). */
  | { t: 'host'; state: HostState | null; error?: string }
  /** A line for everyone's feed and a toast: what the host changed ("Host set teams to 8v8"). */
  | { t: 'notice'; text: string }
  /**
   * The match's rules changed without a new match (a restart with new rules, a live rule): dedicated servers
   * send it so the HUD's score limit and the rest follow. Older clients ignore it.
   */
  | { t: 'rules'; rules: MatchRules }
  /**
   * A browser host is leaving on purpose (left the match, closed the tab): the link closes next. Friends
   * know it wasn't a network drop, so they don't wait to reconnect (MULTIPLAYER_PROTOCOL.md, "Host leaves").
   * To the successor only, the game browser listing's ID and secret, so it can take the listing down if the
   * host's own request doesn't get out of its closing tab (never sooner: a live host's listing is the host's).
   */
  | { t: 'bye'; listing?: { id: string; secret: string } }
  /** Host handoff (browser hosts, net/handoff.ts): you are asked to stand by as successor: open a join code and answer with it (ClientMessage standby). */
  | { t: 'standby' }
  /**
   * Host handoff: who takes the match over if the host goes, and the join code they'll host it on (to everyone,
   * whenever it changes; `code` '' when there's no successor). Only a code named here is ever followed.
   */
  | { t: 'successor'; code: string; slot?: number; name?: string }
  /** Host handoff: the match as it stands, to the successor only, every few seconds. */
  | { t: 'checkpoint'; cp: MatchCheckpoint }
  /**
   * Between matches (sim/mapVote.ts): the vote on the next map as it stands (whenever it changes, every second while
   * open, and once more with the winner), or null once it is over. Sent to anyone who joins while it's open. Older
   * clients ignore it.
   */
  | { t: 'vote'; v: VoteState | null }
  | ({ t: 'stats' } & ServerStats);
