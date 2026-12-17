import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  KeyedLimiter,
  MessageGuard,
  BOT_DIFFICULTIES,
  rulesForMap,
  rulesForMode,
  mapCanRun,
  MODE_LABELS,
  MAX_PLAYER_SLOTS,
  SCORE_LIMIT_MAX,
  PROTOCOL_VERSION,
  REPLACED_REASON,
  MAP_FORMAT_CLOSE,
  MF_INTRODUCED,
  mapFormatRefusal,
  SNAPSHOT_INTERVAL_TICKS,
  TICK_RATE,
  encodeSnapshots,
  SnapshotStream,
  initPhysics,
  loadMap,
  parseClientMessage,
  isMapId,
  playlistNext,
  rulesForTravel,
  mapPlayerCaps,
  travelNotice,
  MapRotation,
  MapVote,
  VOTE_RESULT_SECONDS,
  VOTE_SECONDS,
  pickVoteOptions,
  type RotationEntry,
  validateRotation,
  botSetLabel,
  applyServerRules,
  ruleSpec,
  setServerRule,
  castFromRuleValue,
  castRuleValue,
  serverRuleFor,
  SERVER_RULES,
  type ServerRules,
  type BotSet,
  type BotSetPreset,
  type RotationPreset,
  type RotationState,
  type BotDifficulty,
  type HostCommand,
  type HostState,
  type CarryOver,
  type Playlist,
  type GameEvent,
  type MapDocument,
  type MatchRules,
  type GameMode,
  type ServerInfo,
  type ServerMessage,
  type ServerStats,
} from '@tiletrigger/shared';
import { AWAY, BotFiller, HostControl, Match, initNavigation, placesTaken, simProfile, validateNavigation } from '@tiletrigger/shared/match';
import { CHAT_SYSTEM, ChatRelay, chatHears, joinName } from '@tiletrigger/shared/chat';
import { answerDiscovery, lanAddresses } from './lan.ts';
import { expandRotation, readRotationPresets, suiteLookup, suitePool } from './rotation.ts';
import { readBotSetPresets, resolveBotSet } from './botSets.ts';
import { SpikeLog, StatsWindow } from './stats.ts';
import { readPropMesh } from './propMeshes.ts';

export interface ServerOptions {
  /** WebSocket/HTTP port (0: any free one), or null for no listener: players arrive through `accept` (the Host Service's WebRTC links). */
  port: number | null;
  host?: string;
  /** People (not bots) who may play at once (default MAX_PLAYER_SLOTS): a home upload carries every player's stream. */
  maxPlayers?: number;
  /** Idle this many seconds and a bot plays for you until you're back (default AWAY.afkSeconds; 0: never). */
  afkSeconds?: number;
  /** Away for being idle this many minutes, still connected: removed from the match (default AWAY.kickMinutes; 0: never). */
  idleKickMinutes?: number;
  /** Map file path or an already-parsed document. */
  map: string | MapDocument;
  /** Fill the match with Player Bots up to this many total players (players joining take over bots). */
  botFill: number;
  /** When a player leaves, a bot takes over where they were (default on); off, a fresh bot spawns instead. */
  botTakeBack?: boolean;
  /** Team leaders (team modes): true, or 'vip' for the Leader variant (see MatchRules.leaders). */
  leaders?: boolean | 'vip';
  botDifficulty?: BotDifficulty['id'];
  rules?: MatchRules;
  /** Play this mode with its default rules (ignored when `rules` is given); default: the map's first mode. */
  mode?: GameMode;
  seed?: number;
  /**
   * Tests only (E2E_START_AT): where a player of this name starts before play begins (Match.startHere, as MapMaker's
   * Play from here), so an e2e flow knows its ground; once play begins, lives start at the spawn points again.
   */
  startAt?: Readonly<Record<string, { pos: [number, number, number]; yaw: number; pitch?: number }>>;
  /** Hold the start until the first players have loaded, then count down (default on; tests turn it off). */
  startGate?: boolean;
  /** Called once per second with instrumentation. */
  onStats?: (line: string, stats: ServerStats) => void;
  /**
   * The per-tick breakdown (sim sections, bot AI parts, snapshot building) in the stats, on by default: a few
   * hundred timer reads a tick (docs/PERF_TOOLS.md "On the host"). `false` turns it off.
   */
  tickSplit?: boolean;
  /** Write each tick over budget (with its breakdown and bot counts) to this rolling log file (stats.ts SpikeLog). */
  spikeLog?: string;
  /** Server name in LAN discovery and /info (default "<map> server"). */
  name?: string;
  /**
   * Scenario chains: play these maps in order, each once the one before is won
   * (the server starts on the playlist's first map; `map` is then ignored).
   */
  playlist?: Playlist;
  /** Our suite (where "Next map" and playlist IDs are looked up): default the repo's maps/ folder. */
  mapsDir?: string;
  /**
   * Map rotation (ROTATION): after each match, the next of these instead of a replay, round and round.
   * Items: "map[:mode]" ("frost_basin:tdm"; no mode: the map's first), "preset:<id>" (maps/rotations/<id>.json)
   * or { map, mode }. Maps outside our suite and modes a map can't play are dropped, with a log line.
   */
  rotation?: readonly unknown[];
  /** Play the rotation in a random order (a new one each time round). */
  rotationShuffle?: boolean;
  /**
   * Between matches, everyone votes on the next map (MAP_VOTE; shared sim/mapVote.ts): two or three of our maps
   * that fit the people here, the rotation's next first. Default on; false: plain rotation (an empty one replays).
   */
  mapVote?: boolean;
  /**
   * The host's own bots (BOTSET; shared sim/botSet.ts): a built-in set's id (maps/botsets/<id>.json), the text
   * form ("Sir Clank, core.knight, hard; Zorp"), or a set object. Kept across map changes; admins change it live.
   */
  botSet?: unknown;
  /** Answer LAN discovery broadcasts (UDP, LAN_DISCOVERY_PORT unless a port is given). Off by default; main.ts turns it on. */
  lanDiscovery?: boolean | number;
  /**
   * ADMIN_TOKEN: a player who joins with it (?admin=… or pause menu → Server
   * admin) runs the match: bots, map (our suite only), restart, end. Unset: nobody can.
   */
  adminToken?: string;
  /** Who may not join (a ban list): the reason to turn them away, or null. Checked at every hello. */
  admission?: (who: PlayerIdentity) => string | null;
  /** An admin banned a player (in-game or console): the ban list's owner records it (the player is then kicked). */
  onBan?: (who: PlayerIdentity, minutes: number, reason: string, by: string) => void;
  /** Checks a hello's account ticket (tickets.ts) for this server's join code: the account (Cognito sub), or null. */
  verifyTicket?: (ticket: string) => { sub: string; name?: string } | null;
  /** Joins, leaves, kicks, bans, admin changes and match results, as lines for a server console. */
  onEvent?: (line: string) => void;
  /**
   * The server's own match rules (RULES; shared sim/serverRules.ts), applied to every match it plays (a restart
   * with new rules, a map change, the rotation's next map). The Host Service passes them; given (even empty),
   * the rules a browser host sets in Match setup come from here alone at each new match.
   */
  serverRules?: ServerRules;
  /** A message each player gets when they join (MOTD). */
  motd?: string;
}

/** The server's rules now, for a console or the launcher. */
export interface RulesState {
  /** What the server keeps (RULES), what the match plays now, and the rules waiting for the next match. */
  set: ServerRules;
  now: MatchRules;
  map: string;
  /** Rules changed since this match began that wait for the next one ("next" rules) or the restart. */
  pending: string[];
}

/** What a server knows of who a player is (for bans). Only `sub` is proof (a hub-signed ticket); `pk` and `address` are best effort. */
export interface PlayerIdentity {
  name: string;
  /** Cognito account, from a verified ticket. */
  sub?: string;
  /** The browser's random key (hello.pk). */
  pk?: string;
  /** The player's address, when the link is direct (not relayed). */
  address?: string;
}

/** One person in the match, for a console or admin page. */
export interface PlayerInfo extends PlayerIdentity {
  slot: number;
  team: string | null;
  kills: number;
  deaths: number;
  ping: number | null;
  admin: boolean;
}

/**
 * One player's connection, whatever carries it: a WebSocket (this server's own
 * listener) or a WebRTC data channel (the Host Service, packages/host). Text
 * messages in both directions; the transport handles compression and size caps.
 */
export interface PlayerConn {
  /** Send one message. Returns the bytes it put on the wire, when it knows (a compressed link), for the stats. */
  send(text: string): number | void;
  /** Close the link; a message sent just before should still arrive. */
  close(code: number, reason: string): void;
  onMessage(cb: (text: string) => void): void;
  onClose(cb: () => void): void;
  /** The player's address when known and direct (a WebSocket's peer, a WebRTC link's non-relay candidate). */
  address?(): string | undefined;
  /**
   * Whether the connection itself is still up (a WebRTC link's peer connection): the browser's network threads keep
   * it up while the player's page is busy, so a silent player with it up has stalled, not gone (STALLED_SILENT_MS).
   */
  up?(): boolean;
}

export interface RunningServer {
  /** The listener's port (0 without one). */
  port: number;
  /** Take a player's connection (the same join flow, limits and admin rules as the WebSocket listener's). */
  accept(conn: PlayerConn): void;
  /** The running match (a new one after a scenario chain moves on to the next map). */
  readonly match: Match;
  /** What /info and LAN discovery say about this server right now. */
  info(): ServerInfo;
  /** A line for every player's feed and a toast ("The server is shutting down"). */
  notice(text: string): void;
  /** People in the match now. */
  players(): PlayerInfo[];
  /** Run an admin command for `by` (a console, the /host page): the same commands in-game admins have. Returns the error, or null. */
  command(cmd: HostCommand, by: string): string | null;
  /** A new ADMIN_TOKEN from now on (undefined: nobody new can log in). */
  setAdminToken(token: string | undefined): void;
  /** The map rotation now (what admins see), and as config items ("frost_basin:tdm") for saving. */
  rotation(): RotationState & { items: string[] };
  /** The next-map vote between matches is on (MAP_VOTE; admins switch it with the rotation command's `vote`). */
  mapVote(): boolean;
  /** The built-in rotations (maps/rotations/) a host can pick. */
  readonly rotationPresets: readonly RotationPreset[];
  /** The bot set the host chose (null: none; the map's own bots, else random ones, play). */
  botSet(): BotSet | null;
  /** The built-in bot sets (maps/botsets/). */
  readonly botSetPresets: readonly BotSetPreset[];
  /** The server's match rules (RULES), the match's, and what waits. */
  rules(): RulesState;
  /**
   * Set one rule (undefined: back to the default) for every map, or (`map`) the one playing now. Live rules
   * apply at once, restart rules at the restart, the rest at the next match. Returns an error, or null.
   */
  setRule(key: string, value: unknown, by: string, where?: { map?: boolean }): string | null;
  /** Live settings a console changes without a restart: people at most, the join message, idle limits. */
  setLive(o: { maxPlayers?: number; motd?: string | null; afkSeconds?: number; idleKickMinutes?: number }): void;
  live(): { maxPlayers: number; motd: string | null; afkSeconds: number; idleKickMinutes: number };
  /** The match's host settings (players to keep, team sizes, bot skill and style), as admins see them. */
  hostState(): HostState;
  close(): Promise<void>;
}

interface Client {
  conn: PlayerConn;
  slot: number | null;
  /** Delta snapshots: what this connection was last sent of each player (net/interest.ts). */
  stream: SnapshotStream;
  bytesOut: number;
  /** Logged in with the server's ADMIN_TOKEN: may run the match (HostCommand). */
  admin: boolean;
  /** Wrong admin tokens so far (the connection closes after a few). */
  badTokens: number;
  /** The round trip the client last reported (ms), for everyone's scoreboard. */
  rtt?: number;
  /** Message budget (MESSAGE_RATE): over it, messages are dropped; well over it, the client is disconnected. */
  guard: MessageGuard;
  who?: PlayerIdentity;
  /** When this connection last sent anything (ms): a silent one is closed (SILENT_MS). */
  heardAt: number;
  /** Said it's ready (has the match loaded): until then, LOADING_SILENT_MS. */
  loaded?: boolean;
  /** Kicked or banned: their place isn't kept for them. */
  gone?: boolean;
}

/**
 * A connection that sends nothing this long is closed (a phone that went to
 * sleep, a dead network): the player's place is kept for them (AWAY.holdSeconds)
 * and their next connection takes it back. A playing client sends inputs every
 * frame and pings every second.
 */
const SILENT_MS = 20_000;
/**
 * …and one still loading the match (no `ready` yet): a slow machine building a big map can't answer meanwhile
 * (as a browser host allows its friends, matchHost.ts FRIEND_LOADING_SILENT_MS).
 */
const LOADING_SILENT_MS = 60_000;
/**
 * …and a loaded one whose connection is still up (PlayerConn.up): its page has stalled, it isn't gone. A slow machine
 * can freeze for half a minute building shaders (software rendering has no parallel shader builds: CI's
 * dedicatedhost, the owner's page after the admin's restart, 2026-11-16), as a browser host allows its friends
 * (matchHost.ts FRIEND_STALLED_SILENT_MS).
 */
const STALLED_SILENT_MS = 60_000;

/** How long a player may say nothing before their connection is closed: loading, stalled with the connection up, or silent. */
export function silentLimitMs(c: { loaded?: boolean; conn: Pick<PlayerConn, 'up'> }): number {
  if (!c.loaded) return LOADING_SILENT_MS;
  return c.conn.up?.() ? STALLED_SILENT_MS : SILENT_MS;
}

/**
 * Limits on who can come in (on top of the hub's: broker sockets and joins per
 * address, relay credentials; MULTIPLAYER_SECURITY.md): one network or one
 * browser can't fill a server, and a burst of joins is refused.
 */
export const JOIN_LIMITS = {
  /** People playing from one address (when the link is direct; relayed links are counted by browser instead). */
  perAddress: 4,
  /** Join attempts per address (else per browser) per minute, and in all. */
  perMinute: 10,
  totalPerMinute: 60,
  /** Connections that haven't said hello yet (each has HELLO_TIMEOUT_MS to). */
  pending: 64,
} as const;

/** Who a player is, for taking back a kept place: their account, else their browser's key. */
const awayKey = (who: PlayerIdentity | undefined): string | null => (who?.sub ? `sub:${who.sub}` : who?.pk ? `pk:${who.pk}` : null);

/** Wrong admin tokens a connection may send before it is closed. */
const MAX_BAD_TOKENS = 5;
/** Ticks between a host's map change and the travel (time for the notice to reach everyone). */
const HOST_TRAVEL_TICKS = 45;

const HELLO_TIMEOUT_MS = 5000;

/**
 * Dedicated authoritative game server: owns the Match, accepts WebSocket
 * clients, applies their inputs, and broadcasts snapshots. Production online
 * play never trusts a browser as host (MASTER_SPEC_V2 §3.3).
 */
export async function startServer(opts: ServerOptions): Promise<RunningServer> {
  await Promise.all([initPhysics(), initNavigation()]);

  const mapsDir = opts.mapsDir ?? fileURLToPath(new URL('../../../maps/', import.meta.url));
  /** A map of our suite by ID, or null: only files in the suite folder, never a path. */
  const suiteMap = (id: string): MapDocument | null => {
    const file = join(mapsDir, `${id}.json`);
    if (!isMapId(id) || !existsSync(file)) return null;
    try {
      return readMapFile(file);
    } catch {
      return null;
    }
  };
  let playIndex = 0;
  const first = opts.playlist ? suiteMap(opts.playlist.maps[0]!.map) : null;
  if (opts.playlist && !first) throw new Error(`playlist ${opts.playlist.id}: map ${opts.playlist.maps[0]!.map} is not in our suite`);
  let map = first ?? (typeof opts.map === 'string' ? readMapFile(opts.map) : opts.map);
  if (opts.mode && !opts.rules && !mapCanRun(map, opts.mode)) throw new Error(`${map.metadata.name} can't host ${MODE_LABELS[opts.mode]} (it has no flag bases or hills for it)`);
  /** Rules for a chain's map: the playlist entry's mode, else co-op where the map has it, else the map's own. */
  const chainRules = (m: MapDocument, mode?: GameMode): MatchRules => {
    const want = mode ?? (mapCanRun(m, 'core.coop') ? 'core.coop' : undefined);
    return want && mapCanRun(m, want) ? rulesForMode(m, want) : rulesForMap(m);
  };
  const baseRules = first ? chainRules(first, opts.playlist!.maps[0]!.mode) : (opts.rules ?? (opts.mode ? rulesForMode(map, opts.mode) : rulesForMap(map)));
  /** The server's own rules (RULES): given, every new match takes the Match setup rules from them (LEADERS among them). */
  const managed = opts.serverRules !== undefined;
  let serverRules: ServerRules = { ...(opts.serverRules ?? {}) };
  if (managed && opts.leaders && serverRules.leaders === undefined) serverRules.leaders = opts.leaders === 'vip' ? 'vip' : 'on';
  /** Rules changed since this match began that wait for the next one. */
  let nextPending = new Set<string>();
  const withLeaders = (r: MatchRules): MatchRules => (!managed && opts.leaders ? { ...r, leaders: opts.leaders } : r);
  /** A new match's rules and players: the server's rules over them (when it keeps its own). */
  const forMatch = (r: MatchRules, m: MapDocument, fill: number): { rules: MatchRules; fill: number } => (managed ? applyServerRules(r, serverRules, m, fill) : { rules: withLeaders(r), fill });
  /**
   * What a map change starts from: the rules in play, with any saved for the next match (Save for next match). A
   * server that keeps its own rules has them in RULES already (per mode or per map), which forMatch puts on the next match.
   */
  const travelRules = (): MatchRules => (managed ? match.rules : control.nextRules());
  const firstMatch = forMatch(baseRules, map, Math.min(opts.botFill, MAX_PLAYER_SLOTS));
  let match = new Match(map, firstMatch.rules, opts.seed ?? Date.now() % 100000, { startGate: opts.startGate ?? true, propMeshes: readPropMesh });
  /** Team switches seen (Match.teamMoved): the roster goes out again when it moves. */
  let teamMoved = 0;
  for (const issue of validateNavigation(map, match.nav, match.physics)) console.warn(`[map] ${issue.severity}: ${issue.message}`);
  const botFill = firstMatch.fill;
  let motd = opts.motd?.trim().slice(0, 200) || null;
  let afkSeconds = opts.afkSeconds ?? AWAY.afkSeconds;
  let idleKickMinutes = opts.idleKickMinutes ?? AWAY.kickMinutes;

  const clients = new Set<Client>();
  /** Text chat's gate (net/chat.ts): per sender limits, the word filter. */
  const chat = new ChatRelay();
  const stats = new StatsWindow();
  let pendingEvents: GameEvent[] = [];
  const botSetPresets = readBotSetPresets(mapsDir);
  const firstSet = resolveBotSet(opts.botSet, botSetPresets);
  if (firstSet.error) console.warn(`[bots] ${firstSet.error}: random bots`);
  for (const n of firstSet.notes) console.warn(`[bots] ${n}`);
  if (firstSet.set) console.log(`[bots] ${botSetLabel(firstSet.set)}`);
  let bots = new BotFiller(match, BOT_DIFFICULTIES[opts.botDifficulty ?? 'normal'], { takeBack: opts.botTakeBack, botSet: firstSet.set });
  /** Players to keep (bots included), bot skill and style: the admin can change them mid-match (HostControl). */
  let control = new HostControl(match, bots, botFill, 'Admin');
  /**
   * The players the admin asked for, before a map's player cap (shared sim/matchSetup.ts mapPlayerCaps) cut a match
   * down: a smaller map in the rotation plays fewer, the next bigger one fills up again. `cappedFill`: the fill the
   * last map change left (an admin who changes the fill since asks anew).
   */
  let askedFill = botFill;
  let cappedFill = botFill;
  const travelFill = (): number => {
    if (control.fill !== cappedFill) askedFill = control.fill;
    return askedFill;
  };
  /** The team size to keep on a map change: the admin's, unless only a map's cap set it (then it follows the asked fill). */
  const travelTeamSize = (): number | null => (control.fill !== cappedFill || askedFill === cappedFill ? control.state().teamSize : null);
  /**
   * Scenario chains: what each player takes into the next map, until they rejoin. Kept by their key (account, else
   * browser key: the one a dropped place is held for), so two people with one name each get their own back, under any
   * name; a player with no key falls back to their name (`name:…`), which only a keyless arrival of that name takes.
   */
  let carried = new Map<string, CarryOver>();
  const carryKey = (key: string | null, name: string): string => key ?? `name:${name}`;
  /** A won map with somewhere to go: travel at this tick (late in the intermission). */
  let travel: { atTick: number; map: MapDocument; rules: MatchRules; index: number; carry: { score: boolean; loadout: boolean }; fill?: number } | null = null;
  /** The map rotation: which maps of our suite it may name, the built-in presets, and the list itself. */
  const lookup = suiteLookup(mapsDir);
  const rotationPresets = readRotationPresets(mapsDir, lookup);
  const rotation = new MapRotation([], { shuffle: opts.rotationShuffle });
  /** Between matches: the next-map vote (on unless MAP_VOTE is off), the one open now, and our suite's maps for it. */
  let voteOn = opts.mapVote !== false;
  let vote: MapVote | null = null;
  const pool = suitePool(mapsDir);
  // Read the suite's caps in the background a while after starting (the first vote then has them to hand).
  const warmTimer = setTimeout(() => voteOn && !stopped && pool.warm(), 20_000);
  warmTimer.unref?.();
  const nameOf = (id: string) => lookup(id)?.name ?? id;
  /**
   * Set the rotation from config items or a command's entries; what's dropped is logged. A list where nothing
   * can be played here (but something was asked for) changes nothing: returns why, else null.
   */
  const setRotation = (raw: readonly unknown[]): string | null => {
    const ex = expandRotation(raw, rotationPresets);
    const v = validateRotation(ex.items, lookup);
    const dropped = [...ex.dropped, ...v.dropped];
    for (const d of dropped) console.warn(`[rotation] dropped: ${d}`);
    if (raw.length && !v.entries.length) return `None of those can be played here: ${dropped.join('; ')}`;
    rotation.set(v.entries, { map: map.metadata.id, mode: match.rules.mode });
    return null;
  };
  if (opts.rotation?.length) {
    setRotation(opts.rotation);
    const up = rotation.peek();
    console.log(`[rotation] ${rotation.entries.length} map${rotation.entries.length === 1 ? '' : 's'}${rotation.shuffle ? ', shuffled' : ''}${up ? `; next: ${nameOf(up.entry.map)} (${MODE_LABELS[up.entry.mode]})` : ''}`);
  }
  /** The admin's view: the match's settings and the rotation. */
  const hostSettings = () => ({ ...control.state(), rotation: { ...rotation.state(nameOf), vote: voteOn } });
  /** The token compared in constant time (as hashes, so lengths don't matter). */
  let adminHash = opts.adminToken ? createHash('sha256').update(opts.adminToken).digest() : null;
  const isAdminToken = (token: string | undefined) => !!adminHash && !!token && timingSafeEqual(adminHash, createHash('sha256').update(token).digest());

  const send = (c: Client, msg: ServerMessage | string) => {
    const data = typeof msg === 'string' ? msg : JSON.stringify(msg);
    c.bytesOut += c.conn.send(data) ?? data.length;
  };
  const broadcast = (msg: ServerMessage) => {
    const data = JSON.stringify(msg);
    for (const c of clients) if (c.slot !== null) send(c, data);
  };

  /** Keep humans + bots at the fill target: bots leave when humans join and return when they go. */
  bots.rebalance(control.fill);
  const hostState = (c: Client) => send(c, { t: 'host', state: hostSettings() });
  const refreshAdmins = () => {
    for (const c of clients) if (c.admin && c.slot !== null) hostState(c);
  };
  /** A new round began with the rules saved for the next match (Save for next match): everyone's HUD and the admins' panels follow. */
  const watchNextRules = (c: InstanceType<typeof HostControl>) =>
    (c.onNextRules = () => {
      broadcast({ t: 'rules', rules: match.rules });
      refreshAdmins();
    });
  watchNextRules(control);
  const notice = (text: string) => {
    console.log(`[admin] ${text}`);
    broadcast({ t: 'notice', text });
  };
  const event = (line: string) => opts.onEvent?.(line);
  const clientAt = (slot: number) => [...clients].find((c) => c.slot === slot);
  /** Remove a player: they are told why, their place goes back to a bot. */
  const kick = (target: Client, reason: string) => {
    target.gone = true;
    send(target, { t: 'reject', reason });
    target.conn.close(4003, 'kicked');
  };
  /** The team a slot plays for (null: free-for-all, or out of play spectating). */
  const teamOf = (slot: number | null) => (slot !== null && match.teams ? (match.slots[slot]?.faction ?? null) : null);
  /**
   * A line of text chat (docs/MULTIPLAYER_PROTOCOL.md section 29): through the gate (limits, filter), then to
   * everyone, or to the sender's team; a refused line's reason goes back to the sender alone.
   */
  const relayChat = (from: Client, raw: string, toTeam: boolean) => {
    const verdict = chat.say(from.slot!, raw);
    if (!verdict.ok) return void (verdict.why && send(from, { t: 'chat', s: CHAT_SYSTEM, x: verdict.why }));
    const team = teamOf(from.slot);
    const tm = toTeam && !!team;
    const data = JSON.stringify({ t: 'chat', s: from.slot!, x: verdict.text, ...(tm ? { tm: 1 } : {}) } satisfies ServerMessage);
    for (const c of clients) if (c.slot !== null && chatHears(tm, team, teamOf(c.slot))) send(c, data);
  };
  /** Any admin's command (in-game, console, /host): run it and tell everyone what changed. Returns the error, or null. */
  const runCommand = (cmd: HostCommand, by: string): string | null => {
    if (cmd.c === 'map') {
      const m = suiteMap(cmd.map);
      if (!m) return `"${cmd.map}" is not a map of our suite`;
      if (travel) return 'Already changing map';
      const next = rulesForTravel(travelRules(), m, travelFill(), cmd.mode, travelTeamSize());
      travel = { atTick: match.tick + HOST_TRAVEL_TICKS, map: m, rules: next.rules, index: playIndex, carry: { score: false, loadout: false }, fill: next.fill };
      notice(travelNotice(m.metadata.name, next.rules.mode));
      return null;
    }
    if (cmd.c === 'rotation') {
      const refused = cmd.entries ? setRotation(cmd.entries) : null;
      if (refused) return refused;
      if (cmd.shuffle !== undefined) rotation.setShuffle(cmd.shuffle);
      if (cmd.vote !== undefined && cmd.vote !== voteOn) {
        voteOn = cmd.vote;
        event(`${by} turned the next-map vote ${voteOn ? 'on' : 'off'}`);
      }
      const up = rotation.peek();
      event(`${by} set the map rotation: ${rotation.entries.length} map${rotation.entries.length === 1 ? '' : 's'}${rotation.shuffle ? ', shuffled' : ''}${up ? `, next ${nameOf(up.entry.map)} (${MODE_LABELS[up.entry.mode]})` : ' (matches replay)'}`);
      refreshAdmins();
      return null;
    }
    if (cmd.c === 'skip') {
      if (travel) return 'Already changing map';
      const up = rotation.peek();
      if (!up) return 'The rotation is empty: add maps to it first';
      const m = suiteMap(up.entry.map);
      if (!m) return `${nameOf(up.entry.map)} didn't load`;
      rotation.advance();
      const next = travelTo(m, up.entry.mode, match.tick + HOST_TRAVEL_TICKS);
      notice(travelNotice(m.metadata.name, next.mode));
      event(`${by} skipped to the rotation's next map`);
      refreshAdmins();
      return null;
    }
    // Restart with rules waiting for the next match: a fresh match on this map (everyone comes along).
    if (cmd.c === 'restart' && managed && nextPending.size) {
      if (travel) return 'Already changing map';
      travelTo(map, match.rules.mode, match.tick + HOST_TRAVEL_TICKS);
      notice(`${by} restarted the match with new rules`);
      event(`${by} restarted the match with new rules (${[...nextPending].join(', ')})`);
      return null;
    }
    // In-game admins' rule changes are the server's rules too (they last past this match).
    if (managed && cmd.c === 'rules') {
      const r = cmd.rules;
      const mode = match.rules.mode;
      const put = (key: string, v: unknown) => (serverRules = setServerRule(serverRules, key, v, { mode }));
      if (r.scoreLimit !== undefined) put('score', Math.max(0, Math.min(SCORE_LIMIT_MAX, Math.round(r.scoreLimit))));
      if (r.timeLimitSeconds !== undefined) put('time', Math.max(0, Math.min(120, Math.round(r.timeLimitSeconds / 60))));
      if (r.respawnDelayTicks !== undefined) put('respawn', Math.max(0, Math.min(30, Math.round(r.respawnDelayTicks / TICK_RATE))));
      if (r.friendlyFire !== undefined) put('ff', r.friendlyFire);
      if (r.mixPickups !== undefined) put('mix', r.mixPickups);
      if (r.dropWeapons !== undefined) put('drops', r.dropWeapons);
      if (r.weaponSet !== undefined) put('set', r.weaponSet ?? undefined);
    }
    if (managed && cmd.c === 'bots' && cmd.style) serverRules = setServerRule(serverRules, 'style', cmd.style, { mode: match.rules.mode });
    if (managed && cmd.c === 'bots' && cmd.cast !== undefined) serverRules = setServerRule(serverRules, 'cast', cmd.cast === null ? undefined : castRuleValue(cmd.cast), { mode: match.rules.mode });
    if (cmd.c === 'kick' || cmd.c === 'ban') {
      const target = clientAt(cmd.slot);
      if (!target?.who) return 'No such player (bots come and go by themselves: change the players instead)';
      const why = cmd.reason ? `: ${cmd.reason}` : '';
      if (cmd.c === 'ban') {
        opts.onBan?.(target.who, cmd.minutes ?? 0, cmd.reason ?? '', by);
        event(`${by} banned ${target.who.name}${cmd.minutes ? ` for ${cmd.minutes} min` : ''}${why}`);
        kick(target, `You were banned from this server${why}`);
      } else {
        event(`${by} kicked ${target.who.name}${why}`);
        kick(target, `You were kicked by the admin${why}`);
      }
      notice(`${target.who.name} was ${cmd.c === 'ban' ? 'banned' : 'kicked'}`);
      return null;
    }
    const r = control.apply(cmd);
    if (r.error) return r.error;
    if (r.notice) notice(r.notice);
    // A restart that put the waiting rules in play, or a live rule: everyone's HUD (score limit, timer) follows.
    if (cmd.c === 'restart' || cmd.c === 'rules') broadcast({ t: 'rules', rules: match.rules });
    broadcast({ t: 'roster', players: match.roster() });
    refreshAdmins();
    return null;
  };
  /** An in-game admin's command. */
  const hostCommand = (client: Client, cmd: HostCommand) => {
    if (!client.admin) return send(client, { t: 'host', state: null, error: adminHash ? 'Only the server admin can change the match (pause menu → Server admin)' : 'This server has no admin (ADMIN_TOKEN is not set)' });
    if ((cmd.c === 'kick' || cmd.c === 'ban') && cmd.slot === client.slot) return send(client, { t: 'host', state: hostSettings(), error: "You can't kick yourself" });
    const error = runCommand(cmd, `Admin ${client.who?.name ?? ''}`.trim());
    if (error) return send(client, { t: 'host', state: hostSettings(), error });
  };

  let stopped = false;
  /** Humans playing now (not bots). */
  const humans = () => [...clients].filter((c) => c.slot !== null).length;
  const joinsBy = new KeyedLimiter({ perMinute: JOIN_LIMITS.perMinute, burst: JOIN_LIMITS.perMinute });
  const joinsAll = new KeyedLimiter({ perMinute: JOIN_LIMITS.totalPerMinute, burst: JOIN_LIMITS.totalPerMinute });
  let maxPlayers = Math.max(1, Math.min(opts.maxPlayers ?? MAX_PLAYER_SLOTS, MAX_PLAYER_SLOTS));

  /** A player's connection, from the WebSocket listener or the Host Service's WebRTC links: hello, then play. */
  function accept(conn: PlayerConn): void {
    if (stopped) return conn.close(1001, 'server stopping');
    if ([...clients].filter((c) => c.slot === null).length >= JOIN_LIMITS.pending) return conn.close(4005, 'busy');
    const client: Client = { conn, slot: null, stream: new SnapshotStream(), bytesOut: 0, admin: false, badTokens: 0, guard: new MessageGuard(), heardAt: Date.now() };
    clients.add(client);
    const helloTimer = setTimeout(() => conn.close(4000, 'hello timeout'), HELLO_TIMEOUT_MS);

    conn.onMessage((text) => {
      if (!clients.has(client)) return;
      client.heardAt = Date.now();
      // A flood (a ping or input spam) is dropped, and a client that keeps it up is disconnected.
      const verdict = client.guard.check();
      if (verdict === 'kick') return void conn.close(4008, 'too many messages');
      if (verdict === 'drop') return;
      const msg = parseClientMessage(text);
      if (!msg) return;
      if (msg.t === 'hello') {
        if (client.slot !== null) return;
        clearTimeout(helloTimer);
        if (msg.protocol !== PROTOCOL_VERSION) {
          send(client, { t: 'reject', reason: `protocol ${msg.protocol} unsupported (server speaks ${PROTOCOL_VERSION})` });
          conn.close(4001, 'protocol');
          return;
        }
        // A player whose game can't read this map (an older build) is told so now, before they take a place or retire
        // a working connection of the same browser (GPT audit MV01/MV02; owner, 2026-12-15).
        const tooNew = mapFormatRefusal(map.formatVersion, msg.mf);
        if (tooNew) {
          event(`refused ${joinName(msg.name)}: map format v${map.formatVersion}, reads v${msg.mf ?? `${MF_INTRODUCED} at most`}`);
          send(client, { t: 'reject', reason: tooNew });
          conn.close(MAP_FORMAT_CLOSE, 'format');
          return;
        }
        // Signed in with a username: that's their name here, as a verified account. Everyone else plays as a guest under the name they typed.
        const proof = msg.ticket ? (opts.verifyTicket?.(msg.ticket) ?? null) : null;
        const sub = proof?.sub;
        const name = proof?.name ?? joinName(msg.name);
        const address = conn.address?.();
        const who: PlayerIdentity = { name, ...(sub ? { sub } : {}), ...(msg.pk ? { pk: msg.pk } : {}), ...(address ? { address } : {}) };
        // One network, one browser: a few joins a minute, a few people at once; and not too many joins in all.
        // This computer (tests, players on the server's own machine) isn't a network to limit.
        const own = !!address && /^(127\.|::1$|::ffff:127\.)/.test(address);
        const by = address && !own ? address : msg.pk ? `pk:${msg.pk}` : null;
        const refuse = (reason: string, code: number) => {
          event(`refused ${name}: ${reason}`);
          send(client, { t: 'reject', reason });
          conn.close(code, 'limit');
        };
        // One policy for the same browser (or account) joining again (GPT audit N07): find its old connection first
        // (a reconnect after a drop the server hasn't noticed yet, or a second tab), check this one may join at all,
        // and only then retire the old one. Its place is this connection's, even at the player cap.
        const key0 = awayKey(who);
        const old = key0 ? [...clients].find((c) => c !== client && c.slot !== null && awayKey(c.who) === key0) : undefined;
        // The host's own cap on people (its upload carries every player's stream); bots fill the rest. A handoff from
        // the old connection adds nobody. Once the old link has closed, its place waits for this browser, but another
        // player who got in meanwhile has the room: "full, try again" (owner, 2026-12-15).
        if (humans() - (old ? 1 : 0) >= maxPlayers) {
          event(`refused ${name}: server full`);
          send(client, { t: 'reject', reason: `server full (${maxPlayers} players)` });
          conn.close(4002, 'full');
          return;
        }
        if (!joinsAll.allow('all') || (by !== null && !joinsBy.allow(by))) return refuse('Too many people are joining right now: try again in a minute', 4011);
        if (address && !own && [...clients].filter((c) => c !== client && c !== old && c.slot !== null && c.who?.address === address).length >= JOIN_LIMITS.perAddress) {
          return refuse(`At most ${JOIN_LIMITS.perAddress} players from one network`, 4012);
        }
        // Refused (the ban list): the player whose key it carries keeps playing (a guest key proves nothing).
        const banned = opts.admission?.(who);
        if (banned) {
          event(`refused ${name}${sub ? ' (signed in)' : ''}: ${banned}`);
          send(client, { t: 'reject', reason: banned });
          conn.close(4004, 'banned');
          return;
        }
        // Now the old connection goes, its place kept for this one to take back. Its tab is told why and stays out
        // (a reject is final: rejoinPolicy.ts), so two tabs never trade the place to and fro.
        if (old) {
          clients.delete(old);
          bots.hold(old.slot!, 'dropped', key0, control.fill);
          send(old, { t: 'reject', reason: REPLACED_REASON });
          old.conn.close(4010, REPLACED_REASON);
        }
        // Back after a dropped connection: their kept place (a bot was playing it). Else take over a bot
        // where it stands (team that needs a player), or a free slot.
        const key = awayKey(who);
        const back = key ? bots.reclaim(key, name) : null;
        // The map's player cap for this mode (MapMaker's, else the automatic one): bots fill up to it, people too.
        // (Or the match's size, when the admin set more.)
        const cap = Math.max(mapPlayerCaps(map, match.rules.mode).max, control.fill);
        if (!back && placesTaken(match) >= cap) return refuse(`match full (${map.metadata.name} takes ${cap} players in ${MODE_LABELS[match.rules.mode]})`, 4002);
        const player = back ?? bots.join(name, msg.look, control.fill, msg.party, key ? [key] : []);
        if (!player) {
          send(client, { t: 'reject', reason: 'server full' });
          conn.close(4002, 'full');
          return;
        }
        client.slot = player.slot;
        client.who = who;
        // Their career rank (content/ranks.ts): only passed on in the roster, for the badges.
        if (msg.rx !== undefined) player.rankPoints = msg.rx;
        // Their emblem and title (player profiles, Phase 2): cosmetic, passed on in the roster.
        player.emblem = msg.em;
        player.title = msg.tt;
        // Their optic choice per gun (sim/opticChoice.ts): on the roster, so everyone draws the optic they picked.
        match.setOptics(player.slot, msg.op);
        const at = !back ? opts.startAt?.[name] : undefined;
        if (at) match.startHere(player, { pos: { x: at.pos[0], y: at.pos[1], z: at.pos[2] }, yaw: at.yaw, pitch: at.pitch ?? 0 });
        player.account = !!proof?.name;
        event(`${name} ${back ? 'is back' : 'joined'} (${sub ? 'signed in' : 'guest'}${address ? `, ${address}` : ''}) as slot ${player.slot}`);
        if (back) notice(`${name} is back`);
        // Back from a map change: pick up your score and weapons.
        const carryAt = carryKey(key, player.name);
        const carry = back ? undefined : carried.get(carryAt);
        if (carry) {
          match.applyCarry(player, carry);
          carried.delete(carryAt);
        }
        send(client, {
          t: 'welcome',
          protocol: PROTOCOL_VERSION,
          slot: player.slot,
          maxSlots: MAX_PLAYER_SLOTS,
          tickRate: TICK_RATE,
          snapshotInterval: SNAPSHOT_INTERVAL_TICKS,
          map,
          rules: match.rules,
          sc: match.scenario.fullState(),
          dedicated: true,
          spectate: 1,
          ts: 1,
          ch: 1,
          ...(lan.length ? { lan } : {}),
        });
        broadcast({ t: 'roster', players: match.roster() });
        // Between matches: the vote as it stands.
        if (vote) send(client, { t: 'vote', v: vote.state(match.tick) });
        if (motd) send(client, { t: 'notice', text: motd });
        client.admin = isAdminToken(msg.admin);
        if (client.admin) hostState(client);
      } else if (msg.t === 'admin' && client.slot !== null) {
        if (isAdminToken(msg.token)) {
          client.admin = true;
          hostState(client);
        } else {
          send(client, { t: 'host', state: null, error: 'Wrong admin token' });
          if (++client.badTokens >= MAX_BAD_TOKENS) conn.close(4006, 'admin');
        }
      } else if (msg.t === 'host' && client.slot !== null) {
        hostCommand(client, msg.cmd);
      } else if (msg.t === 'input' && client.slot !== null) {
        // An idle player's place goes back to them the moment they play.
        if (bots.input(client.slot, msg.inputs)) {
          notice(`${client.who?.name ?? 'A player'} is back`);
          broadcast({ t: 'roster', players: match.roster() });
        }
      } else if (msg.t === 'spectate' && client.slot !== null) {
        // Spectate by choice (a bot fills the place), or join play again (a bot gives way).
        const name = client.who?.name ?? 'A player';
        if (msg.on ? bots.spectate(client.slot, control.fill) : bots.rejoin(client.slot, control.fill)) {
          event(`${name} ${msg.on ? 'is spectating' : 'joined play again'}`);
          notice(msg.on ? `${name} is spectating` : `${name} joined the game`);
          broadcast({ t: 'roster', players: match.roster() });
        }
      } else if (msg.t === 'optics' && client.slot !== null) {
        // New optic choices mid-match (pause menu → Settings → Optic): everyone draws them from the roster.
        if (match.setOptics(client.slot, msg.op)) broadcast({ t: 'roster', players: match.roster() });
      } else if (msg.t === 'team' && client.slot !== null) {
        // Switch team at the next spawn (the match checks the teams stay even; a msg event tells the player).
        match.switchTeam(client.slot, msg.i);
      } else if (msg.t === 'chat' && client.slot !== null) {
        relayChat(client, msg.x, msg.tm === 1);
      } else if (msg.t === 'vote' && client.slot !== null) {
        // People vote (bots don't); a later vote replaces an earlier one.
        if (vote?.cast(client.slot, msg.i)) broadcast({ t: 'vote', v: vote.state(match.tick) });
      } else if (msg.t === 'ready' && client.slot !== null) {
        client.loaded = true;
        match.ready(client.slot);
      } else if (msg.t === 'ping') {
        if (msg.rtt !== undefined) client.rtt = msg.rtt;
        send(client, { t: 'pong', id: msg.id, ct: msg.ct });
      }
    });

    conn.onClose(() => {
      clearTimeout(helloTimer);
      if (!clients.delete(client)) return;
      if (client.slot !== null) chat.forget(client.slot);
      if (client.slot !== null && vote?.forget(client.slot)) broadcast({ t: 'vote', v: vote.state(match.tick) });
      if (client.slot !== null && !stopped) {
        // Dropped (not kicked): a bot plays their place, kept for them a while (their next connection takes it back).
        const kept = client.gone ? (bots.leave(client.slot, control.fill), false) : bots.hold(client.slot, 'dropped', awayKey(client.who), control.fill);
        event(`${client.who?.name ?? 'a player'} ${kept ? `dropped: their place is kept ${AWAY.holdSeconds} s` : 'left'}`);
        // Otherwise a bot takes the leaver's place where they were (unless botTakeBack is off).
        broadcast({ t: 'roster', players: match.roster() });
      }
    });
  }

  const listener =opts.port === null ? null : await listen(opts.port, opts.host, () => info(), accept);
  const port = listener?.port ?? 0;
  const lan = listener ? lanAddresses(port) : [];
  function info(): ServerInfo {
    const all = match.combatants();
    return {
      game: 'tiletrigger',
      version: PROTOCOL_VERSION,
      mf: map.formatVersion,
      name: opts.name ?? `${map.metadata.name} server`,
      map: map.metadata.name,
      mode: match.rules.mode,
      players: all.filter((c) => c.kind === 'human').length,
      bots: all.filter((c) => c.kind === 'bot').length,
      max: MAX_PLAYER_SLOTS,
      addresses: lan.length ? lan : listener ? [`ws://localhost:${port}`] : [],
    };
  }
  const discovery = opts.lanDiscovery ? await answerDiscovery(info, typeof opts.lanDiscovery === 'number' ? opts.lanDiscovery : undefined).catch((e: Error) => (console.warn(`[lan] no LAN discovery: ${e.message}`), null)) : null;

  const sendSnapshots = () => {
    const ev = pendingEvents;
    pendingEvents = [];
    // Everything but the per-recipient ack, private state and (in big matches) far players is shared:
    // encodeSnapshots serialises the pieces once and gives each client its own copy.
    const body = match.snapshot(ev);
    const to = [...clients].filter((c): c is Client & { slot: number } => c.slot !== null);
    const texts = encodeSnapshots(body, to.map((c) => ({ slot: c.slot, ack: match.slots[c.slot]?.lastSeq ?? 0, me: match.privateState(c.slot), stream: c.stream })));
    let total = 0;
    let n = 0;
    let most = 0;
    to.forEach((c, i) => {
      send(c, texts[i]!);
      total += texts[i]!.length;
      most = Math.max(most, texts[i]!.length);
      n++;
    });
    if (n) stats.recordSnapshot(total / n, most);
  };

  // Fixed-rate loop that catches up after hiccups instead of drifting.
  const tickMs = 1000 / TICK_RATE;
  let nextTickAt = performance.now();
  let lastStatsAt = performance.now();
  let pingRounds = 0;
  let timer: NodeJS.Timeout;

  /** A won co-op map moves on: the "Next map" it named (checked against our suite), else the playlist's next. */
  const planTravel = (next: string | undefined) => {
    const list = opts.playlist;
    const at = list ? playlistNext(list, playIndex) : null;
    const id = next ?? (list && at !== null ? list.maps[at]!.map : null);
    if (!id) return;
    const m = suiteMap(id);
    if (!m) return void console.warn(`[chain] "${id}" is not a map of our suite: staying on ${map.metadata.name}`);
    const entry = list && at !== null && list.maps[at]!.map === id ? list.maps[at]! : null;
    travel = {
      atTick: match.tick + Math.max(30, match.rules.intermissionTicks - 30),
      map: m,
      rules: chainRules(m, entry?.mode),
      index: entry ? at! : playIndex,
      carry: list?.carry ?? { score: true, loadout: true },
    };
  };
  /**
   * The rotation moves on to `m` in `mode` (at the end of a match, or skipped to): the host's own settings and
   * players carry over (rulesForTravel), scores and weapons don't. Returns the rules it will play.
   */
  const travelTo = (m: MapDocument, mode: GameMode, atTick: number): MatchRules => {
    const next = rulesForTravel(travelRules(), m, travelFill(), mode, travelTeamSize());
    travel = { atTick, map: m, rules: next.rules, index: playIndex, carry: { score: false, loadout: false }, fill: next.fill };
    return next.rules;
  };
  /** A match ended with nowhere else to go: the rotation's next map after the scoreboard (and everyone is told where). */
  const planRotation = (ev: Extract<GameEvent, { e: 'round_end' }>) => {
    // Past maps too small for the people here (their player cap for the mode: MapMaker's, else the automatic one).
    const people = humans();
    const up = rotation.peekFitting((e) => {
      const m = suiteMap(e.map);
      return !!m && mapPlayerCaps(m, e.mode).max >= people;
    });
    if (!up) return;
    const m = suiteMap(up.entry.map);
    if (!m) return void console.warn(`[rotation] ${up.entry.map} didn't load: replaying ${map.metadata.name}`);
    rotation.advance();
    const rules = travelTo(m, up.entry.mode, match.tick + Math.max(30, match.rules.intermissionTicks - 30));
    ev.up = { map: m.metadata.name, mode: rules.mode };
    event(`next map: ${m.metadata.name} (${MODE_LABELS[rules.mode]})`);
    refreshAdmins();
  };
  /**
   * A match ended with nowhere else to go, and the vote is on: two or three of our maps that fit the people here
   * (the rotation's next first), the scoreboard held while everyone votes. False when there's no vote to have
   * (off, or fewer than two maps fit): the rotation goes on as before.
   */
  const planVote = (): boolean => {
    if (!voteOn) return false;
    const people = humans();
    const fits = (e: RotationEntry) => {
      const m = pool.entry(e.map, e.mode);
      return !!m && m.max >= people;
    };
    // Past rotation maps too small for the people here, as the rotation itself would go.
    const up = rotation.peekFitting(fits);
    const ahead = up ? rotation.upcomingEntries().flatMap((e) => pool.entry(e.map, e.mode) ?? []) : [];
    const options = pickVoteOptions({ rotation: ahead, suite: pool.forMode(match.rules.mode), current: map.metadata.id, people });
    if (options.length < 2) return false;
    vote = new MapVote(options, match.tick + VOTE_SECONDS * TICK_RATE, null);
    match.holdIntermission(match.tick + MapVote.ticks() + TICK_RATE);
    broadcast({ t: 'vote', v: vote.state(match.tick) });
    event(`vote for the next map: ${options.map((o) => o.name).join(', ')}`);
    return true;
  };
  /** The vote closed: travel to its winner after a moment on screen. */
  const voteClosed = () => {
    const v = vote!;
    const won = v.winner!;
    broadcast({ t: 'vote', v: v.state(match.tick) });
    const m = suiteMap(won.map);
    if (!m) {
      console.warn(`[vote] ${won.map} didn't load: replaying ${map.metadata.name}`);
      vote = null;
      return;
    }
    // A rotation map: the rotation carries on after it.
    rotation.moveTo(won);
    travelTo(m, won.mode, match.tick + VOTE_RESULT_SECONDS * TICK_RATE);
    match.holdIntermission(match.tick + VOTE_RESULT_SECONDS * TICK_RATE + TICK_RATE);
    event(`next map (voted): ${m.metadata.name} (${MODE_LABELS[won.mode]})`);
    refreshAdmins();
  };
  /** Change map: everyone gets `travel` and reconnects to the new match, keeping what the chain carries. */
  const doTravel = () => {
    const t = travel!;
    travel = null;
    vote = null;
    carried = new Map();
    for (const c of match.combatants()) {
      if (c.kind !== 'human') continue;
      const all = match.carryOf(c);
      // Their key: their connection's, else the one their held place waits for (dropped just before the change).
      const key = awayKey([...clients].find((x) => x.slot === c.slot)?.who) ?? c.away?.key ?? null;
      carried.set(carryKey(key, c.name), { ...(t.carry.score ? { kills: all.kills, deaths: all.deaths } : {}), ...(t.carry.loadout ? { weapons: all.weapons } : {}) });
    }
    for (const c of clients) {
      if (c.slot !== null) send(c, { t: 'travel', map: t.map.metadata.name });
      c.slot = null;
      c.conn.close(4005, 'travel');
    }
    pendingEvents = [];
    match.destroy();
    map = t.map;
    playIndex = t.index;
    const next = forMatch(t.rules, map, t.fill ?? control.fill);
    match = new Match(map, next.rules, opts.seed ?? Date.now() % 100000, { startGate: opts.startGate ?? true, propMeshes: readPropMesh });
    nextPending = new Set();
    bots = new BotFiller(match, bots.skill, { takeBack: opts.botTakeBack, botSet: bots.hostSet });
    control = new HostControl(match, bots, next.fill, 'Admin');
    cappedFill = next.fill;
    watchNextRules(control);
    bots.rebalance(control.fill);
    // A map the owner published since is picked up from here on.
    lookup.forget();
    console.log(`[chain] now playing ${map.metadata.name}`);
  };

  // The per-tick breakdown: simProfile's sections each tick, summed into the second (and kept for a spike's line).
  const split = opts.tickSplit !== false;
  if (split) {
    simProfile.reset();
    simProfile.on = true;
  }
  const spikeLog = opts.spikeLog ? new SpikeLog(opts.spikeLog) : null;
  const loop = () => {
    if (stopped) return;
    const now = performance.now();
    let ran = 0;
    while (now >= nextTickAt && ran < 5) {
      const t0 = performance.now();
      // (Another server in this process, a test's, may have reset it: on again.)
      if (split) simProfile.on = true;
      const events = match.step();
      pendingEvents.push(...events);
      for (const ev of events) {
        if (ev.e !== 'round_end') continue;
        if (ev.outcome === 'victory') planTravel(ev.next);
        // Nowhere to go from a chain: a vote on the next map, else the rotation's next (an empty rotation replays, as before).
        if (!travel && !planVote()) planRotation(ev);
        const top = [...match.combatants()].filter((c) => c.kind !== 'npc').sort((a, b) => b.kills - a.kills)[0];
        event(`match over on ${map.metadata.name}: ${ev.team ? `team ${ev.team} wins` : ev.winner !== null ? `${match.slots[ev.winner]?.name ?? 'someone'} wins` : 'a draw'}${top ? ` (top: ${top.name}, ${top.kills} kills)` : ''}`);
      }
      // A team switch took effect: everyone's roster says the new team.
      if (match.teamMoved !== teamMoved) {
        teamMoved = match.teamMoved;
        broadcast({ t: 'roster', players: match.roster() });
      }
      // A new bot set swaps in a bot every quarter second (every screen builds the new characters in turn).
      if (bots.settling && match.tick % Math.round(TICK_RATE / 4) === 0 && bots.stage(control.fill)) {
        broadcast({ t: 'roster', players: match.roster() });
        if (!bots.settling) refreshAdmins();
      }
      let snapMs = 0;
      if (match.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
        const s0 = performance.now();
        sendSnapshots();
        snapMs = performance.now() - s0;
        if (split) simProfile.add('snapshot', snapMs);
      }
      if (vote && !vote.closed) {
        // The scoreboard stays up until the vote has had its time and the winner its moment.
        match.holdIntermission(vote.planned + (VOTE_RESULT_SECONDS + 1) * TICK_RATE);
        if (vote.tick(match.tick, match.intermissionEnds)) voteClosed();
        else if (match.tick % TICK_RATE === 0) broadcast({ t: 'vote', v: vote.state(match.tick) });
      }
      if (travel && match.tick >= travel.atTick) doTravel();
      const took = performance.now() - t0;
      stats.recordTick(took, match.lastAiMs);
      if (split) {
        stats.absorb(simProfile.ms);
        if (took > tickMs) {
          stats.recordSpike();
          const r = (v: number) => Math.round(v * 100) / 100;
          const all = match.combatants();
          spikeLog?.write({
            map: map.metadata.name,
            tick: match.tick,
            ms: r(took),
            budgetMs: r(tickMs),
            ai: r(match.lastAiMs),
            snapshot: r(snapMs),
            bots: all.filter((c) => c.kind === 'bot').length,
            alive: all.filter((c) => c.kind === 'bot' && c.alive).length,
            humans: all.filter((c) => c.kind === 'human').length,
            events: events.length,
            sections: Object.fromEntries([...simProfile.ms].map(([k, v]) => [k, r(v)])),
            counts: Object.fromEntries(simProfile.n),
          });
        }
        simProfile.reset();
      }
      nextTickAt += tickMs;
      ran++;
    }
    if (ran > 1) stats.recordLate(ran - 1);
    // Too far behind: drop the backlog rather than spiralling.
    if (now - nextTickAt > tickMs * 10) nextTickAt = now;

    if (now - lastStatsAt >= 1000) {
      const elapsed = (now - lastStatsAt) / 1000;
      lastStatsAt = now;
      const connected = [...clients].filter((c) => c.slot !== null);
      const bytes = connected.reduce((s, c) => s + c.bytesOut, 0);
      for (const c of clients) c.bytesOut = 0;
      const all = match.combatants();
      const summary = stats.flush({
        bytesPerSecPerClient: connected.length ? bytes / connected.length / elapsed : 0,
        humans: all.filter((c) => c.kind === 'human').length,
        bots: all.filter((c) => c.kind === 'bot').length,
      });
      broadcast({ t: 'stats', ...summary });
      opts.onStats?.(StatsWindow.format(summary), summary);
      // Away players: warn the idle, hand idle places to bots, end holds that ran out; close silent connections.
      const away = bots.watch(control.fill, new Set(connected.map((c) => c.slot!)), afkSeconds, idleKickMinutes);
      for (const slot of away.warn) {
        const c = clientAt(slot);
        if (c) send(c, { t: 'notice', text: `You're idle: move or a bot plays for you in ${AWAY.warnSeconds} s` });
      }
      for (const slot of away.away) {
        const c = clientAt(slot);
        event(`${c?.who?.name ?? 'a player'} is idle: a bot plays for them`);
        notice(`${c?.who?.name ?? 'A player'} is away: a bot plays for them`);
      }
      for (const name of away.released) event(`${name} didn't come back: their place goes to a bot`);
      for (const slot of away.kick) {
        const c = clientAt(slot);
        if (!c) continue;
        event(`${c.who?.name ?? 'a player'} removed: idle for ${idleKickMinutes} min`);
        kick(c, `Removed for being idle (${idleKickMinutes} minutes)`);
      }
      if (away.away.length || away.released.length) broadcast({ t: 'roster', players: match.roster() });
      const nowMs = Date.now();
      for (const c of clients) {
        if (c.slot === null || nowMs - c.heardAt <= silentLimitMs(c)) continue;
        event(`${c.who?.name ?? 'a player'}: nothing heard for ${Math.round((nowMs - c.heardAt) / 1000)} s${c.loaded ? (c.conn.up?.() ? ' (connection up)' : '') : ' (loading)'}, closing the connection`);
        c.conn.close(4009, 'no answer');
      }
      // Every other second: each human's ping, for the scoreboard.
      if (++pingRounds % 2 === 0) {
        const p = connected.flatMap((c) => (c.rtt !== undefined ? [c.slot!, c.rtt] : []));
        if (p.length) broadcast({ t: 'pings', p });
      }
    }
    timer = setTimeout(loop, Math.max(0, nextTickAt - performance.now()));
  };
  loop();

  return {
    port,
    accept,
    get match() {
      return match;
    },
    info,
    notice: (text: string) => broadcast({ t: 'notice', text }),
    command: runCommand,
    rotation: () => ({ ...rotation.state(nameOf), vote: voteOn, items: rotation.items() }),
    mapVote: () => voteOn,
    rotationPresets,
    botSet: () => bots.hostSet,
    botSetPresets,
    rules: () => {
      const now = match.rules;
      const id = map.metadata.id;
      const waiting = new Set(nextPending);
      // Restart rules the match is waiting on (HostControl's), and any server rule that differs from what plays.
      for (const k of Object.keys(control.state().pending ?? {})) waiting.add(k === 'scoreLimit' ? 'score' : k === 'timeLimitSeconds' ? 'time' : k === 'respawnDelayTicks' ? 'respawn' : k === 'friendlyFire' ? 'ff' : k);
      for (const spec of SERVER_RULES) {
        if (spec.modes && !spec.modes(now.mode)) continue;
        const got = serverRuleFor(serverRules, spec.key, id, now.mode);
        if (got && JSON.stringify(spec.read(now)) !== JSON.stringify(spec.key === 'teamnames' || spec.key === 'teamcolors' ? (got.value as string[]).join(', ') : got.value)) waiting.add(spec.key);
      }
      return { set: JSON.parse(JSON.stringify(serverRules)) as ServerRules, now: { ...now }, map: id, pending: [...waiting] };
    },
    setRule: (key, value, by, where = {}) => {
      if (!managed) return 'This server keeps no rules of its own';
      const spec = ruleSpec(key);
      if (!spec) return `unknown rule "${key}"`;
      const mode = match.rules.mode;
      serverRules = setServerRule(serverRules, spec.key, value, { mode, ...(where.map ? { map: map.metadata.id } : {}) });
      const eff = serverRuleFor(serverRules, spec.key, map.metadata.id, mode);
      const v = eff?.value;
      const applies = !spec.modes || spec.modes(mode);
      const where_ = where.map ? ` on ${map.metadata.name}` : spec.perMode ? ` in ${MODE_LABELS[mode]}` : '';
      event(`${by} set ${spec.key} to ${value === undefined ? 'default' : JSON.stringify(value)}${where_}`);
      if (!applies) return null;
      // Live rules (and the restart ones, which then wait as the pause menu's do) go to the match now.
      if (spec.key === 'style') return runCommand({ c: 'bots', style: (v ?? 'mixed') as 'mixed' | 'arena' | 'tactical' }, by);
      if (spec.key === 'cast') return runCommand({ c: 'bots', cast: castFromRuleValue(v as string | undefined) ?? null }, by);
      if (spec.apply === 'live' || spec.apply === 'restart') {
        const base = rulesForMode(map, mode);
        const read = v === undefined ? spec.read(base) : v;
        const patch: Extract<HostCommand, { c: 'rules' }>['rules'] = {};
        if (spec.key === 'score') patch.scoreLimit = read as number;
        if (spec.key === 'time') patch.timeLimitSeconds = (read as number) * 60;
        if (spec.key === 'respawn') patch.respawnDelayTicks = Math.round((read as number) * TICK_RATE);
        if (spec.key === 'ff') patch.friendlyFire = read as 'off' | 'half' | 'on';
        if (spec.key === 'mix') patch.mixPickups = !!read;
        if (spec.key === 'drops') patch.dropWeapons = read !== false;
        if (spec.key === 'set') patch.weaponSet = typeof read === 'string' && read !== 'map' ? read : null;
        const r = control.apply({ c: 'rules', rules: patch });
        if (r.error) return r.error;
        if (r.notice) notice(r.notice.replace(/^Admin/, by));
        broadcast({ t: 'rules', rules: match.rules });
        refreshAdmins();
        return null;
      }
      nextPending.add(spec.key);
      refreshAdmins();
      return null;
    },
    setLive: (o) => {
      if (o.maxPlayers !== undefined) maxPlayers = Math.max(1, Math.min(MAX_PLAYER_SLOTS, Math.round(o.maxPlayers)));
      if (o.motd !== undefined) motd = o.motd?.trim().slice(0, 200) || null;
      if (o.afkSeconds !== undefined) afkSeconds = Math.max(0, Math.round(o.afkSeconds));
      if (o.idleKickMinutes !== undefined) idleKickMinutes = Math.max(0, Math.round(o.idleKickMinutes));
    },
    live: () => ({ maxPlayers, motd, afkSeconds, idleKickMinutes }),
    hostState: () => control.state(),
    setAdminToken: (token) => {
      adminHash = token ? createHash('sha256').update(token).digest() : null;
      // Admins logged in with the old token stay admin until they leave.
    },
    players: () =>
      [...clients].flatMap((c) => {
        const p = c.slot === null ? undefined : match.slots[c.slot];
        if (c.slot === null || !c.who) return [];
        return [{ ...c.who, slot: c.slot, team: match.teams && p ? (p.faction ?? null) : null, kills: p?.kills ?? 0, deaths: p?.deaths ?? 0, ping: c.rtt ?? null, admin: c.admin }];
      }),
    close: async () => {
      stopped = true;
      clearTimeout(warmTimer);
      pool.forget();
      if (split) simProfile.on = false;
      clearTimeout(timer);
      discovery?.close();
      for (const c of clients) c.conn.close(1001, 'server stopping');
      await listener?.close();
      match.destroy();
    },
  };
}

/**
 * The dedicated server's own listener: WebSocket play and plain HTTP GET /info
 * (so browsers on the LAN can find the game) on one port.
 */
async function listen(port: number, host: string | undefined, info: () => ServerInfo, accept: (conn: PlayerConn) => void): Promise<{ port: number; close(): Promise<void> }> {
  const http = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://server').pathname;
    res.setHeader('Access-Control-Allow-Origin', '*');
    // Chrome asks before a public page may reach a private address (Private Network Access).
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    if (req.method === 'GET' && path === '/info') {
      res.setHeader('Content-Type', 'application/json');
      return void res.end(JSON.stringify(info()));
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Tile Trigger game server: join with the game (Online → Server), or GET /info.');
  });
  // Snapshots are JSON with lots of repetition: compressing them cuts the traffic several times over
  // (browsers decompress on their own). Small messages aren't worth it.
  const wss = new WebSocketServer({ server: http, maxPayload: 64 * 1024, perMessageDeflate: { threshold: 256, zlibDeflateOptions: { level: 3 }, serverNoContextTakeover: false, clientNoContextTakeover: true } });
  wss.on('connection', (ws, req) => accept(wsConn(ws, req.socket.remoteAddress)));
  await new Promise<void>((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, host, () => resolve());
  });
  return {
    port: (http.address() as AddressInfo).port,
    close: async () => {
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((resolve) => wss.close(() => resolve()));
      await new Promise<void>((resolve) => http.close(() => resolve()));
    },
  };
}

/** A WebSocket as a PlayerConn (text frames only; binary ones are ignored). */
function wsConn(ws: WebSocket, address?: string): PlayerConn {
  return {
    address: () => address,
    send: (text) => ws.send(text),
    close: (code, reason) => ws.close(code, reason),
    onMessage: (cb) => ws.on('message', (data, isBinary) => void (!isBinary && cb(data.toString()))),
    onClose: (cb) => ws.on('close', cb),
  };
}

function readMapFile(path: string): MapDocument {
  const result = loadMap(readFileSync(path, 'utf8'));
  for (const issue of result.issues) console.warn(`[map] ${issue.severity}: ${issue.message}`);
  if (!result.ok) throw new Error(`map ${path} failed validation`);
  return result.map;
}
