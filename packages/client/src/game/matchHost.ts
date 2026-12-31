import {
  BROWSER_MAX_PLAYERS,
  BOT_DIFFICULTIES,
  BROWSER_HOST_MAX_GUESTS,
  CHECKPOINT_EVERY_SECONDS,
  CHECKPOINT_STREAM_READS,
  STANDBY_ANSWER_SECONDS,
  breakthroughToSend,
  handoffKey,
  isJoinCode,
  KeyedLimiter,
  rulesForMap,
  MAX_PLAYER_SLOTS,
  PROTOCOL_VERSION,
  REPLACED_REASON,
  mapFormatRefusal,
  modeRefusal,
  SNAPSHOT_INTERVAL_TICKS,
  TICK_RATE,
  encodeSnapshots,
  SNAPSHOT_BINARY_VERSION,
  SnapshotBinaryEncoder,
  SnapshotStream,
  getWeapon,
  initPhysics,
  parseClientMessage,
  weaponCode,
  type BotDifficulty,
  type BotSet,
  type CarryOver,
  type GameEvent,
  type GameMode,
  type HostCommand,
  type RotationCommand,
  type HostState,
  type MapDocument,
  type CheckpointVote,
  type MatchCheckpoint,
  type MatchRules,
  type PlayerInput,
  type ServerMessage,
  type SeatState,
  type VoteOption,
  MapVote,
  VOTE_RESULT_SECONDS,
  VOTE_SECONDS,
  mapPlayerCaps,
} from '@tiletrigger/shared';
import { attachPropShots, offerPropMesh } from './propShotMeshes.ts';
import { CHAT_SYSTEM, ChatRelay, chatHears, joinName } from '@tiletrigger/shared/chat';
import { Zipper } from '@tiletrigger/shared/peerZip';
import { openNavStore } from './navCache.ts';
import { perfOn } from './perfSwitches.ts';
import type { StartStage } from './startProgress.ts';
import type { BotDebugFrame, FortsMode, KothMode, LastManMode, ModeLogic, PrebuiltNav } from '@tiletrigger/shared/match';

/** How often (ticks) the bot debug view gets a frame while on: four a second. */
const BOT_DEBUG_EVERY = Math.round(TICK_RATE / 4);

/** Messages kept from a friend whose link opened before the match was ready. */
const MAX_EARLY_MESSAGES = 64;
/** Offline, the post-match card waits this long (s) for a choice before the match moves on by itself (P5). */
const HOLD_BETWEEN_SECONDS = 600;
/** How long past its pause a match waits for a page that hasn't read its end yet (MatchHost.waitForPage). */
export const PAGE_ANSWER_SECONDS = 60;

export interface LocalMatchOptions {
  name: string;
  /** The local player is signed in and `name` is their username: shown as a verified account. */
  verified?: boolean;
  /** Character look for the local player. */
  look?: string;
  /** Total players to fill with Player Bots. */
  botFill: number;
  difficulty: BotDifficulty['id'];
  /** The host's own bots (Play → Match setup → Bots, or the pause menu's Bots…), kept across map changes by the page. */
  botSet?: BotSet | null;
  rules?: MatchRules;
  /** Scenario chains: the score and weapons the local player brings from the previous map. */
  carry?: CarryOver;
  /** Split screen: this screen's other players (couchSeats.ts couchOthers), who sit down as the match starts, before any friend is back. */
  seats?: { i: number; name: string; look?: string; side?: number }[];
  /** Browser tests' deterministic mode (testMode.ts): a fixed seed, optionally an invulnerable player. Offline only. */
  test?: { seed: number; god: boolean };
  /** Host handoff: carry on the match this checkpoint describes (the host left; this browser was its successor). */
  restore?: MatchCheckpoint;
  /** This player's own key (their account, `sub:…`, or this browser's, `pk:…`): if the match is handed on, the next host keeps their place for it. */
  selfKey?: string;
  /** Most players the host may set (the page's deviceMaxPlayers: a phone hosts fewer); default BROWSER_MAX_PLAYERS. */
  maxPlayers?: number;
  /** This browser's player starts as a spectator (Match setup → Spectate): a bot plays the place; J joins the game. */
  spectate?: boolean;
  /** The party this browser's player is in (shared net/party.ts): friends whose invite link carries it join their team. */
  party?: string;
  /** This browser's player's career rank points (careerStats.ts myRankPoints): on the roster for the others' badges. */
  rankPoints?: number;
  /** This browser's player's emblem and title (player profiles, Phase 2): on the roster for everyone's scoreboard and cards. */
  emblem?: string;
  title?: string;
  /** This browser's player's optic choices (opticPrefs.ts): on the roster, so friends draw the optic they picked. */
  optics?: Record<string, string>;
  /** The Armory's Try it in the range: this browser's player holds this weapon from each spawn (Match holdOnSpawn). */
  hand?: string;
  /** A range (main.ts playRange: the Practice range and Test my loadout): its weapon picker may hand this browser's player any weapon (`hand` messages: game/rangePicker.ts). */
  range?: boolean;
  /** A solo test (a range alone, offline): a lean match (Match `lean`: no navmesh unless asked for, no bot tick, no countdown). `?perfoff=rangelean` plays it as any match. */
  lean?: boolean;
  /** MapMaker's Play from here: this browser's player starts here (feet, facing; editor/playFromHere.ts), not at a spawn. */
  startAt?: { pos: [number, number, number]; yaw: number; pitch: number };
  /**
   * MapMaker's Test: the navigation check's navmesh of the map (editor/mapChecks.ts `prebuilt`), taken instead of
   * building one when it was built from the same (Match `nav`).
   */
  nav?: PrebuiltNav | null;
  /**
   * Rigid driving for every vehicle that has it, the classic driving for all, or rigid with driving physics 3's own hull
   * solver instead of the Rapier body (`?drive=`; MatchOptions.drive).
   */
  drive?: 'classic' | 'rigid' | 'own';
  /**
   * Dual wielding in play in this match while it is still being built (`?akimbo=1`, honoured where test mode is:
   * testMode.ts allowedHere; MatchOptions.akimbo). Without it the match follows shared rules.ts akimboReady.
   */
  akimbo?: boolean;
  /** Every small splash sent as its own `explode` event (`?perfoff=splashnet`, for measuring; MatchOptions.splashNet). */
  splashNet?: boolean;
}

/** The game browser listing of a hosted match, for the successor to carry on (net/handoff.ts): its name only. */
export interface HostListing {
  name: string;
}

/** What the page reads synchronously about a match that may run elsewhere (a worker): kept up to date by the host. */
export interface HostFacts {
  state: HostState;
  rules: MatchRules;
  carry: CarryOver;
  /** Host handoff: the link (the page's id for it) of the friend named successor, once ready. */
  successor?: number;
}

/** Where a MatchHost's output goes: this browser's player, and friends' links (by the id the page gave them). */
export interface MatchHostSink {
  /** A message for this browser's player. */
  local(msg: ServerMessage): void;
  /** Text for one friend's link; `second`: in the link's second compressed stream, where it is compressed (net/peerZip.ts). */
  send(id: number, text: string, second?: boolean): void;
  /** From now on, compress what goes to this friend's link (one deflate stream, shared/net/peerZip.ts). */
  compress?(id: number): void;
  /** Close a friend's link, after `delayMs` (time for a last message to arrive). */
  close(id: number, delayMs: number): void;
  /** A friend took a player's place (slot), or left (null). */
  guest(id: number, slot: number | null): void;
  /** The host settings, rules or carry-over changed. */
  facts(f: HostFacts): void;
  /** The in-game bot debug view's frame (`?botdebug=1`: shared bots/debugView.ts), while the page has it on. */
  botdebug?(f: BotDebugFrame): void;
  /** Buffers of binary snapshots the page has read and let go of (sinkTo): written again. */
  recycle?(bufs: ArrayBuffer[]): void;
  /** The page could not read a binary snapshot: this player's snapshots as objects from now on. */
  objectsOnly?(): void;
  /** The match stopped for good (its loop threw: MatchHost.loop): the page ends it, saying why. */
  failed?(error: string): void;
  /** Where the start is (MatchHost.start): the page's loading screen says it (startProgress.ts). */
  stage?(stage: StartStage): void;
}

/**
 * Catch-up: after a late wake the loop runs at most this many ticks at once, then
 * drops the rest of the backlog (the match runs a little behind real time instead
 * of snowballing: a slow moment must not make the next frame slower still).
 */
export const MAX_CATCH_UP_TICKS = 4;
/**
 * A background tab only wakes timers about once a second: there the loop catches
 * up to real time (up to this many ticks a wake), so the bots shooting an idle or
 * tabbed-out player keep going at full speed. Nothing renders then.
 */
export const HIDDEN_CATCH_UP_TICKS = 150;

/** How the sim loop has kept up since the last reset (perf runs read it as `globalThis.__simWake`). */
export const simWake = {
  wakes: 0,
  ticks: 0,
  maxBatch: 0,
  /** Ticks dropped to resync after falling behind. */
  dropped: 0,
  /** Compressing friends' streams (ms), and the characters compressed. */
  zipMs: 0,
  zipChars: 0,
  /** Time spent ticking (ms) and the slowest single wake. */
  ms: 0,
  maxWakeMs: 0,
  /** Each tick's time (ms, the step and its snapshots), the latest 20,000: perf runs read percentiles. */
  tickMs: [] as number[],
  reset(): void {
    this.wakes = this.ticks = this.maxBatch = this.dropped = this.ms = this.maxWakeMs = this.zipMs = this.zipChars = 0;
    this.tickMs.length = 0;
  },
};
(globalThis as unknown as { __simWake: typeof simWake }).__simWake = simWake;

type MatchModule = typeof import('@tiletrigger/shared/match');
type MatchT = InstanceType<MatchModule['Match']>;
type Combatant = NonNullable<ReturnType<MatchT['addHuman']>>;

interface Remote {
  id: number;
  slot: number | null;
  /** Messages that came before the match was running (their hello comes at once). */
  early: string[] | null;
  /** The friend's own round-trip time to us (ms), from their pings: for everyone's scoreboard. */
  rtt?: number | undefined;
  /** Delta snapshots: what this friend was last sent of each player (net/interest.ts). */
  stream: SnapshotStream;
  /** The friend's browser key (hello.pk), for a ban, and to take their place back after a dropped link. */
  pk?: string;
  /** What their build reads in a checkpoint (hello.hv, net/handoff.ts CHECKPOINT_READS; 0: an older build): successors are picked by it first. */
  hv?: number;
  /** Their account, as the page checked their ticket: their username is their name, as a verified account. */
  account?: { sub: string; name?: string };
  /** When the friend's link last sent anything (ms): a silent one is closed (FRIEND_SILENT_MS). */
  heardAt: number;
  /** The friend has loaded the match (`ready`): until then a slow machine building the map may go quiet longer. */
  loaded?: boolean;
  /** When the page last saw this link's connection up (ms; linkUp): silent with the connection up is a stalled page. */
  upAt?: number;
}

/** Local players on one screen, seat 0 included (docs/SPLIT_SCREEN.md). */
export const MAX_SEATS = 4;
/** The party tag that keeps a screen's players on one team when its own player has none (net/party.ts). */
const COUCH_PARTY = 'couch';
/** A seat's name as the match shows it: trimmed, a sensible length, never empty. */
const cleanSeatName = (name: string, i: number): string => name.replace(/\s+/g, ' ').trim().slice(0, 20) || `Player ${i + 1}`;

/** The match's player cap for its mode (MapMaker's, else the automatic one), worked out once per match. */
const capOf = (map: MapDocument, rules: MatchRules): number => mapPlayerCaps(map, rules.mode).max;

/** A friend's link that sends nothing this long is closed; their place is kept for them (AWAY.holdSeconds) to reconnect. */
const FRIEND_SILENT_MS = 20_000;
/** …and one still loading the match (no `ready` yet: a slow machine building a big map can't answer meanwhile). */
const FRIEND_LOADING_SILENT_MS = 60_000;
/**
 * …and a loaded one whose connection is still up (the page says so every few seconds): its page has stalled, it
 * isn't gone. A slow machine joining a match can freeze for half a minute building shaders (seen on CI: the
 * `handoff` flow's second friend, 25–30 s), and dropping it there cost it its place in the host's checkpoint.
 */
const FRIEND_STALLED_SILENT_MS = 60_000;
/** The page's last word that a link is up counts for this long (it checks every 2 s). */
const LINK_UP_FRESH_MS = 6_000;

/** How long a friend's link may say nothing before it is closed: loading, stalled with the connection up, or silent. */
export function silentLimit(r: { loaded?: boolean; upAt?: number }, now: number): number {
  if (!r.loaded) return FRIEND_LOADING_SILENT_MS;
  return r.upAt !== undefined && now - r.upAt < LINK_UP_FRESH_MS ? FRIEND_STALLED_SILENT_MS : FRIEND_SILENT_MS;
}
/** Friends' joins per minute, in all: a burst of joins (many tabs at once) is refused. */
const FRIEND_JOINS_PER_MINUTE = 12;
/** Host handoff: a ready successor keeps the role at least this long (seconds) before a better connection takes it over. */
const SUCCESSOR_KEEP_SECONDS = 30;

/**
 * Runs the authoritative Match for this browser (offline play, MapMaker TEST,
 * Host game) and speaks the dedicated server's message protocol to the local
 * player and to friends. It knows nothing of the page: LocalTransport runs it
 * in a Web Worker (simWorker.ts), so the simulation and rendering use
 * different cores, or on the page's own thread where workers aren't available.
 */
/**
 * Host handoff: fill a fresh match from a checkpoint (BotFiller.restore: everyone in their place) and carry its clock,
 * team scores, lock and overtime on (Match.resume). Returns the successor's own player. MatchHost.start; tests.
 */
export function restoreCheckpoint(match: MatchT, bots: InstanceType<MatchModule['BotFiller']>, cp: MatchCheckpoint, fill: number, me: { name: string; look?: string }, placed: Map<number, Combatant>): Combatant {
  const mine = bots.restore(cp, fill, me, placed);
  match.resume(cp.phase, cp.timeLeft, cp.teams, cp.carry, cp.tl === 1, cp.ot === 1, cp.kt);
  // (A successor that was watching joins as anyone does who was: by its key.)
  return mine ?? bots.join(me.name, me.look, fill, undefined, (cp.lf ?? []).filter((l) => l.succ).map((l) => l.key))!;
}

export class MatchHost {
  private stopped = false;
  private timer?: ReturnType<typeof setTimeout>;
  private match?: MatchT;
  /** Ends bullets' shot shapes for the match (game/propShotMeshes.ts). */
  private detachShots: (() => void) | null = null;
  private me?: Combatant;
  private mod?: MatchModule;
  private control?: InstanceType<MatchModule['HostControl']>;
  private bots?: InstanceType<MatchModule['BotFiller']>;
  private remotes = new Map<number, Remote>();
  private readonly joins = new KeyedLimiter({ perMinute: FRIEND_JOINS_PER_MINUTE, burst: FRIEND_JOINS_PER_MINUTE });
  /** Browser keys the host banned (this game only). */
  private readonly banned = new Set<string>();
  /** Text chat's gate (net/chat.ts): per sender limits, the word filter. */
  private readonly chat = new ChatRelay();
  private hidden = false;
  private factsSent = '';
  /**
   * The map rotation's next map (display name) and mode, set by the page that keeps the rotation: a match
   * that ends says so to everyone (round_end `up`), and the page takes everyone there after the scoreboard.
   */
  private upNext: { map: string; mode: GameMode } | null = null;
  /** Between matches: the vote on the next map (the page picks the maps and travels to the winner; sim/mapVote.ts). */
  private vote: MapVote | null = null;
  private cap = Infinity;
  /** Called with the match once it runs (the page's test hooks). */
  onMatch?: (match: MatchT, me: Combatant, mod: MatchModule) => void;
  /** Ticking time and wake count, for perf probes on the page's thread: (ms, ticks) per wake, without delivery to the local player. */
  onWake?: (ms: number, ticks: number) => void;

  constructor(
    private readonly map: MapDocument,
    private readonly opts: LocalMatchOptions,
    private readonly sink: MatchHostSink,
  ) {}

  /** How long the match took to make (ms; the navmesh most of it, unless it was handed one: `Match.navReused`). */
  loadMs = 0;

  /** Load the simulation, start the match and its loop. Resolves once the welcome has gone out. */
  async start(): Promise<void> {
    this.sink.stage?.('physics');
    // The match module pulls in Recast; load it only when a local match starts.
    const [mod] = await Promise.all([import('@tiletrigger/shared/match'), initPhysics()]);
    await mod.initNavigation();
    if (this.stopped) return;
    const { Match, BotFiller, HostControl } = mod;
    const cp = this.opts.restore;
    const rules = cp?.rules ?? this.opts.rules ?? rulesForMap(this.map);
    const test = this.opts.test;
    const t0 = performance.now();
    // The navmesh kept from an earlier match of this map (this browser's storage: navCache.ts), unless MapMaker's
    // check handed one over; the match takes either only if it was built from the same (Match `nav`).
    let nav = this.opts.nav ?? null;
    let from = nav ? "the navigation check's navmesh" : '';
    // (A lean range makes no navmesh: nothing to look up or keep.)
    const store = perfOn('navcache') && !this.opts.lean ? await openNavStore(mod.navBuildId()).catch(() => null) : null;
    if (this.stopped) return;
    if (!nav && store) {
      const key = mod.mapNavKey(this.map, rules);
      const kept = await store.get(key);
      if (this.stopped) return;
      if (kept) {
        nav = { key, nav: kept };
        from = 'the navmesh kept from an earlier match';
      }
    }
    this.sink.stage?.('navmesh');
    const match = new Match(this.map, rules, test ? test.seed : Math.floor(Math.random() * 1e6), { startGate: true, nav, ...(this.opts.lean ? { lean: true } : {}), ...(this.opts.drive ? { drive: this.opts.drive } : {}), ...(this.opts.akimbo ? { akimbo: true } : {}), ...(this.opts.splashNet === false ? { splashNet: false } : {}) });
    this.loadMs = Math.round(performance.now() - t0);
    // Bullets test the map's props by their real shape as the renderer loads their models (boxes until then; nothing waits).
    this.detachShots = attachPropShots(match.physics, this.map);
    console.info(`match made in ${this.loadMs} ms (${match.lean ? 'lean range: no navmesh' : match.navReused ? from || 'the navmesh kept in this thread' : 'navmesh built'})`);
    // (The navmesh's data is the match's now: not kept a second time.)
    this.opts.nav = null;
    // A navmesh built here is kept for the next match of this map, after the welcome (writing it is no part of the start).
    const built = match.navBuilt;
    match.navBuilt = null;
    if (built && store) setTimeout(() => void store.put(built.key, built.nav), 2000);
    const bots = new BotFiller(match, BOT_DIFFICULTIES[cp?.skill ?? this.opts.difficulty], { botSet: this.opts.botSet ?? null });
    const fill = Math.min(cp?.fill ?? this.opts.botFill, MAX_PLAYER_SLOTS);
    let me: Combatant;
    if (cp) {
      // Handed on: everyone where the old host's checkpoint had them (the others' places kept for them), the clock and team scores too.
      const placed = new Map<number, Combatant>();
      me = restoreCheckpoint(match, bots, cp, fill, { name: this.opts.name, ...(this.opts.look ? { look: this.opts.look } : {}) }, placed);
      this.resumeVote(match, me, cp, placed);
      for (const key of cp.banned ?? []) this.banned.add(key);
      if (cp.listing) this.listing = { name: cp.listing.name };
    } else {
      me = match.addHuman(this.opts.name, this.opts.look)!;
      if (this.opts.party) me.party = this.opts.party;
      if (this.opts.rankPoints !== undefined) me.rankPoints = this.opts.rankPoints;
      if (this.opts.emblem) me.emblem = this.opts.emblem;
      if (this.opts.title) me.title = this.opts.title;
      if (this.opts.carry) match.applyCarry(me, this.opts.carry);
      if (this.opts.hand) match.holdOnSpawn(me, this.opts.hand);
      const at = this.opts.startAt;
      if (at) match.startHere(me, { pos: { x: at.pos[0], y: at.pos[1], z: at.pos[2] }, yaw: at.yaw, pitch: at.pitch });
    }
    me.account = !!this.opts.verified;
    // Your optic choice per gun (a handed-on match too: the checkpoint carries none).
    match.setOptics(me.slot, this.opts.optics);
    if (test?.god) me.invulnerable = true;
    // Load tests (?bots=96) start past the browser's cap; the host can't raise it further. A phone hosts fewer (opts.maxPlayers).
    const control = new HostControl(match, bots, fill, 'Host', Math.max(this.opts.maxPlayers ?? BROWSER_MAX_PLAYERS, fill));
    // The rules saved for the next match went into play as a new round began (Save for next match): everyone follows.
    control.onNextRules = () => this.rulesChanged();
    Object.assign(this, { match, me, mod, control, bots });
    this.cap = capOf(this.map, rules);
    if (!cp) bots.rebalance(control.fill);
    // Spectate from the start: out of play before the welcome, so the page opens on the spectator camera (and the
    // start gate counts the spectator, once loaded, like a player).
    if (!cp && this.opts.spectate) bots.spectate(me.slot, control.fill);
    this.onMatch?.(match, me, mod);

    this.sink.stage?.('made');
    this.sink.local({ t: 'welcome', protocol: PROTOCOL_VERSION, slot: me.slot, maxSlots: MAX_PLAYER_SLOTS, tickRate: TICK_RATE, snapshotInterval: SNAPSHOT_INTERVAL_TICKS, map: this.map, rules, sc: match.scenario.fullState(), spectate: 1, ts: 1, ch: 1, sh: 1 });
    this.sink.local({ t: 'roster', players: match.roster() });
    this.sink.local({ t: 'host', state: control.state() });
    // A vote carried over from the old host: on screen here at once (closed: the page travels to its winner).
    this.voteToAll();
    this.sendFacts();
    // This screen's other players, before the friends below: beside its first player, and nobody takes their place
    // (after a map change the friends are back long before this page has built the map and asks: seatJoin's `had`).
    if (!cp) for (const s of this.opts.seats ?? []) this.seatJoin(s.i, s.name, s.look, undefined, s.side);
    // Friends who connected before the match had loaded (after a map change, they come straight back).
    for (const r of this.remotes.values()) {
      const early = r.early ?? [];
      r.early = null;
      for (const text of early) this.message(r.id, text);
    }
    this.loop(match);
  }

  private loop(match: MatchT): void {
    let events: GameEvent[] = [];
    const tickMs = 1000 / TICK_RATE;
    let next = performance.now();
    let statsAt = next;
    let tickTotal = 0;
    let tickMax = 0;
    let aiTotal = 0;
    let ticks = 0;
    let late = 0;
    let pingRounds = 0;
    // A wake that throws ends the match, once, through the page's normal way out (GPT audit WK01): before this its next
    // wake was never set, so the ticks stopped while the page stayed in a match that no longer ran.
    const wake = () => {
      if (this.stopped) return;
      try {
        tick();
      } catch (err) {
        if (this.stopped) return;
        console.error('the match stopped: its loop threw', err);
        this.stop();
        this.sink.failed?.(`the match stopped (${(err as Error)?.message ?? String(err)})`);
      }
    };
    const tick = () => {
      const now = performance.now();
      const most = this.hidden ? HIDDEN_CATCH_UP_TICKS : MAX_CATCH_UP_TICKS;
      let n = 0;
      let localMs = 0;
      const w0 = now;
      for (; now >= next && n < most; n++) {
        const s = performance.now();
        if (this.unheard) this.waitForPage(match, this.unheard);
        const stepped = match.step();
        if (this.pageAnswers) for (const ev of stepped) if (ev.e === 'round_end' || ev.e === 'round_start') this.unheard = ev.e === 'round_end' ? { until: match.tick + match.rules.intermissionTicks + PAGE_ANSWER_SECONDS * TICK_RATE, late: false } : null;
        // A match that ends with nowhere else to go ("Next map" logic): everyone sees where the rotation goes next.
        if (this.upNext) for (const ev of stepped) if (ev.e === 'round_end' && !ev.next) ev.up = { ...this.upNext };
        events.push(...stepped);
        if (this.vote) this.tendVote(match, stepped);
        if (match.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
          const snap = match.snapshot(events);
          const l0 = performance.now();
          // this.me: the host's own player (a new one after spectating and joining again).
          const me = this.me!;
          this.sink.local({ t: 'snapshot', ack: me.lastSeq, me: match.privateState(me.slot), ...snap });
          if (this.seats.size) this.sink.local({ t: 'seats', tick: match.tick, s: this.seatStates(match) });
          localMs += performance.now() - l0;
          const guests = [...this.remotes.values()].filter((r): r is Remote & { slot: number } => r.slot !== null);
          if (guests.length) {
            // Serialise the shared part once; each guest gets its own ack, private state and (big matches) nearby players.
            const texts = encodeSnapshots(snap, guests.map((r) => ({ slot: r.slot, ack: match.slots[r.slot]?.lastSeq ?? 0, me: match.privateState(r.slot), stream: r.stream })));
            guests.forEach((r, i) => this.sink.send(r.id, texts[i]!));
          }
          events = [];
        }
        const ms = performance.now() - s;
        if (simWake.tickMs.length < 20000) simWake.tickMs.push(ms);
        tickTotal += ms;
        tickMax = Math.max(tickMax, ms);
        aiTotal += match.lastAiMs;
        ticks++;
        next += tickMs;
        if (match.tick % 30 === 0) this.sendFacts();
        if (this.botDebugOn && match.tick % BOT_DEBUG_EVERY === 0) this.sendBotDebug(match);
        // A team switch took effect: everyone's roster says the new team.
        if (match.teamMoved !== this.teamMoved) {
          this.teamMoved = match.teamMoved;
          this.rosterToAll();
        }
        // A new bot set swaps in a bot every quarter second (every screen builds the new characters in turn).
        const bots = this.bots;
        if (bots?.settling && match.tick % Math.round(TICK_RATE / 4) === 0 && this.control && bots.stage(this.control.fill)) {
          this.rosterToAll();
          if (!bots.settling) this.announce({ t: 'host', state: this.control.state() });
        }
      }
      // Host handoff: a score, overtime or the round's end goes to the successor at once (at most once a wake), not at
      // the next 3 s checkpoint, so a host lost right after it doesn't take it along (audit HC04).
      if (n && this.successor?.code && this.standing(match) !== this.standingSent) this.sendCheckpoint();
      if (n) {
        const ms = performance.now() - w0;
        simWake.wakes++;
        simWake.ticks += n;
        simWake.maxBatch = Math.max(simWake.maxBatch, n);
        simWake.ms += ms;
        simWake.maxWakeMs = Math.max(simWake.maxWakeMs, ms);
        this.onWake?.(ms - localMs, n);
      }
      // Still behind after the most we run at once: drop the backlog and carry on from now.
      if (now - next > tickMs) {
        const behind = Math.floor((now - next) / tickMs);
        late += behind;
        simWake.dropped += behind;
        next = now;
      }
      if (now - statsAt >= 1000) {
        statsAt = now;
        const all = match.combatants();
        this.sink.local({
          t: 'stats',
          tickMsAvg: ticks ? tickTotal / ticks : 0,
          tickMsMax: tickMax,
          aiMsAvg: ticks ? aiTotal / ticks : 0,
          snapshotBytes: 0,
          bytesPerSecPerClient: 0,
          humans: all.filter((c) => c.kind === 'human').length,
          bots: all.filter((c) => c.kind === 'bot').length,
          lateTicks: late,
        });
        tickTotal = tickMax = aiTotal = ticks = late = 0;
        // Friends who went idle: a warning, then a bot plays for them until they're back; kept places that ran out; silent links.
        if (this.remotes.size || match.combatants().some((c) => c.away)) this.watchAway(match);
        // Host handoff: keep a successor named, and their checkpoint fresh.
        if (this.remotes.size || this.successor) this.tendSuccessor(match);
        // Host game, every other second: each friend's ping (the host's own is 0) for everyone's scoreboard.
        if (this.remotes.size && ++pingRounds % 2 === 0) {
          const p = [this.me!.slot, 0, ...[...this.remotes.values()].flatMap((r) => (r.slot !== null && r.rtt !== undefined ? [r.slot, r.rtt] : []))];
          this.announce({ t: 'pings', p });
        }
      }
      this.timer = setTimeout(wake, Math.max(0, next - performance.now()));
    };
    wake();
  }

  /** Once a second: idle friends (never the host's own player), kept places, silent links. */
  private watchAway(match: MatchT): void {
    const { bots, control } = this;
    if (!bots || !control) return;
    const friends = [...this.remotes.values()].filter((r): r is Remote & { slot: number } => r.slot !== null);
    const changes = bots.watch(control.fill, new Set(friends.map((r) => r.slot)));
    for (const slot of changes.warn) {
      const r = friends.find((f) => f.slot === slot);
      if (r) this.sink.send(r.id, JSON.stringify({ t: 'notice', text: `You're idle: move or a bot plays for you in ${this.mod?.AWAY.warnSeconds ?? 15} s` } satisfies ServerMessage));
    }
    for (const slot of changes.away) this.announce({ t: 'notice', text: `${match.slots[slot]?.away?.name ?? 'A player'} is away: a bot plays for them` });
    // Idle for a long time, still connected: removed, freeing the place.
    for (const slot of changes.kick) {
      const r = friends.find((f) => f.slot === slot);
      if (!r) continue;
      const name = match.slots[slot]?.away?.name ?? 'A player';
      this.sink.send(r.id, JSON.stringify({ t: 'reject', reason: `Removed for being idle (${this.mod?.AWAY.kickMinutes ?? 10} minutes)` } satisfies ServerMessage));
      this.leave(r);
      this.remotes.delete(r.id);
      this.sink.close(r.id, 500);
      this.announce({ t: 'notice', text: `${name} was removed for being idle` });
    }
    if (changes.kick.length) this.rosterToAll();
    if (changes.away.length || changes.released.length) this.rosterToAll();
    const now = Date.now();
    // This tab slept (hidden, a phone's screen off): friends weren't silent, we weren't listening. Start their clocks again.
    // So did the page (a long stall: friends' messages reach us through it), going by its own player's inputs.
    const slept = now - this.lastWatch > 5000 || this.hidden || now - this.pageHeardAt > 5000;
    this.lastWatch = now;
    for (const r of friends) {
      if (slept) r.heardAt = now;
      else if (now - r.heardAt > silentLimit(r, now)) {
        const up = r.upAt !== undefined && now - r.upAt < LINK_UP_FRESH_MS;
        console.warn(`closing ${this.match?.slots[r.slot]?.name ?? 'a friend'}'s link: silent ${((now - r.heardAt) / 1000).toFixed(0)} s${r.loaded ? '' : ' (loading)'}${up ? ' (connection up)' : ''}`);
        this.sink.close(r.id, 0);
        this.closed(r.id);
      }
    }
  }

  /** When watchAway last ran (ms). */
  private lastWatch = Date.now();

  /** The page's tab was hidden or shown again (a hidden tab's timers wake rarely: catch up further then). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
  }

  /**
   * The bot debug view (`?botdebug=1`, host or offline: BOT_AI_PLAN.md Phase D item 4): frames a few times a second
   * while on. Not while a friend plays in the match (it shows every bot, enemies included, through walls).
   */
  private botDebugOn = false;
  setBotDebug(on: boolean): void {
    this.botDebugOn = on;
  }

  private sendBotDebug(match: MatchT): void {
    for (const r of this.remotes.values()) if (r.slot !== null) return;
    this.sink.botdebug?.(match.botDebugFrame());
  }

  /** When this browser's own player last sent inputs (ms): the page is alive and passing friends' messages on. */
  private pageHeardAt = Date.now();

  input(inputs: PlayerInput[], seat = 0): void {
    this.pageHeardAt = Date.now();
    const c = seat ? this.seats.get(seat) : this.me;
    if (this.match && c) this.match.queueInputs(c.slot, inputs);
  }

  ready(answers = false): void {
    this.pageAnswers = answers;
    if (!this.match || !this.me) return;
    this.pageLoaded = true;
    this.match.ready(this.me.slot);
    for (const c of this.seats.values()) this.match.ready(c.slot);
  }

  /**
   * Split screen (docs/SPLIT_SCREEN.md): this screen's other players, by seat (1 to 3; seat 0 is `me`). Each is a
   * player of the match like a friend who joined, but its inputs, its acks and its private state travel with the
   * page's own (`seats` after each snapshot).
   */
  private readonly seats = new Map<number, Combatant>();
  /** The page has loaded the match (its `ready`): a seat that joins later is ready at once. */
  private pageLoaded = false;

  /**
   * One more local player sits down: takes a bot's place, on the page's own player's team where there are teams, or
   * `side` teams on from it (the setup's choice: couchSeats.ts couchSide).
   */
  seatJoin(i: number, name: string, look?: string, op?: Record<string, string>, side = 0): void {
    const { match, me, bots, control } = this;
    if (!match || !me || !bots || !control || this.stopped) return;
    const refuse = (reason: string) => this.sink.local({ t: 'seat', i, slot: null, reason });
    if (!Number.isInteger(i) || i < 1 || i >= MAX_SEATS) return refuse('No such seat');
    const had = this.seats.get(i);
    if (had) {
      // Sat down as the match started (`opts.seats`): their sights come now, with the page's own request.
      if (op) match.setOptics(had.slot, op);
      this.sink.local({ t: 'seat', i, slot: had.slot });
      return op ? this.rosterToAll() : undefined;
    }
    const people = this.mod!.placesTaken(match);
    const most = Math.max(this.cap, control.fill);
    if (people >= most) return refuse(`The match is full (${this.map.metadata.name} takes ${most} players in this mode)`);
    // The screen's players start on one team unless player 1 split them up in the setup (the owner's answer to question 6),
    // counted from the page's own player's: friends
    // of the same party may stand on the other one. A party of their own, unless the page's player came with one.
    me.party ??= COUCH_PARTY;
    const teams = match.teams ?? [];
    const mine = teams.findIndex((t) => t.id === me.faction);
    const beside = mine < 0 ? (me.faction ?? undefined) : teams[(mine + Math.max(0, Math.round(side) || 0)) % teams.length]!.id;
    const c = bots.join(cleanSeatName(name, i), look, control.fill, me.party, [], beside);
    if (!c) return refuse('The match is full');
    this.seats.set(i, c);
    // Their sights (the couch card's: optics.ts sightPicks), checked as anyone's.
    if (op) match.setOptics(c.slot, op);
    if (me.invulnerable) c.invulnerable = true;
    if (this.pageLoaded) match.ready(c.slot);
    this.sink.local({ t: 'seat', i, slot: c.slot });
    this.announce({ t: 'notice', text: `${c.name} joined the game` });
    this.rosterToAll();
  }

  /** A local player leaves their seat: a bot takes the place, as when a friend leaves. */
  seatLeave(i: number): void {
    const c = this.seats.get(i);
    if (!c) return;
    this.seats.delete(i);
    this.sink.local({ t: 'seat', i, slot: null });
    if (!this.match || !this.control || this.stopped) return;
    this.chat.forget(c.slot);
    if (this.vote?.forget(c.slot)) this.voteToAll();
    this.control.bots.leave(c.slot, this.control.fill);
    this.announce({ t: 'notice', text: `${c.name} left the game` });
    this.rosterToAll();
  }

  /** The seats' own part of the snapshot just sent (nothing with one seat). */
  private seatStates(match: MatchT): SeatState[] {
    const out: SeatState[] = [];
    for (const [i, c] of this.seats) {
      const now = match.slots[c.slot];
      out.push(now === c ? { i, slot: c.slot, ack: c.lastSeq, me: match.privateState(c.slot) } : { i, slot: c.slot, ack: c.lastSeq });
    }
    return out;
  }

  /**
   * This browser's own player spectates by choice (a bot fills the place), or joins play again. `seat`: split screen,
   * another of this screen's players (the pause menu's Match tab acts for whoever paused).
   */
  spectate(on: boolean, seat = 0): void {
    const { match, bots, control } = this;
    const me = seat ? this.seats.get(seat) : this.me;
    if (!match || !me || !bots || !control) return;
    if (on) {
      if (!bots.spectate(me.slot, control.fill)) return;
    } else {
      const back = bots.rejoin(me.slot, control.fill);
      if (!back) return;
      back.account = me.account;
      if (me.invulnerable) back.invulnerable = true;
      if (seat) {
        // (The acks carry on from where this seat's inputs were: its prediction keeps its place.)
        back.lastSeq = me.lastSeq;
        this.seats.set(seat, back);
      } else this.me = back;
    }
    this.announce({ t: 'notice', text: `${me.name} ${on ? 'is spectating' : 'joined the game'}` }, true);
    this.rosterToAll();
  }

  /** Team switches seen (Match.teamMoved): the roster goes out again when it moves. */
  private teamMoved = 0;

  /** This browser's own player asks to switch team at their next spawn (Match.switchTeam; a msg event answers). */
  switchTeam(i?: number, seat = 0): void {
    const c = seat ? this.seats.get(seat) : this.me;
    if (this.match && c) this.match.switchTeam(c.slot, i);
  }

  /** This browser's own player's line of text chat (the chat box): through the same gate as a friend's. */
  chatLocal(x: string, toTeam: boolean): void {
    if (this.me) this.relayChat(this.me.slot, x, toTeam, null);
  }

  /** The team a slot plays for (null: free-for-all, or out of play spectating). */
  private teamOf(slot: number | null): string | null {
    return slot !== null && this.match?.teams ? (this.match.slots[slot]?.faction ?? null) : null;
  }

  /**
   * A line of text chat (docs/MULTIPLAYER_PROTOCOL.md section 29) from `slot` (a friend's link `from`, or null: this
   * browser's player): through the gate (limits, filter), then to everyone, or to the sender's team. A refused
   * line's reason goes back to the sender alone. Friends' lines pass through here and nowhere else.
   */
  private relayChat(slot: number, raw: string, toTeam: boolean, from: number | null): void {
    if (!this.match || this.stopped) return;
    const verdict = this.chat.say(slot, raw);
    if (!verdict.ok) {
      if (!verdict.why) return;
      const why: ServerMessage = { t: 'chat', s: CHAT_SYSTEM, x: verdict.why };
      return from === null ? this.sink.local(why) : this.sink.send(from, JSON.stringify(why));
    }
    const team = this.teamOf(slot);
    const tm = toTeam && !!team;
    const msg: ServerMessage = { t: 'chat', s: slot, x: verdict.text, ...(tm ? { tm: 1 as const } : {}) };
    // (This browser gets the line when its own player or anyone else at its screen hears it; the page shows it to those who do.)
    if ([this.me, ...this.seats.values()].some((c) => !!c && chatHears(tm, team, this.teamOf(c.slot)))) this.sink.local(msg);
    const text = JSON.stringify(msg);
    for (const r of this.remotes.values()) if (r.slot !== null && chatHears(tm, team, this.teamOf(r.slot))) this.sink.send(r.id, text);
  }

  /** This browser's own player's optic choices changed (pause menu → Settings → Optic): everyone gets the roster again. */
  /** A player's optic choices changed mid-match: the page's own, or (`seat`) a split-screen seat's. */
  setOptics(op: Record<string, string>, seat?: number): void {
    const who = seat ? this.seats.get(seat) : this.me;
    if (this.match && who && this.match.setOptics(who.slot, op)) this.rosterToAll();
  }

  /** A friend spectates by choice, or joins play again. */
  private friendSpectates(r: Remote & { slot: number }, on: boolean): void {
    const { match, bots, control } = this;
    if (!match || !bots || !control) return;
    const name = match.slots[r.slot]?.name ?? match.roster().find((p) => p.slot === r.slot)?.name ?? 'A player';
    if (!(on ? bots.spectate(r.slot, control.fill) : bots.rejoin(r.slot, control.fill))) return;
    this.announce({ t: 'notice', text: `${name} ${on ? 'is spectating' : 'joined the game'}` });
    this.rosterToAll();
  }

  /** What the local player would take into the next map of a chain (score and weapons). */
  carry(): CarryOver | null {
    return this.match && this.me && !this.stopped ? this.match.carryOf(this.me) : null;
  }

  /** The match's host settings now (null before it runs). */
  hostState(): HostState | null {
    return this.stopped ? null : (this.control?.state() ?? null);
  }

  /** Between matches, offline: the intermission waits (up to HOLD_BETWEEN_SECONDS) for the post-match card's choice. */
  holdBetween(): void {
    const { match } = this;
    this.unheard = null;
    if (!match || this.stopped || match.intermissionEnds === null) return;
    match.holdIntermission(match.tick + HOLD_BETWEEN_SECONDS * TICK_RATE);
  }

  /** The page says what it wants after each match's end (its `ready` says so): holdBetween, openVote or heardEnd. */
  private pageAnswers = false;
  /** A match's end the page hasn't answered yet: the tick the match goes on without it, and whether it is past its pause. */
  private unheard: { until: number; late: boolean } | null = null;

  /**
   * Offline, a page far behind its match (a slow machine, a full map) reads the end only after the pause is over: the
   * next round had begun, and with it the results page was gone before it showed (RESULTS-SLOW). So the pause goes on,
   * a tick at a time, until the page has answered; a page in step answers at once and nothing changes. Never with
   * friends in the match, who aren't behind.
   */
  private waitForPage(match: MatchT, end: { until: number; late: boolean }): void {
    if (this.remotes.size || match.intermissionEnds === null || match.tick >= end.until || match.intermissionEnds > match.tick + 1) return;
    end.late = true;
    match.holdIntermission(match.tick + 2);
  }

  /** The page has read the match's end and wants no wait: a pause already over is had again, for its scoreboard. */
  heardEnd(): void {
    const { match, unheard } = this;
    this.unheard = null;
    if (match && !this.stopped && unheard?.late) match.holdIntermission(match.tick + match.rules.intermissionTicks);
  }

  /**
   * Between matches: the page (which knows our suite) opens the vote on these maps; the scoreboard stays up while
   * everyone votes. Only during the intermission, and only once per match end.
   */
  openVote(options: VoteOption[]): void {
    const { match, me } = this;
    if (!match || !me || this.stopped || this.vote || match.intermissionEnds === null || options.length < 2) return;
    this.unheard = null;
    this.vote = new MapVote(options.slice(0, 4), match.tick + VOTE_SECONDS * TICK_RATE, me.slot);
    match.holdIntermission(match.tick + MapVote.ticks() + TICK_RATE);
    this.voteToAll();
  }

  /**
   * Host handoff: the old host's open (or just closed) vote goes on here: the same ballot, everyone's votes on
   * their new places, the time it had left (closed: its winner, as the old host decided it, and the travel).
   */
  private resumeVote(match: MatchT, me: Combatant, cp: MatchCheckpoint, placed: ReadonlyMap<number, Combatant>): void {
    const cv = cp.vote;
    if (!cv || match.intermissionEnds === null) return;
    const votes = cv.votes.flatMap(([i, o]): [number, number][] => {
      const c = placed.get(i);
      return c ? [[c.slot, o]] : [];
    });
    const won = cv.w !== undefined ? { w: cv.w, ...(cv.by ? { by: cv.by } : {}) } : null;
    this.vote = MapVote.resumed(cv.o, match.tick + cv.left * TICK_RATE, me.slot, votes, won);
    match.holdIntermission(match.tick + (won ? VOTE_RESULT_SECONDS + 4 : cv.left + VOTE_RESULT_SECONDS + 1) * TICK_RATE);
  }

  /** The open vote for a checkpoint (`order`: the slots in the checkpoint's player order), or undefined. */
  private voteCheckpoint(match: MatchT, order: readonly number[]): CheckpointVote | undefined {
    const v = this.vote;
    if (!v) return undefined;
    const index = new Map(order.map((slot, i) => [slot, i]));
    const st = v.state(match.tick);
    const votes = v.ballots().flatMap(([slot, o]): [number, number][] => (index.has(slot) ? [[index.get(slot)!, o]] : []));
    return { o: st.o, votes, left: st.left, ...(st.w !== undefined ? { w: st.w, ...(st.by ? { by: st.by } : {}) } : {}) };
  }

  /** This browser's player votes (the host: its vote breaks a tie). */
  voteLocal(i: number): void {
    if (this.me) this.castVote(this.me.slot, i);
  }

  private castVote(slot: number, i: number): void {
    // People vote; bots don't (their slots never send one).
    if (this.vote?.cast(slot, i)) this.voteToAll();
  }

  private voteToAll(): void {
    const v = this.vote;
    if (!v || !this.match) return;
    this.announce({ t: 'vote', v: v.state(this.match.tick) });
    // The successor's checkpoint follows the vote at its next turn (not 3 s later): a handoff keeps the latest votes.
    this.checkpointAt = 0;
  }

  /** Each tick of an open vote: close it on time (the page travels to the winner), a fresh count every second; over once a round starts. */
  private tendVote(match: MatchT, stepped: GameEvent[]): void {
    const v = this.vote!;
    if (stepped.some((e) => e.e === 'round_start')) {
      // The page didn't travel (the winner failed to load): the match replayed; the vote is over.
      this.vote = null;
      return this.announce({ t: 'vote', v: null });
    }
    if (v.closed) return;
    // The scoreboard stays up until the vote has had its time and the winner its moment (a shorter hold never cuts it).
    match.holdIntermission(v.planned + (VOTE_RESULT_SECONDS + 1) * TICK_RATE);
    if (v.tick(match.tick, match.intermissionEnds)) {
      // The winner on everyone's screen a moment before the travel.
      match.holdIntermission(match.tick + (VOTE_RESULT_SECONDS + 4) * TICK_RATE);
      this.voteToAll();
    } else if (match.tick % TICK_RATE === 0) this.voteToAll();
  }

  /** Where the map rotation goes after this match (null: nowhere, the match replays). */
  setUpNext(next: { map: string; mode: GameMode } | null): void {
    this.upNext = next;
  }

  /** The host's controls (bots, skill, style, restart, end). Returns the error, if it was refused. */
  command(cmd: Exclude<HostCommand, { c: 'map' } | RotationCommand>): string | null {
    const c = this.control;
    if (!c || this.stopped) return 'The match has not started';
    if (cmd.c === 'kick' || cmd.c === 'ban') {
      const r = [...this.remotes.values()].find((x) => x.slot === cmd.slot);
      if (!r || r.slot === null) return cmd.slot === this.me?.slot ? "You can't remove yourself" : 'Only friends who joined can be removed (bots come and go by themselves)';
      const c0 = this.match?.slots[r.slot];
      const name = c0?.away?.name ?? c0?.name ?? 'A player';
      // Host game bans last while this game runs, by the friend's browser key (weak: there is no account to hold on to here).
      if (cmd.c === 'ban' && r.pk) this.banned.add(r.pk);
      const why = cmd.reason ? `: ${cmd.reason}` : '';
      this.sink.send(r.id, JSON.stringify({ t: 'reject', reason: cmd.c === 'ban' ? `You were banned from this game${why}` : `The host removed you from the game${why}` } satisfies ServerMessage));
      this.leave(r);
      this.remotes.delete(r.id);
      this.sink.close(r.id, 500);
      this.announce({ t: 'notice', text: `${name} was ${cmd.c === 'ban' ? 'banned' : 'kicked'}` });
      this.rosterToAll();
      return null;
    }
    const r = c.apply(cmd);
    if (r.error) return r.error;
    if (r.notice) this.announce({ t: 'notice', text: r.notice });
    // A restart with new rules, or a rule that applies at once: everyone's HUD (score limit, clock) follows.
    if (cmd.c === 'restart' || cmd.c === 'rules') this.announce({ t: 'rules', rules: c.match.rules });
    this.announce({ t: 'roster', players: c.match.roster() });
    this.announce({ t: 'host', state: c.state() });
    this.sendFacts();
    return null;
  }

  /** The rules in play changed by themselves (a new round began with the ones saved for it): everyone's HUD, and the host's panel, follow. */
  private rulesChanged(): void {
    const c = this.control;
    if (!c || this.stopped) return;
    this.announce({ t: 'rules', rules: c.match.rules });
    this.announce({ t: 'host', state: c.state() });
    this.sendFacts();
  }

  /** Go offline: every friend is told why and disconnected, and bots take their places again. */
  dropGuests(reason: string): void {
    const text = JSON.stringify({ t: 'reject', reason } satisfies ServerMessage);
    for (const r of [...this.remotes.values()]) {
      if (r.slot !== null) {
        this.sink.send(r.id, text);
        this.leave(r);
      }
      this.remotes.delete(r.id);
      // A moment for the message to get there before the link closes.
      this.sink.close(r.id, 500);
    }
    if (this.control && !this.stopped) this.announce({ t: 'roster', players: this.control.match.roster() });
  }

  /** Tell everyone something ("Changing map to …"); `guestsOnly` when the page has shown it to its player already. */
  notice(text: string, guestsOnly = false): void {
    this.announce({ t: 'notice', text }, guestsOnly);
  }

  /** A friend's link opened (Host game). Before the match runs, what they say waits for it. */
  open(id: number, zip = false): void {
    // A test-mode match (fixed seed, maybe an invulnerable player) is offline only: nobody joins it.
    if (this.stopped || this.opts.test) return this.sink.close(id, 0);
    this.remotes.set(id, { id, slot: null, early: this.match ? null : [], stream: new SnapshotStream(), heardAt: Date.now() });
    // The friend's link compresses what it carries: here, where the match runs (a worker), not on the page.
    if (zip) this.sink.compress?.(id);
  }

  /** Text from a friend's link. */
  message(id: number, text: string): void {
    const r = this.remotes.get(id);
    const { match, bots, control } = this;
    if (!r) return;
    r.heardAt = Date.now();
    // While the match loads, a friend's first few messages wait for it (hello, ready, a ping or two); the rest are dropped.
    if (r.early || !match || !bots || !control) return void (r.early && r.early.length < MAX_EARLY_MESSAGES && r.early.push(text));
    const msg = parseClientMessage(text);
    if (!msg) return;
    if (msg.t === 'hello' && r.slot === null) {
      if (msg.protocol !== PROTOCOL_VERSION) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: `protocol ${msg.protocol} unsupported (host speaks ${PROTOCOL_VERSION})` }));
        return this.drop(id);
      }
      // A guest that can't read this map (an older build) is told so now, before it takes a place or retires a working
      // tab of the same browser (GPT audit MV01/MV02; the dedicated server's hello does the same).
      // (Nor one that doesn't know the mode.)
      const tooNew = mapFormatRefusal(this.map.formatVersion, msg.mf) ?? modeRefusal(match.rules.mode, msg.hv);
      if (tooNew) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: tooNew } satisfies ServerMessage));
        return this.drop(id);
      }
      if (msg.pk && (this.banned.has(msg.pk) || this.banned.has(handoffKey(`pk:${msg.pk}`)))) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: 'You were banned from this game' }));
        return this.drop(id);
      }
      r.pk = msg.pk;
      r.hv = msg.hv ?? 0;
      // Back after a dropped link: their kept place. Else the friend takes over a bot where it stands, on the team that needs a player.
      // Signed in with a username: that's their name (a verified account); else the name they typed, as a guest.
      const name = r.account?.name ?? joinName(msg.name);
      const key = this.keyOf(r);
      // The same browser (or account) again (GPT audit N07; the dedicated server's hello has the same order): find its
      // old link first, check this one may join (the ban list above, the friend cap, the join rate), and only then
      // retire the old one. A handoff takes the old place even when the game is full.
      const old = key ? [...this.remotes.values()].find((o) => o !== r && o.slot !== null && this.keyOf(o) === key) : undefined;
      // The host's upload carries every friend's snapshots: BROWSER_HOST_MAX_GUESTS of them at most (bots fill the rest).
      if (this.guests - (old ? 1 : 0) >= BROWSER_HOST_MAX_GUESTS) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: `match full (a player-hosted game takes up to ${BROWSER_HOST_MAX_GUESTS} friends)` }));
        return this.drop(id);
      }
      if (!this.joins.allow('all')) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: 'Too many people are joining right now: try again in a minute' }));
        return this.drop(id);
      }
      // The old link goes, its place kept for this one; its tab is told why and stays out (rejoinPolicy.ts).
      if (old) {
        console.warn(`${name}'s new link replaces their old one`);
        this.remotes.delete(old.id);
        bots.hold(old.slot!, 'dropped', key, control.fill);
        this.sink.guest(old.id, null);
        this.sink.send(old.id, JSON.stringify({ t: 'reject', reason: REPLACED_REASON } satisfies ServerMessage));
        this.sink.close(old.id, 0);
      }
      // A place kept by a handoff is held under the hashed key (the old host's checkpoint never carried keys themselves).
      // Signed in, they may still be in it by their browser's: they were a guest then. (A host's page older than 23
      // December 2026 had itself in it by that one, signed in or not.)
      const keys = [key, r.account && r.pk ? `pk:${r.pk}` : null].flatMap((k) => (k ? [k, handoffKey(k)] : []));
      const back = keys.reduce<Combatant | null>((c, k) => c ?? bots.reclaim(k, name, msg.look), null);
      // The map's player cap for this mode (or the match's size, when the host set more): people fill up to it, as
      // bots do (a back player's place is theirs).
      const people = this.mod!.placesTaken(match);
      const most = Math.max(this.cap, control.fill);
      if (!back && people >= most) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: `match full (${this.map.metadata.name} takes ${most} players in this mode)` } satisfies ServerMessage));
        return this.drop(id);
      }
      const player = back ?? bots.join(name, msg.look, control.fill, msg.party, keys);
      if (!player) {
        this.sink.send(id, JSON.stringify({ t: 'reject', reason: 'match full' }));
        return this.drop(id);
      }
      r.slot = player.slot;
      // Their career rank (content/ranks.ts): only passed on in the roster, for the badges.
      if (msg.rx !== undefined) player.rankPoints = msg.rx;
      // Their emblem and title (player profiles, Phase 2): cosmetic, passed on in the roster.
      player.emblem = msg.em;
      player.title = msg.tt;
      // Their optic choice per gun (sim/opticChoice.ts): on the roster, so everyone draws the optic they picked.
      match.setOptics(player.slot, msg.op);
      player.account = !!r.account?.name;
      this.sink.guest(id, player.slot);
      this.sink.send(id, JSON.stringify({ t: 'welcome', protocol: PROTOCOL_VERSION, slot: player.slot, maxSlots: MAX_PLAYER_SLOTS, tickRate: TICK_RATE, snapshotInterval: SNAPSHOT_INTERVAL_TICKS, map: this.map, rules: match.rules, sc: match.scenario.fullState(), spectate: 1, ts: 1, ch: 1, sh: 1 } satisfies ServerMessage));
      if (back) this.announce({ t: 'notice', text: `${name} is back` });
      this.rosterToAll();
      // Between matches: the vote as it stands.
      if (this.vote) this.sink.send(id, JSON.stringify({ t: 'vote', v: this.vote.state(match.tick) } satisfies ServerMessage));
      // Who takes over if this host goes: everyone knows in advance.
      if (this.successorSent) this.sink.send(id, this.successorSent);
    } else if (msg.t === 'input' && r.slot !== null) {
      // An idle friend's place goes back to them the moment they play.
      if (bots.input(r.slot, msg.inputs)) {
        this.announce({ t: 'notice', text: `${match.slots[r.slot]?.name ?? 'A player'} is back` });
        this.rosterToAll();
      }
    }
    else if (msg.t === 'spectate' && r.slot !== null) this.friendSpectates(r as Remote & { slot: number }, msg.on);
    else if (msg.t === 'team' && r.slot !== null) match.switchTeam(r.slot, msg.i);
    else if (msg.t === 'optics' && r.slot !== null) {
      if (match.setOptics(r.slot, msg.op)) this.rosterToAll();
    }
    else if (msg.t === 'vote' && r.slot !== null) this.castVote(r.slot, msg.i);
    else if (msg.t === 'chat' && r.slot !== null) this.relayChat(r.slot, msg.x, msg.tm === 1, id);
    else if (msg.t === 'ready' && r.slot !== null) {
      r.loaded = true;
      match.ready(r.slot);
    }
    else if (msg.t === 'ping') {
      if (msg.rtt !== undefined) r.rtt = msg.rtt;
      this.sink.send(id, JSON.stringify({ t: 'pong', id: msg.id, ct: msg.ct } satisfies ServerMessage));
    }
    // The friend asked to stand by has opened its code: it's the successor now (nobody else can name a code).
    else if (msg.t === 'standby' && r.slot !== null) this.standingBy(r, msg.code);
    // Only the host runs the match: a friend's host commands (or admin logins) are refused.
    else if ((msg.t === 'host' || msg.t === 'admin') && r.slot !== null) this.sink.send(id, JSON.stringify({ t: 'host', state: null, error: 'Only the host can change the match' } satisfies ServerMessage));
  }

  /** A friend's link closed: a bot plays their place, kept a while for them to reconnect (or, with no key, takes it over). */
  /** The page saw this friend's connection up (every few seconds): a silent friend with it up gets longer (FRIEND_STALLED_SILENT_MS). */
  linkUp(id: number): void {
    const r = this.remotes.get(id);
    if (r) r.upAt = Date.now();
  }

  closed(id: number): void {
    const r = this.remotes.get(id);
    if (!r) return;
    this.remotes.delete(id);
    if (r.slot === null || this.stopped || !this.control) return;
    this.chat.forget(r.slot);
    if (this.vote?.forget(r.slot)) this.voteToAll();
    this.control.bots.hold(r.slot, 'dropped', this.keyOf(r), this.control.fill);
    this.sink.guest(r.id, null);
    this.rosterToAll();
  }

  /**
   * Host handoff: the friend named to take over (asked to stand by until `code` comes back), when they were
   * asked, and since when they've been ready (their code came).
   */
  private successor: { id: number; code: string | null; askedAt: number; since: number } | null = null;
  /**
   * A friend with a clearly better connection, asked to stand by to replace a successor that is ready: the
   * successor stays named until they answer, so the match is never without one in between.
   */
  private candidate: { id: number; askedAt: number } | null = null;
  /** Friends who were asked and never answered (they aren't asked again), and everyone asked. */
  private readonly passedOver = new Set<number>();
  private readonly asked = new Set<number>();
  private checkpointAt = 0;
  /** The standing (MatchHost.standing) the successor's latest checkpoint had. */
  private standingSent = '';
  /** The successor message friends were last sent ('' before any). */
  private successorSent = '';
  /** The game browser listing (the page tells us), for the successor to carry on. */
  private listing: HostListing | null = null;

  /** The page listed (or unlisted) the match in the game browser. */
  setListing(listing: HostListing | null): void {
    this.listing = listing;
  }

  /** A friend's key as the match holds places by it: their account, else their browser key. */
  private keyOf(r: Remote): string | null {
    return r.account ? `sub:${r.account.sub}` : r.pk ? `pk:${r.pk}` : null;
  }

  /**
   * Once a second with friends in: keep one of them named successor (the best connection, asked to stand
   * by first), tell everyone who it is and its code, and send it a fresh checkpoint every few seconds.
   */
  private tendSuccessor(match: MatchT): void {
    const now = Date.now();
    const friends = [...this.remotes.values()].filter((r): r is Remote & { slot: number } => r.slot !== null && !match.slots[r.slot]?.away);
    let s = this.successor;
    const current = s ? friends.find((r) => r.id === s!.id) : undefined;
    // Gone, or away (a bot plays for them): someone else.
    if (s && !current) s = null;
    // Asked and never answered: someone else, and not them again.
    if (s && !s.code && now - s.askedAt > STANDBY_ANSWER_SECONDS * 1000) {
      this.passedOver.add(s.id);
      s = null;
    }
    // A candidate gone, away or silent too long: not them again.
    let c = this.candidate;
    if (c && (!friends.some((r) => r.id === c!.id) || now - c.askedAt > STANDBY_ANSWER_SECONDS * 1000)) {
      this.passedOver.add(c.id);
      c = null;
    }
    const rtt = (r: Remote) => r.rtt ?? 999;
    // A build that reads all a checkpoint carries first (an older one would lose part of the match: Team Deathmatch's
    // ledger, the lock), then the best connection.
    const hv = (r: Remote) => r.hv ?? 0;
    const best = friends.filter((r) => !this.passedOver.has(r.id)).sort((a, b) => hv(b) - hv(a) || rtt(a) - rtt(b) || a.id - b.id)[0];
    if (!s && c) {
      // No successor any more, and someone asked already: they're the one we wait for.
      s = { id: c.id, code: null, askedAt: c.askedAt, since: 0 };
      c = null;
    } else if (!s && best) {
      s = { id: best.id, code: null, askedAt: now, since: 0 };
      this.ask(best.id);
    } else if (s?.code && current && best && !c && best.id !== s.id && (hv(best) > hv(current) || (hv(best) === hv(current) && rtt(best) + 80 < rtt(current) && rtt(best) < rtt(current) * 0.6 && now - s.since >= SUCCESSOR_KEEP_SECONDS * 1000))) {
      // A build that reads more of the checkpoint, or a clearly better connection, takes the role over (80 ms and 40 %
      // better, and not more often than every so often: a loaded machine's pings swing by seconds). The successor stays
      // named until the new one is ready.
      c = { id: best.id, askedAt: now };
      this.ask(best.id);
    }
    this.candidate = c;
    this.successor = s;
    this.announceSuccessor();
    this.sendFacts();
    if (s?.code && now - this.checkpointAt >= CHECKPOINT_EVERY_SECONDS * 1000) this.sendCheckpoint();
  }

  /**
   * A friend asked to stand by answered with its code: it's the successor now. A late answer (we'd moved on
   * to asking someone else) still counts while nobody else is ready. Friends never asked are ignored.
   */
  private standingBy(r: Remote, code: string): void {
    const s = this.successor;
    if (!this.asked.has(r.id) || r.slot === null || !isJoinCode(code)) return;
    const replacing = this.candidate?.id === r.id;
    if (s?.code && s.id !== r.id && !replacing) return;
    if (replacing) this.candidate = null;
    this.passedOver.delete(r.id);
    this.successor = { id: r.id, code, askedAt: s?.id === r.id ? s.askedAt : Date.now(), since: s?.id === r.id && s.code === code ? s.since : Date.now() };
    this.announceSuccessor();
    this.sendFacts();
    this.sendCheckpoint();
  }

  /** Ask a friend to stand by (open a join code of their own to take the match over on). */
  private ask(id: number): void {
    this.asked.add(id);
    this.sink.send(id, JSON.stringify({ t: 'standby' } satisfies ServerMessage));
  }

  /** Tell every friend who takes over (and where), when that changes. */
  private announceSuccessor(): void {
    const s = this.successor;
    const r = s?.code ? this.remotes.get(s.id) : undefined;
    const msg: ServerMessage = s?.code && r && r.slot !== null ? { t: 'successor', code: s.code, slot: r.slot, name: this.match?.slots[r.slot]?.name ?? 'A player' } : { t: 'successor', code: '' };
    const text = JSON.stringify(msg);
    // Nothing named yet and nothing said: nothing to take back.
    if (text === this.successorSent || (!this.successorSent && !s?.code)) return;
    this.successorSent = text;
    for (const g of this.remotes.values()) if (g.slot !== null) this.sink.send(g.id, text);
  }

  /** The match as it stands, to the successor only. */
  private sendCheckpoint(): void {
    const s = this.successor;
    const r = s ? this.remotes.get(s.id) : undefined;
    if (!s?.code || !r || r.slot === null) return;
    const cp = this.checkpoint(r.slot);
    if (!cp) return;
    this.checkpointAt = Date.now();
    this.standingSent = this.standing(this.match!);
    this.sink.send(r.id, JSON.stringify({ t: 'checkpoint', cp } satisfies ServerMessage), (r.hv ?? 0) >= CHECKPOINT_STREAM_READS);
  }

  /**
   * What decides the match, as a successor must not miss it (audit HC04): the phase, overtime, the team scores (team
   * modes), else the leading player's kills; a round mode's round (one nobody won changes no score); Breakthrough's
   * round, how it stands (defenders holding a round and the next round starting change no score) and who is out (a change
   * of host gives nobody a life); in Zombies and Horde the wave, whether it is on or cleared, and how many are down in it.
   * A change sends a checkpoint in that wake; other changes (positions, health, ammo, the other players' kills in
   * free-for-all) wait for the next 3 s one. Cheap: a few numbers a wake.
   */
  private standing(match: MatchT): string {
    if (match.teams) {
      let s = '';
      for (const n of match.teamScores().values()) s += `${n},`;
      const bt = match.rules.mode === 'core.breakthrough' ? (match.mode as { round?: number; outcome?: number; fallen?: readonly number[] } | null) : null;
      return `${match.phase}|${match.inOvertime() ? 1 : 0}|${s}|${match.mode?.roundToPlay?.() ?? ''}${bt ? `|${bt.round},${bt.outcome},${bt.fallen}` : ''}`;
    }
    let top = 0;
    let down = 0;
    for (const c of match.combatants()) {
      if (c.kills > top) top = c.kills;
      if (!c.alive) down++;
    }
    const z = match.zombies;
    return `${match.phase}|${match.inOvertime() ? 1 : 0}|${top}${z ? `|${z.wave},${z.fought === null ? 0 : 1},${down}` : ''}`;
  }

  /** A checkpoint of the match for a successor at `successor` (net/handoff.ts): people by hashed key only. */
  checkpoint(successor: number | null): MatchCheckpoint | null {
    const { match, control, bots, me } = this;
    if (!match || !control || !bots || this.stopped) return null;
    const keys = new Map<number, string>();
    for (const r of this.remotes.values()) {
      const key = r.slot !== null ? this.keyOf(r) : null;
      if (key) keys.set(r.slot!, key);
    }
    const hashed = (key: string | null | undefined) => (key ? handoffKey(key) : null);
    // One account on two devices, this one and a friend's: its key brings the friend back to their own place (among friends
    // an account has one), so this page's player goes without. Where that friend takes over, they need no key.
    const hosts = hashed(this.opts.selfKey);
    const theirs = [...[...keys].flatMap(([slot, k]) => (slot === successor ? [] : [k])), ...match.combatants().map((c) => c.away?.key)];
    const mine = theirs.some((k) => hashed(k) === hosts) ? null : hosts;
    const keyOf = (c: Combatant) => (c === me ? mine : hashed(keys.get(c.slot) ?? c.away?.key));
    // Who left play in the match and may be back in it (this browser's own player keeps its slot while it watches).
    const lf = match.checkpointLeavers((slot) => (slot === me?.slot ? mine : hashed(keys.get(slot))), successor);
    // Team scores: an objective mode's, or Team Deathmatch's ledger (Match.teamScores), so the successor keeps them as earned.
    const teams = match.teams ? [...match.teamScores()] : undefined;
    const carry = match.mode?.carryTimes?.().filter(([, s]) => s > 0);
    const kt = match.mode?.sideKills?.();
    // (The order of `players`: checkpointPlayers goes through them the same way.)
    const slots = match.combatants().map((c) => c.slot);
    // A mode's own state, in play (Zombies' and Horde's best wave between matches too).
    const playing = match.phase === 'playing';
    const mode = playing ? (match.mode as (ModeLogic & Partial<Pick<KothMode, 'khState'> & Pick<FortsMode, 'fwState'> & Pick<LastManMode, 'lsState'>>) | null) : null;
    const zo = match.zombies?.zoState();
    const kh = mode?.khState?.();
    const fw = mode?.fwState?.();
    const rn = mode?.roundToPlay?.();
    const ls = mode?.lsState?.((slot) => slots.indexOf(slot));
    // What it counts down itself is the clock in an untimed match, so the checkpoint's age can be told (`c`).
    const own = playing ? (zo?.[3] ?? kh?.[1] ?? fw?.s) : undefined;
    const timeLeft = match.timeLeftSeconds() || own || 0;
    return {
      v: 1,
      map: this.map.metadata.id,
      rules: match.rules,
      phase: match.phase,
      timeLeft,
      ...(own !== undefined ? { c: timeLeft } : {}),
      fill: control.fill,
      skill: bots.skill.id,
      ...(teams?.length ? { teams } : {}),
      ...(match.teams && match.teamsLocked() ? { tl: 1 as const } : {}),
      ...(match.inOvertime() ? { ot: 1 as const } : {}),
      ...(carry?.length ? { carry } : {}),
      ...(kt ? { kt } : {}),
      players: match.checkpointPlayers(keyOf, successor),
      ...((squads) => (squads ? { squads } : {}))(match.checkpointSquads()),
      ...((bt) => (bt ? { bt: breakthroughToSend(bt, slots) } : {}))(match.mode?.btState?.()),
      ...(zo ? { zo } : {}),
      ...(kh ? { kh } : {}),
      ...(rn ? { rn } : {}),
      ...(ls ? { ls } : {}),
      ...(fw ? { fw } : {}),
      ...(lf.length ? { lf } : {}),
      ...((vote) => (vote ? { vote } : {}))(this.voteCheckpoint(match, slots)),
      ...(this.banned.size ? { banned: [...this.banned].map((k) => (k.startsWith('h:') ? k : handoffKey(`pk:${k}`))) } : {}),
      ...(this.listing ? { listing: { name: this.listing.name } } : {}),
    };
  }

  /** The page checked a friend's account ticket (their hello follows). */
  verified(id: number, sub: string, name?: string): void {
    const r = this.remotes.get(id);
    if (r && r.slot === null) r.account = { sub, ...(name ? { name } : {}) };
  }

  /** Friends playing in this match. */
  get guests(): number {
    return [...this.remotes.values()].filter((r) => r.slot !== null).length;
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.timer);
    this.detachShots?.();
    this.detachShots = null;
    this.match?.destroy();
  }

  /** Test hook: run `src` (a function's source) against the match: `(match, me, arg, module) => …`. */
  evaluate(src: string, arg?: unknown): unknown {
    if (!this.match) throw new Error('The match has not started');
    const fn = new Function(`return (${src})`)() as (m: MatchT, me: Combatant, a: unknown, mod: MatchModule) => unknown;
    return fn(this.match, this.me!, arg, this.mod!);
  }

  /** The range's weapon picker (game/rangePicker.ts): this browser's player holds `id` now and from each spawn, in place of the last one picked. Ranges only. */
  hand(id: string): void {
    if (!this.opts.range || !this.me || !this.match) return;
    this.match.holdOnSpawn(this.me, id, true);
  }

  /** Test hook: hand the local player a weapon, full. */
  give(id: string): void {
    const me = this.me;
    if (!me) return;
    const def = getWeapon(id);
    me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
    me.current = weaponCode(def);
    me.raiseTicks = 0;
  }

  private drop(id: number): void {
    this.remotes.delete(id);
    this.sink.close(id, 0);
  }

  private leave(r: Remote): void {
    if (r.slot !== null) this.chat.forget(r.slot);
    if (r.slot !== null && this.control && !this.stopped) this.control.bots.leave(r.slot, this.control.fill);
    r.slot = null;
    this.sink.guest(r.id, null);
  }

  private rosterToAll(): void {
    if (this.match) this.announce({ t: 'roster', players: this.match.roster() });
  }

  /** Notices, rosters and the host's settings: to this player, and (except the settings) to every friend. */
  private announce(msg: ServerMessage, guestsOnly = false): void {
    if (!guestsOnly) this.sink.local(msg);
    if (msg.t === 'host') return;
    const text = JSON.stringify(msg);
    for (const r of this.remotes.values()) if (r.slot !== null) this.sink.send(r.id, text);
  }

  /** Binary snapshots' buffers back from the page (sinkTo writes the next ones into them). */
  snapshotBuffers(bufs: ArrayBuffer[]): void {
    this.sink.recycle?.(bufs);
  }

  /** The page could not read a binary snapshot: objects from now on. */
  snapshotObjects(): void {
    this.sink.objectsOnly?.();
  }

  private sendFacts(): void {
    const c = this.control;
    if (!c || !this.match || !this.me || this.stopped) return;
    const facts: HostFacts = { state: c.state(), rules: this.match.rules, carry: this.match.carryOf(this.me), ...(this.successor?.code ? { successor: this.successor.id } : {}) };
    const key = JSON.stringify(facts);
    if (key === this.factsSent) return;
    this.factsSent = key;
    this.sink.facts(facts);
  }
}

/** The page → the match host (a worker's messages; the same calls on the page's own thread). */
export type ToSimHost =
  /**
   * `snap`: the page reads binary snapshots of this version (shared/net/snapshotBinary.ts): a match host that
   * writes that version sends them so; without it, or with another version, snapshots come as objects.
   */
  | { k: 'start'; map: MapDocument; opts: LocalMatchOptions; hidden: boolean; snap?: number }
  /** Binary snapshots' buffers, read and handed back for the next ones. */
  | { k: 'snapbufs'; bufs: ArrayBuffer[] }
  /** The page could not read a binary snapshot: objects from now on. */
  | { k: 'snapobjects' }
  /** A prop model the page's renderer loaded: its level-0 triangles, for bullets' shot shapes (game/propShotMeshes.ts). */
  | { k: 'propshape'; file: string; positions: Float32Array; indices: Uint32Array }
  /** `seat`: which local player's (split screen; absent: seat 0, the page's own player). */
  | { k: 'input'; inputs: PlayerInput[]; seat?: number }
  /** Split screen: one more local player sits down at seat `i` (1 to 3), or (`off`) leaves it. */
  | { k: 'seat'; i: number; name: string; look?: string; op?: Record<string, string>; side?: number }
  | { k: 'seatoff'; i: number }
  | { k: 'ready' }
  /** The page's own player spectates by choice (on) or joins play again. */
  | { k: 'spectate'; on: boolean; seat?: number }
  /** The page's own player switches team at their next spawn (i: the team; absent: the next; -1: stay). */
  | { k: 'team'; i?: number; seat?: number }
  /** The page's own player's optic choices (opticPrefs.ts), changed mid-match; `seat`: a split-screen seat's. */
  | { k: 'optics'; op: Record<string, string>; seat?: number }
  /** The page's own player's line of text chat (`tm`: to their team). */
  | { k: 'chat'; x: string; tm?: 1 }
  | { k: 'cmd'; cmd: Exclude<HostCommand, { c: 'map' } | RotationCommand> }
  /** The map rotation's next map and mode (the page keeps the rotation), for the end-of-match scoreboard. */
  | { k: 'upnext'; next: { map: string; mode: GameMode } | null }
  /** Between matches: open the vote on these maps (the page picked them), and this browser's player's vote. */
  | { k: 'voteopen'; options: VoteOption[] }
  /** Between matches, offline: hold the intermission while the post-match card waits for the player's choice (P5). */
  | { k: 'hold' }
  /** The page has read the match's end and asks for neither that nor a vote (MatchHost.heardEnd). */
  | { k: 'heardend' }
  | { k: 'vote'; i: number }
  | { k: 'drop'; reason: string }
  | { k: 'notice'; text: string; guestsOnly?: boolean }
  /** `zip`: the link wants the compressed stream (the match host compresses it: see sinkTo). */
  | { k: 'open'; id: number; zip?: boolean }
  | { k: 'msg'; id: number; text: string }
  /** The page checked a friend's account ticket (ticketCheck.ts) before passing their hello on. */
  | { k: 'verified'; id: number; sub: string; name?: string }
  | { k: 'closed'; id: number }
  /** The friend's connection is up (the page checks every few seconds), whether or not its page is saying anything. */
  | { k: 'up'; id: number }
  | { k: 'hidden'; v: boolean }
  /** The game browser listing changed (host handoff carries it to the successor). */
  | { k: 'listing'; listing: HostListing | null }
  | { k: 'eval'; req: number; src: string; arg?: unknown }
  | { k: 'give'; id: string }
  /** The range's weapon picker: this browser's player holds this weapon (MatchHost.hand; ranges only). */
  | { k: 'hand'; id: string }
  /** The bot debug view on or off (`?botdebug=1`). */
  | { k: 'botdebug'; on: boolean }
  | { k: 'stop' }
  /** Load the simulation now, before a match is asked for (a worker started ahead of time). */
  | { k: 'warm' }
  /**
   * One-tap Play's preload (frontEnd.ts preloadPlay): build the navmesh of the match it will start (this map, these
   * rules) now, kept in this worker's navCache, so the match finds it ready (Match `navReused`). Nothing else.
   */
  | { k: 'warmnav'; map: MapDocument; rules: MatchRules };

/** The match host → the page. */
export type FromSimHost =
  /** (`at`: when the worker posted it, absolute ms: the page notes its age, deliveryAge.ts. Not part of the protocol.) */
  | { k: 'local'; msg: ServerMessage; at?: number }
  /**
   * This player's snapshot as a binary message (shared/net/snapshotBinary.ts), its buffer handed over, not copied:
   * only to a page whose `start` said it reads this version.
   */
  | { k: 'snap'; b: ArrayBuffer; at?: number }
  | { k: 'send'; id: number; text: string }
  /** Compressed pieces for a friend's link, ready to go on the wire as they are. */
  | { k: 'bytes'; id: number; pieces: Uint8Array[] }
  | { k: 'close'; id: number; delay: number }
  | { k: 'guest'; id: number; slot: number | null }
  | { k: 'facts'; facts: HostFacts }
  | { k: 'failed'; error: string }
  /** Where the match's start is (startProgress.ts): before the welcome only. */
  | { k: 'stage'; stage: StartStage }
  | { k: 'eval'; req: number; ok: boolean; value?: unknown; error?: string }
  | { k: 'botdebug'; f: BotDebugFrame };

/**
 * A sink that turns everything the host says into messages for the page. Friends' links that
 * compress get their stream compressed here, where the match runs (the sim worker): the page
 * only puts the pieces on the wire (`transfer` hands their buffers over without a copy).
 */
export function sinkTo(post: (m: FromSimHost, transfer?: Transferable[]) => void, opts: { snap?: number } = {}): MatchHostSink {
  const zips = new Map<number, Zipper>();
  /** The second streams, of friends who were successor: made with their first checkpoint, kept as long as the link. */
  const seconds = new Map<number, Zipper>();
  // This player's snapshots in binary, when the page said it reads the version written here (a worker's page:
  // the buffer is transferred, and the page reads it into objects it reuses). Anything else: objects, as ever.
  let binary = opts.snap === SNAPSHOT_BINARY_VERSION ? new SnapshotBinaryEncoder() : null;
  return {
    local: (msg) => {
      if (binary && msg.t === 'snapshot') {
        const b = binary.encode(msg);
        if (b) return post({ k: 'snap', b, at: performance.timeOrigin + performance.now() }, [b]);
        // A snapshot the format can't carry exactly (the type moved on without it): objects from now on.
        console.warn(`binary snapshots off: ${binary.failed}`);
        binary = null;
      }
      post({ k: 'local', msg, at: performance.timeOrigin + performance.now() });
    },
    recycle: (bufs) => {
      if (binary) for (const b of bufs) binary.recycle(b);
    },
    objectsOnly: () => void (binary = null),
    failed: (error) => post({ k: 'failed', error }),
    stage: (stage) => post({ k: 'stage', stage }),
    send: (id, text, second) => {
      let zip = zips.get(id);
      if (!zip) return post({ k: 'send', id, text });
      if (second) {
        zip = seconds.get(id) ?? new Zipper(undefined, true);
        seconds.set(id, zip);
      }
      const t0 = performance.now();
      const pieces = zip.pieces(text);
      simWake.zipMs += performance.now() - t0;
      simWake.zipChars += text.length;
      post({ k: 'bytes', id, pieces }, pieces.map((p) => p.buffer as ArrayBuffer));
    },
    compress: (id) => {
      zips.set(id, new Zipper());
      seconds.delete(id);
    },
    close: (id, delay) => {
      zips.delete(id);
      seconds.delete(id);
      post({ k: 'close', id, delay });
    },
    guest: (id, slot) => post({ k: 'guest', id, slot }),
    facts: (facts) => post({ k: 'facts', facts }),
    botdebug: (f) => post({ k: 'botdebug', f }),
  };
}

/**
 * One-tap Play's navmesh warm-up (the `warmnav` message, in a match worker started ahead of time): this map's
 * navmesh for these rules, from the browser's store when it has it, else built now; kept in this worker's navCache
 * (and the store), so the match that follows takes it instead of building it while you wait. Nothing when it's there.
 */
export async function warmNav(map: MapDocument, rules: MatchRules): Promise<void> {
  const [mod] = await Promise.all([import('@tiletrigger/shared/match'), initPhysics()]);
  await mod.initNavigation();
  const key = mod.mapNavKey(map, rules);
  if (mod.navCache.get(key)) return;
  const store = perfOn('navcache') ? await openNavStore(mod.navBuildId()).catch(() => null) : null;
  const kept = store ? await store.get(key) : undefined;
  if (kept) return void mod.navCache.put(key, kept);
  const t0 = performance.now();
  const built = mod.mapNavigation(map, rules);
  try {
    const nav = built.nav.export();
    mod.navCache.put(key, nav);
    if (store) await store.put(key, nav);
    console.info(`navmesh warmed for the next match in ${Math.round(performance.now() - t0)} ms`);
  } finally {
    built.nav.destroy();
    built.physics.free();
  }
}

/** Act on one message from the page (everything but 'start', which makes the host). */
export function dispatchToHost(host: MatchHost, m: Exclude<ToSimHost, { k: 'start' }>, post: (m: FromSimHost) => void): void {
  switch (m.k) {
    case 'propshape':
      return offerPropMesh(m.file, { positions: m.positions, indices: m.indices });
    case 'input':
      return host.input(m.inputs, m.seat);
    case 'seat':
      return host.seatJoin(m.i, m.name, m.look, m.op, m.side);
    case 'seatoff':
      return host.seatLeave(m.i);
    case 'ready':
      return host.ready(true);
    case 'spectate':
      return host.spectate(m.on, m.seat);
    case 'team':
      return host.switchTeam(m.i, m.seat);
    case 'optics':
      return host.setOptics(m.op, m.seat);
    case 'chat':
      return host.chatLocal(m.x, m.tm === 1);
    case 'cmd': {
      const error = host.command(m.cmd);
      // A refused command: the host's panel shows why (as a dedicated server would tell it).
      if (error) post({ k: 'local', msg: { t: 'host', state: host.hostState(), error } });
      return;
    }
    case 'upnext':
      return host.setUpNext(m.next);
    case 'voteopen':
      return host.openVote(m.options);
    case 'hold':
      return host.holdBetween();
    case 'heardend':
      return host.heardEnd();
    case 'vote':
      return host.voteLocal(m.i);
    case 'drop':
      return host.dropGuests(m.reason);
    case 'notice':
      return host.notice(m.text, m.guestsOnly);
    case 'open':
      return host.open(m.id, m.zip);
    case 'msg':
      return host.message(m.id, m.text);
    case 'verified':
      return host.verified(m.id, m.sub, m.name);
    case 'closed':
      return host.closed(m.id);
    case 'up':
      return host.linkUp(m.id);
    case 'hidden':
      return host.setHidden(m.v);
    case 'listing':
      return host.setListing(m.listing);
    case 'give':
      return host.give(m.id);
    case 'hand':
      return host.hand(m.id);
    case 'botdebug':
      return host.setBotDebug(m.on);
    case 'eval':
      try {
        post({ k: 'eval', req: m.req, ok: true, value: host.evaluate(m.src, m.arg) });
      } catch (err) {
        post({ k: 'eval', req: m.req, ok: false, error: (err as Error).message });
      }
      return;
    case 'stop':
      return host.stop();
    case 'snapbufs':
      return host.snapshotBuffers(m.bufs);
    case 'snapobjects':
      return host.snapshotObjects();
    case 'warm':
    case 'warmnav':
      return;
  }
}
