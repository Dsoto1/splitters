import { sha256Hex } from '../map/identity.ts';
import { HOST_BOT_SKILLS, type MatchPhase } from '../protocol.ts';
import { MAX_PLAYER_SLOTS } from '../sim/constants.ts';
import { FORT_COMBAT, FORT_MAX_PIECES, FORT_PIECES, FORT_PIECE_KINDS } from '../sim/forts.ts';
import { isGameMode, matchName, turnedOn, type GameMode, type MatchRules } from '../sim/rules.ts';
import type { VoteOption, VoteWin } from '../sim/mapVote.ts';
import { sanitizeName } from './clientMessages.ts';
import { isPartyTag } from './party.ts';
import type { TallyRow } from '../sim/squadScores.ts';

/**
 * Host handoff (browser hosts): while friends play in a match a browser
 * hosts, the host names one of them its successor and keeps them up to date
 * with a compact checkpoint of the match. If the host goes (leaves, or its
 * link drops), the successor starts the match again from the checkpoint in
 * its own browser, on the join code the host named in advance, and the others
 * reconnect to it, taking back their places by their keys. What carries over
 * and what starts fresh: docs/MULTIPLAYER_PROTOCOL.md, "Host leaves".
 */

/**
 * What a successor of this build reads in a checkpoint beyond its first form (hello `hv`; absent: 0), so a host can
 * prefer a successor that keeps everything it sends: 1, Team Deathmatch's ledger in `teams` and the team lock (`tl`);
 * 2, CTF overtime (`ot`); 3, CTF's side kills (`kt`); 4, Breakthrough's round and sector (`bt`); 5, who is out in
 * Breakthrough (`fp` in `bt`), the wave of Zombies and Horde (`zo`), King of the Hill's hill (`kh`), a round mode's
 * round (`rn`), Fort Wars' phase, cycle and forts (`fw`), who left play and may be back (`lf`); 6, what each player
 * carries besides their weapons' magazines and reserves (`kit`), and a round of Breakthrough that has begun, or waits
 * with nobody on one side (`b`, `e` in `bt`, `g` in `lf`); 7, how long a place is still kept for someone whose link was
 * gone already (`hold`); 8, Last Man Standing at all, and its round (`ls`): a build that reads less is told to reload
 * before it takes a place there (modeRefusal); 9, checkpoints in a compressed stream of their own (net/peerZip.ts):
 * nothing more in them; 10, who comes in the waves (`rules.enemies`, sim/holdout.ts): an older successor goes on with zombies;
 * 11, the fallen turning (`rules.fall`, sim/modes/turned.ts) at all: a build that reads less is told to reload (modeRefusal).
 * An older successor carries the match on all the same, from what it reads (docs/MULTIPLAYER_PROTOCOL.md, "Host leaves").
 */
export const CHECKPOINT_READS = 11;

/** From this `hv` on a build reads the link's second compressed stream, which its checkpoints then come in (net/peerZip.ts). */
export const CHECKPOINT_STREAM_READS = 9;

/** Modes a build only knows since it reads this much of a checkpoint (its hello's `hv`; none: an older build). */
const MODE_READS: Partial<Record<GameMode, number>> = { 'core.lastman': 8 };

/** ...and Holdout where the fallen turn. */
const TURNED_READS = 11;

/** Whether a guest's build knows what is played here, by its hello's `hv`. Null: let it in. Else why not, in the words it shows. */
export function modeRefusal(rules: Pick<MatchRules, 'mode' | 'fall'>, hv: number | undefined): string | null {
  const turned = turnedOn(rules);
  if ((hv ?? 0) >= (turned ? TURNED_READS : (MODE_READS[rules.mode] ?? 0))) return null;
  return `This game plays ${matchName(rules)}, which your page doesn't know yet. Reload the page to update, or pick another game.`;
}

/** How often the host sends its successor a checkpoint (seconds). */
export const CHECKPOINT_EVERY_SECONDS = 3;
/** A checkpoint older than this (seconds) is too stale to carry on from: the match ends instead. */
export const CHECKPOINT_MAX_AGE_SECONDS = 30;
/**
 * How long friends wait for their link to the successor (seconds) before giving up on it; once linked, the
 * successor may take up to a minute to start the match (a slow machine) before they give up.
 */
export const HANDOFF_JOIN_SECONDS = 10;
/**
 * How long friends keep trying to get into the successor's match (seconds), a try at a time
 * (HANDOFF_JOIN_SECONDS each). The successor is starting the match it took over at that very moment (on a
 * slow machine its page is busy for a while), so one try is not enough; this stays well inside the time
 * their places are held for them there (HANDOFF_HOLD_SECONDS).
 */
export const HANDOFF_FOLLOW_SECONDS = 90;
/**
 * How long the next host keeps the place of whoever was connected to the old one (seconds): twice what a host keeps one
 * for a link that breaks (AWAY.holdSeconds), as everyone is reconnecting at once, some on slow machines.
 */
export const HANDOFF_HOLD_SECONDS = 120;
/** How long a friend asked to stand by has to open its standby code (seconds) before the host asks someone else. */
export const STANDBY_ANSWER_SECONDS = 30;
/** The biggest checkpoint a successor accepts (characters of JSON). */
export const MAX_CHECKPOINT_CHARS = 96 * 1024;
/** How many of those who left a match it remembers by their keys (Match.leavers), and a checkpoint carries (`lf`): the latest. */
export const LEAVERS_KEPT = 64;

/** One player in a checkpoint: a person (playing, or away) or a Player Bot, as they stand. */
export interface CheckpointPlayer {
  name: string;
  /** A person (connected or away: their place is kept for them), or a Player Bot. */
  kind: 'human' | 'bot';
  /** A person's key, hashed (handoffKey): how their next connection to the successor takes their place back. */
  key?: string;
  /**
   * Their link was gone already: how long their place is still kept for them (whole seconds, rounded up), so a change of
   * host starts that time no second time. Absent: they were connected, or an older host. CHECKPOINT_READS 7.
   */
  hold?: number;
  /** This is the successor's own player. */
  succ?: 1;
  /** Signed in: their name is their verified username. */
  acct?: 1;
  /** A person's party (net/party.ts), so it stays together with the successor (team modes: one side; free-for-all: friendly names, spawns near each other). */
  py?: string;
  /** The character they play (while the match deals the characters: a person's own pick). */
  look: string;
  team: string | null;
  /** Kills, deaths, self-kills, objective plays and assists. */
  k: number;
  d: number;
  x?: number;
  o?: number;
  a?: number;
  alive: boolean;
  /** Alive: where they stand, which way they face, health and armour. */
  p?: [number, number, number];
  yaw?: number;
  hp?: number;
  ar?: number;
  /** Weapons as [id, magazine, reserve], and the one in hand. */
  w?: [string, number, number][];
  cur?: string;
  /** What else they carry. Absent (an older host): full second magazines and a new life's grenades. CHECKPOINT_READS 6. */
  kit?: CheckpointKit;
  /** Fireteams: their own squad points as a tally (sim/squadScores.ts TallyRow: points, kills, assists, objectives, hill s). */
  sp?: TallyRow;
}

/**
 * What a player carries besides their weapons' magazines and reserves, so a change of host neither gives nor takes any of
 * it. Weapons by their id, as in `w`; what they don't have is left out (a second magazine that isn't named is empty).
 */
export interface CheckpointKit {
  /** Second triggers with a magazine of their own (the rifle's underbarrel grenades): [weapon, rounds]. */
  a?: [string, number][];
  /** Pairs (dual wielding): [weapon, rounds in the second gun]. */
  p?: [string, number][];
  /** Worn shields: [weapon, the share of its health left]. */
  s?: [string, number][];
  /** Grenades or mines in hand: [kind, how many]. */
  g?: [string, number];
  /** A jetpack, with its fuel. */
  j?: number;
  /** A glider. */
  gl?: 1;
  /** Air used up under water, in ticks (absent: none). Older hosts ignore it. */
  br?: number;
}

/**
 * Someone in a checkpoint who left play in this match and may be back in it (Match.leavers): whoever is watching, and
 * whoever is gone and has no place kept any more, as long as they have a wait or a score (in Zombies and Horde everybody).
 * A 0 is left out.
 */
export interface CheckpointLeaver {
  key: string;
  /** The successor itself, watching. */
  succ?: 1;
  /** The team they were on (team modes). */
  team?: string;
  /** 1: they fell in the wave in play (`zo`) and sit it out. */
  out?: 1;
  /** 1: a life of their own waits for them: their respawn was running, and paid for, as they left, or they left the wave standing (Spectator.due). */
  due?: 1;
  /**
   * With `due` in Breakthrough: how long they had been gone from the match (whole seconds, at most the minute a spent
   * attack waits for them), so the next host waits only for what is left of it. Absent: they were still watching, or an
   * older host. CHECKPOINT_READS 6.
   */
  g?: number;
  /** The score they had, as in CheckpointPlayer. */
  k?: number;
  d?: number;
  x?: number;
  o?: number;
  a?: number;
}

/**
 * Fireteams in a checkpoint (follow-ups): a squad as the old host had it, its members by their index in the
 * checkpoint's `players` (so they follow people to their new slots), its leader's index (-1: none), its tally, and
 * whether a person led it.
 */
export interface CheckpointSquad {
  m: number[];
  l: number;
  t: TallyRow;
  h?: 1;
}

/** Everything the successor needs to carry the match on (the map it already has: the welcome brought it). */
export interface MatchCheckpoint {
  v: 1;
  /** The map's ID: the successor checks it against its own copy. */
  map: string;
  /** The rules as they play now (the host may have changed teams or bot style since the welcome). */
  rules: MatchRules;
  phase: MatchPhase;
  /** Seconds left of the phase (0: untimed; in an untimed match, a mode's own countdown while it has one: `c`). */
  timeLeft: number;
  /**
   * With `zo`, `kh` or `fw`: `timeLeft` as the host sent it. The successor's page moves `timeLeft` on by the checkpoint's
   * age and leaves this, so what `timeLeft` lacks of it is that age (checkpointAge).
   */
  c?: number;
  /** Players to keep (bots included) and bot skill. */
  fill: number;
  skill: (typeof HOST_BOT_SKILLS)[number];
  /**
   * Team scores by team ID: objective modes' (captures, rounds won, seconds held) and, from hosts with the team ledger,
   * Team Deathmatch's points (Match.teamPoints; older successors ignore them there and add up the players' kills).
   */
  teams?: [string, number][];
  /** 1: the teams are locked for this match (Match.teamsLocked), so the successor keeps them locked. Older successors ignore it. */
  tl?: 1;
  /**
   * 1: the round is in overtime (CTF: the captures were level when the clock ran out) and `timeLeft` is overtime's
   * seconds left (Match.inOvertime); the successor carries overtime on (Match.resume). Older successors ignore it and
   * play `timeLeft` as regulation time (then a fresh overtime if still level): CHECKPOINT_READS 2.
   */
  ot?: 1;
  /**
   * CTF, Fort Wars: each team's kills this match as the mode kept them (the tie-break's last step, ModeLogic.sideKills), so a
   * person who took a bot's place doesn't take the bot's kills away. Older successors ignore it and add up the
   * restored players' kills: CHECKPOINT_READS 3.
   */
  kt?: [string, number][];
  /** CTF, Fort Wars: each team's seconds carrying the enemy flag (the tie-break after overtime), by team ID. */
  carry?: [string, number][];
  players: CheckpointPlayer[];
  /** Keys the host banned (hashed), so they stay out. */
  banned?: string[];
  /**
   * The game browser listing's name, so the successor lists the match under it. Never the listing's ID or
   * secret: with those, whichever friend was named successor could take the host's listing down or point it
   * at another game while the host still runs it. They come only with the host's goodbye (`bye`, to the
   * successor); a crashed host's listing is hidden once it misses a check-in and expires soon after.
   */
  listing?: { name: string };
  /** Between matches: the next-map vote that is open (or just closed), so it carries on with the successor. */
  vote?: CheckpointVote;
  /** Fireteams: the squads and their points (Match.checkpointSquads), so the successor's squads don't start from zero. */
  squads?: CheckpointSquad[];
  /**
   * Breakthrough: the round and sector as they stand (BreakthroughMode.btState), so the successor carries the attack on
   * where it was. Older successors ignore it and start the round again from the first sector (their team scores kept):
   * CHECKPOINT_READS 4.
   */
  bt?: BreakthroughCheckpoint;
  /**
   * Zombies and Horde: the wave as it stands (ZombieSurvival.zoState), so the successor fights on in it. Older successors
   * ignore it and start again before the first wave: CHECKPOINT_READS 5.
   */
  zo?: WaveCheckpoint;
  /**
   * King of the Hill, in play: the hill in play (KothMode.khState). Older successors ignore it and start at the map's
   * first hill with its whole time: CHECKPOINT_READS 5.
   */
  kh?: HillCheckpoint;
  /**
   * Elimination, Bomb and Hostage Rescue, in play: the round to play (ModeLogic.roundToPlay), the next one once this one
   * is over. Absent: counted from the rounds won, which leaves out Elimination's rounds nobody won. CHECKPOINT_READS 5.
   */
  rn?: number;
  /**
   * Last Man Standing, in play: its round (LastManMode.lsState), so whoever is out stays out. (A page that doesn't know
   * the mode reads none of the checkpoint.) CHECKPOINT_READS 8.
   */
  ls?: LastManCheckpoint;
  /**
   * Fort Wars, in play: the phase, the cycle and the forts (FortsMode.fwState). Older successors ignore it and start with
   * the first cycle's build phase and no forts: CHECKPOINT_READS 5.
   */
  fw?: FortsCheckpoint;
  /**
   * Who left play in this match and may be back in it, those watching now first, then the latest to go. Older
   * successors ignore it and take them for newcomers: CHECKPOINT_READS 5.
   */
  lf?: CheckpointLeaver[];
}

/** Last Man Standing's round: which one (the next, between two), the seconds it has run, each player's kills in it and who is out, by place in `players`. */
export interface LastManCheckpoint {
  r: number;
  t: number;
  k?: [number, number][];
  o?: number[];
}

function parseLastMan(v: unknown, players: number): LastManCheckpoint | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const r = whole(o.r, 100_000);
  const t = whole(o.t, 3600);
  if (!r || t === null) return null;
  const k = (Array.isArray(o.k) ? o.k.slice(0, players) : []).flatMap((e): [number, number][] => (Array.isArray(e) && whole(e[0], players - 1) !== null && whole(e[1], 10_000) !== null ? [[e[0], e[1]]] : []));
  const out = parsePlaces(o.o, players);
  return { r, t, ...(k.length ? { k } : {}), ...(out ? { o: out } : {}) };
}

/** How old a checkpoint is (seconds) as its match is restored, from what the page took off `timeLeft`; 0 where it doesn't say. */
export const checkpointAge = (cp: Pick<MatchCheckpoint, 'c' | 'timeLeft'>): number => Math.max(0, (cp.c ?? 0) - cp.timeLeft);

/**
 * The checkpoint as its match goes on `age` seconds after it was made: the clock and an open vote's moved on by them, and
 * for whoever was gone already the time their place is kept (`hold`), or a spent attack waits for them (`g` in `lf`).
 */
export function agedCheckpoint(cp: MatchCheckpoint, age: number): MatchCheckpoint {
  return {
    ...cp,
    timeLeft: cp.timeLeft > 0 ? Math.max(1, Math.round(cp.timeLeft - age)) : 0,
    // (A closed vote keeps its winner.)
    ...(cp.vote && cp.vote.w === undefined ? { vote: { ...cp.vote, left: Math.max(0, Math.round(cp.vote.left - age)) } } : {}),
    players: cp.players.map((p) => (p.hold === undefined ? p : { ...p, hold: Math.max(0, Math.round(p.hold - age)) })),
    ...(cp.lf ? { lf: cp.lf.map((l) => (l.g === undefined ? l : { ...l, g: Math.round(l.g + age) })) } : {}),
  };
}

/** The wave in a checkpoint (`zo`): its number, the best wave, how many are left of it (up and still to come), and the seconds of the break before the next (0: in a wave). */
export type WaveCheckpoint = [wave: number, best: number, left: number, seconds: number];

/** The hill in play in a checkpoint (`kh`): its place among the map's hills, the seconds before it moves on, and how many hills the map has. */
export type HillCheckpoint = [place: number, seconds: number, hills: number];

/**
 * Fort Wars in a checkpoint (`fw`): the phase (`p`, FORT_BUILD or FORT_COMBAT), the cycle (`n`, from 1), the phase's
 * seconds left (`s`; with `ot`, overtime's) and the pieces that stand (`b`).
 */
export interface FortsCheckpoint {
  p: number;
  n: number;
  s: number;
  ot?: 1;
  b: FortPieceCheckpoint[];
}

/** A piece in it: its kind (its place in FORT_PIECE_KINDS), the side's index, the middle of its foot, its quarter turns, and the health it has left (absent: all of it). */
export type FortPieceCheckpoint = [kind: number, side: number, x: number, y: number, z: number, turns: number, health?: number];

/**
 * Breakthrough in a checkpoint (`bt`): the round (1 or 2), the sector in play (`s`), the attackers' reinforcements
 * (`p`), how the round stands (`o`, BT_ROUND_*), the clock's seconds when it was taken (`c`, the checkpoint's
 * `timeLeft`: what the successor's `timeLeft` lacks of it is the checkpoint's age), `w` 1 between the rounds (`timeLeft`
 * is the break's), `q` 1 once the pool's quarter warning went out; each team's attack (`res`: [team ID, sectors taken,
 * seconds left when it took its last]); and every objective in the map's order (`ob`: [state BT_OBJ_*, a zone's capture
 * ×1000, a planted charge's ticks to go]). Who planted a charge isn't kept (slots change): its blast is credited to nobody.
 */
export interface BreakthroughCheckpoint {
  r: number;
  s: number;
  p: number;
  o: number;
  c: number;
  w?: 1;
  q?: 1;
  /** Both sides have had somebody in this round: with nobody on one of them it waits, and warms up no more. */
  b?: 1;
  /** It waits so: the clock stands at `c`. The ticks nobody has been on a spent attack, a defender there (0: that isn't so). */
  e?: number;
  res: [string, number, number][];
  ob: [number, number, number][];
  /**
   * Attackers who fell on the empty pool and wait for its next filling, the first to fall first: their places in the
   * checkpoint's `players`; left out while nobody is out. Older successors ignore it, and those who are out come back
   * a moment later: CHECKPOINT_READS 5.
   */
  fp?: number[];
  /** The same by slot, as the mode gives and takes them (BreakthroughMode.fallen): a host's own slots, never sent (breakthroughToSend) nor read. */
  f?: number[];
}

/** Breakthrough's state (BreakthroughMode.btState) as a checkpoint carries it: who is out by place in its `players` (`slots`: theirs, in that order). */
export function breakthroughToSend({ f, ...bt }: BreakthroughCheckpoint, slots: readonly number[]): BreakthroughCheckpoint {
  const fp = (f ?? []).map((slot) => slots.indexOf(slot)).filter((i) => i >= 0);
  return fp.length ? { ...bt, fp } : bt;
}

/**
 * The next-map vote in a checkpoint (sim/mapVote.ts): the ballot, who voted for what (by their index in the
 * checkpoint's `players`, so votes follow people to their new slots), the seconds left, and the winner once closed
 * (the old host may have broken a tie with its own vote: the successor keeps that result).
 */
export interface CheckpointVote {
  o: VoteOption[];
  /** [index into `players`, option index]. */
  votes: [number, number][];
  /** Seconds until it closes (0: closed). */
  left: number;
  w?: number;
  by?: VoteWin;
}

/** One try to get into a game: let in, or why not (`rejected`: the host refused us, so trying again won't help). */
export interface JoinTry {
  ok: boolean;
  reason?: string;
  rejected?: boolean;
}

/** The broker doesn't know the code: nobody hosts on it (any more), so there's nothing to keep trying. */
export const gameIsGone = (reason: string | undefined): boolean => !!reason && /^no game open with code/.test(reason);

/**
 * Keep trying to get into a game (reconnecting to our host, or following its successor after a handoff) until
 * we're let in, refused, the game is gone, or `until` (a Date.now() time) has passed. `attempt` gets the
 * milliseconds left; `pause` ms between tries. Resolves with the last try and how many there were.
 */
export async function keepJoining(
  attempt: (msLeft: number, tryNo: number) => Promise<JoinTry>,
  o: { until: number; pause?: number; now?: () => number; sleep?: (ms: number) => Promise<void> },
): Promise<JoinTry & { tries: number }> {
  const now = o.now ?? Date.now;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let last: JoinTry = { ok: false, reason: 'no time to try' };
  let tries = 0;
  while (now() < o.until) {
    last = await attempt(o.until - now(), ++tries);
    if (last.ok || last.rejected || gameIsGone(last.reason)) break;
    if (now() < o.until) await sleep(o.pause ?? 1000);
  }
  return { ...last, tries };
}

/** How far apart the two "the code is gone" answers are that a successor waits for before taking over (ms). */
export const HOST_GONE_CONFIRM_MS = 3000;
/** How long the successor's confirming try has to be let back in (ms): longer than the broker takes to say a code is gone (5 to 6 s). */
export const HOST_GONE_CONFIRM_WITHIN_MS = 8000;

/** The last "gone" heard while the host was silent proves it only this long (ms): its line to the broker may have been back since. */
export const HOST_GONE_FRESH_MS = 4000;

/** "The code is gone" answers in a row that the successor had before the link dropped (client hostGoneAsk.ts), the last `ago` ms before. */
export interface GoneSoFar {
  answers: number;
  ago: number;
}

/** What getting back to a host whose link dropped came to: `hostGone`, proof that it is gone (rejoinDroppedHost). */
export type DropRejoin = JoinTry & { tries: number; hostGone?: boolean };

/**
 * Our host's link dropped: try to get back in (keepJoining) until `until`. The successor (`confirm`) needs proof
 * that the host is gone before it carries the match on (audit HC03): the broker saying the code is gone twice in a
 * row, HOST_GONE_CONFIRM_MS apart (a host whose link to the broker blipped is back on it within seconds, and may
 * still be running the match with the others). A refusal (full, banned, a map format we can't read) comes from a
 * live host and ends it, not proven; a confirming try that fails otherwise (no answer, no link) proves nothing, and
 * the successor asks again while there is time (at least once). What it heard while the host was silent counts
 * (`seen`): both answers, the last one fresh, and there is nothing left to try; else the first try has to bring one more. Only `hostGone: true` lets mayTakeOver say yes after a drop.
 */
export async function rejoinDroppedHost(
  attempt: (msLeft: number, tryNo: number) => Promise<JoinTry>,
  o: { until: number; confirm: boolean; seen?: GoneSoFar; pause?: number; now?: () => number; sleep?: (ms: number) => Promise<void> },
): Promise<DropRejoin> {
  const now = o.now ?? Date.now;
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const seen = o.confirm ? o.seen : undefined;
  if (seen && seen.answers >= 2 && seen.ago <= HOST_GONE_FRESH_MS) return { ok: false, reason: 'no game open with code (the broker said so while the host was silent)', tries: 0, hostGone: true };
  const t0 = now();
  const back = await keepJoining(attempt, o);
  if (back.ok || !o.confirm || !gameIsGone(back.reason)) return back;
  // The second in a row, if the very first try brought it.
  if (seen?.answers && back.tries === 1 && seen.ago + now() - t0 >= HOST_GONE_CONFIRM_MS) return { ...back, hostGone: true };
  let last: JoinTry = back;
  let tries = back.tries;
  // "Gone" answers in a row: one so far.
  let streak = 1;
  do {
    await sleep(HOST_GONE_CONFIRM_MS);
    last = await attempt(HOST_GONE_CONFIRM_WITHIN_MS, ++tries);
    if (last.ok || last.rejected) break;
    streak = gameIsGone(last.reason) ? streak + 1 : 0;
  } while (streak < 2 && now() < o.until);
  return { ...last, tries, ...(streak >= 2 && !last.ok && !last.rejected ? { hostGone: true } : {}) };
}

/**
 * The successor carries the match on from its checkpoint (main.ts takeOver) only when the host said goodbye, or its
 * link dropped and rejoinDroppedHost proved it gone (`hostGone`); and only with a checkpoint for this map no older
 * than CHECKPOINT_MAX_AGE_SECONDS, its age taken after that proof (the confirming tries take seconds).
 */
export function mayTakeOver(o: { gone: 'left' | 'dropped'; rejoin: DropRejoin | null; checkpointAge: number; sameMap: boolean }): boolean {
  if (o.gone === 'dropped' && !o.rejoin?.hostGone) return false;
  return o.checkpointAge <= CHECKPOINT_MAX_AGE_SECONDS && o.sameMap;
}

/**
 * A person's key (`pk:…` browser key, `sub:…` account), hashed for a checkpoint: the successor can match a
 * returning player's key to their place without ever holding other players' keys. Already hashed: as it is.
 */
export function handoffKey(key: string): string {
  if (key.startsWith('h:')) return key;
  return `h:${sha256Hex(new TextEncoder().encode(key)).slice(0, 32)}`;
}

const num = (v: unknown, lo: number, hi: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null);
const int = (v: unknown, lo: number, hi: number): number | null => {
  const n = num(v, lo, hi);
  return n === null ? null : Math.round(n);
};
const id = (v: unknown, max = 64): string | null => (typeof v === 'string' && v.length > 0 && v.length <= max && /^[\w.:-]+$/.test(v) ? v : null);
const PHASES: readonly MatchPhase[] = ['waiting', 'countdown', 'playing', 'intermission'];
const KEY_RE = /^h:[0-9a-f]{32}$/;
const POS_LIMIT = 100_000;

function parsePlayer(v: unknown): CheckpointPlayer | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const kind = o.kind === 'human' || o.kind === 'bot' ? o.kind : null;
  const look = id(o.look);
  const k = int(o.k, -100_000, 100_000);
  const d = int(o.d, 0, 100_000);
  if (!kind || typeof o.name !== 'string' || !look || k === null || d === null) return null;
  const team = o.team === null ? null : id(o.team);
  if (team === null && o.team !== null) return null;
  const p: CheckpointPlayer = { name: sanitizeName(o.name), kind, look, team, k, d, alive: o.alive === true };
  if (kind === 'human' && typeof o.key === 'string' && KEY_RE.test(o.key)) p.key = o.key;
  const hold = p.key ? int(o.hold, 0, HANDOFF_HOLD_SECONDS) : null;
  if (hold !== null) p.hold = hold;
  if (o.succ === 1) p.succ = 1;
  if (o.acct === 1) p.acct = 1;
  if (kind === 'human' && isPartyTag(o.py)) p.py = o.py;
  const x = int(o.x, 0, 100_000);
  const ob = int(o.o, 0, 100_000);
  if (x) p.x = x;
  if (ob) p.o = ob;
  const as = int(o.a, 0, 100_000);
  if (as) p.a = as;
  if (p.alive && Array.isArray(o.p) && o.p.length === 3) {
    const xyz = o.p.map((c) => num(c, -POS_LIMIT, POS_LIMIT));
    if (xyz.every((c) => c !== null)) p.p = xyz as [number, number, number];
  }
  const yaw = num(o.yaw, -1e4, 1e4);
  if (yaw !== null) p.yaw = yaw;
  const hp = num(o.hp, 0, 10_000);
  if (hp !== null) p.hp = hp;
  const ar = num(o.ar, 0, 10_000);
  if (ar !== null) p.ar = ar;
  if (Array.isArray(o.w)) {
    p.w = o.w.slice(0, 16).flatMap((e): [string, number, number][] => {
      if (!Array.isArray(e) || e.length !== 3) return [];
      const wid = id(e[0]);
      const mag = int(e[1], 0, 10_000);
      const reserve = int(e[2], 0, 100_000);
      return wid && mag !== null && reserve !== null ? [[wid, mag, reserve]] : [];
    });
  }
  const cur = id(o.cur);
  if (cur) p.cur = cur;
  const kit = parseKit(o.kit);
  if (kit) p.kit = kit;
  const sp = parseTally(o.sp);
  if (sp) p.sp = sp;
  return p;
}

/** What they carry besides, each thing checked by itself: one that is off is left out and the rest stands. */
function parseKit(v: unknown): CheckpointKit | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const byWeapon = (x: unknown, read: (n: unknown) => number | null): [string, number][] =>
    (Array.isArray(x) ? x.slice(0, 16) : []).flatMap((e): [string, number][] => {
      if (!Array.isArray(e) || e.length !== 2) return [];
      const wid = id(e[0]);
      const n = read(e[1]);
      return wid && n !== null ? [[wid, n]] : [];
    });
  const kit: CheckpointKit = {};
  const a = byWeapon(o.a, (n) => int(n, 0, 10_000));
  if (a.length) kit.a = a;
  const p = byWeapon(o.p, (n) => int(n, 0, 10_000));
  if (p.length) kit.p = p;
  const s = byWeapon(o.s, (n) => num(n, 0.01, 1));
  if (s.length) kit.s = s;
  if (Array.isArray(o.g) && o.g.length === 2) {
    const kind = id(o.g[0]);
    const count = int(o.g[1], 0, 100);
    if (kind && count) kit.g = [kind, count];
  }
  const j = num(o.j, 0, 10_000);
  if (j !== null) kit.j = j;
  if (o.gl === 1) kit.gl = 1;
  const br = int(o.br, 0, 10_000);
  if (br) kit.br = br;
  return kit;
}

/** A tally row (points, kills, assists, objectives, hill seconds), bounded, or null. */
function parseTally(v: unknown): TallyRow | null {
  if (!Array.isArray(v) || v.length !== 5) return null;
  const r = v.map((x) => int(x, 0, 1_000_000));
  return r.every((x) => x !== null) ? (r as TallyRow) : null;
}

/** A checkpoint's squads, checked (`players`: how many players the checkpoint has): each member once, in one squad. */
function parseCheckpointSquads(v: unknown, players: number): CheckpointSquad[] | null {
  if (!Array.isArray(v)) return null;
  const seen = new Set<number>();
  const out: CheckpointSquad[] = [];
  for (const e of v.slice(0, MAX_PLAYER_SLOTS)) {
    if (typeof e !== 'object' || e === null) continue;
    const o = e as Record<string, unknown>;
    const t = parseTally(o.t);
    if (!t || !Array.isArray(o.m)) continue;
    const m: number[] = [];
    for (const i of o.m.slice(0, MAX_PLAYER_SLOTS)) {
      if (!Number.isInteger(i) || (i as number) < 0 || (i as number) >= players || seen.has(i as number)) continue;
      seen.add(i as number);
      m.push(i as number);
    }
    if (!m.length) continue;
    const l = Number.isInteger(o.l) && m.includes(o.l as number) ? (o.l as number) : -1;
    out.push({ m, l, t, ...(o.h === 1 ? { h: 1 as const } : {}) });
  }
  return out.length ? out : null;
}

/**
 * A checkpoint from the host (JSON text or parsed), checked and bounded, or null if anything essential is off.
 * The successor already trusts the host with the match (it ran it), so this guards shape and size, not intent.
 */
export function parseCheckpoint(raw: unknown): MatchCheckpoint | null {
  let v = raw;
  if (typeof raw === 'string') {
    if (raw.length > MAX_CHECKPOINT_CHARS) return null;
    try {
      v = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const map = id(o.map);
  const rules = o.rules as MatchRules | undefined;
  const phase = PHASES.find((ph) => ph === o.phase);
  const timeLeft = int(o.timeLeft, 0, 7 * 24 * 3600);
  const fill = int(o.fill, 1, MAX_PLAYER_SLOTS);
  const skill = HOST_BOT_SKILLS.find((s) => s === o.skill);
  if (o.v !== 1 || !map || !phase || timeLeft === null || fill === null || !skill) return null;
  if (typeof rules !== 'object' || rules === null || typeof rules.mode !== 'string' || !isGameMode(rules.mode)) return null;
  if (!Array.isArray(o.players) || o.players.length > MAX_PLAYER_SLOTS) return null;
  const players = o.players.map(parsePlayer);
  if (players.some((p) => p === null)) return null;
  const cp: MatchCheckpoint = { v: 1, map, rules, phase, timeLeft, fill, skill, players: players as CheckpointPlayer[] };
  if (Array.isArray(o.teams)) {
    cp.teams = o.teams.slice(0, 16).flatMap((e): [string, number][] => {
      const team = Array.isArray(e) ? id(e[0]) : null;
      const score = Array.isArray(e) ? int(e[1], 0, 1_000_000) : null;
      return team && score !== null ? [[team, score]] : [];
    });
  }
  if (o.tl === 1) cp.tl = 1;
  if (o.ot === 1) cp.ot = 1;
  if (Array.isArray(o.carry)) {
    const carry = o.carry.slice(0, 16).flatMap((e): [string, number][] => {
      const team = Array.isArray(e) ? id(e[0]) : null;
      const secs = Array.isArray(e) && typeof e[1] === 'number' && Number.isFinite(e[1]) && e[1] >= 0 && e[1] <= 7 * 24 * 3600 ? e[1] : null;
      return team && secs !== null ? [[team, secs]] : [];
    });
    if (carry.length) cp.carry = carry;
  }
  if (Array.isArray(o.kt)) {
    cp.kt = o.kt.slice(0, 16).flatMap((e): [string, number][] => {
      const team = Array.isArray(e) ? id(e[0]) : null;
      const n = Array.isArray(e) ? int(e[1], 0, 1_000_000) : null;
      return team && n !== null ? [[team, n]] : [];
    });
  }
  if (Array.isArray(o.banned)) cp.banned = o.banned.filter((k): k is string => typeof k === 'string' && KEY_RE.test(k)).slice(0, 256);
  const vote = parseCheckpointVote(o.vote, cp.players.length);
  if (vote) cp.vote = vote;
  const squads = parseCheckpointSquads(o.squads, cp.players.length);
  if (squads) cp.squads = squads;
  const bt = parseBreakthrough(o.bt, cp.players.length);
  if (bt) cp.bt = bt;
  const zo = parseWholes(o.zo, [10_000, 10_000, 1_000_000, 600]) as WaveCheckpoint | null;
  // (Before the first wave nobody is left of one.)
  if (zo && (zo[0] > 0 || zo[2] === 0)) cp.zo = zo;
  const kh = parseWholes(o.kh, [1023, 3600, 1024]) as HillCheckpoint | null;
  if (kh && kh[0] < kh[2]) cp.kh = kh;
  const rn = whole(o.rn, 100_000);
  if (rn) cp.rn = rn;
  const ls = parseLastMan(o.ls, cp.players.length);
  if (ls) cp.ls = ls;
  const fw = parseForts(o.fw);
  if (fw) cp.fw = fw;
  const lf = parseLeavers(o.lf);
  if (lf) cp.lf = lf;
  const c = whole(o.c, 7 * 24 * 3600);
  if (c !== null) cp.c = c;
  const l = o.listing as Record<string, unknown> | undefined;
  if (typeof l === 'object' && l !== null && typeof l.name === 'string') {
    // (An older host may still send the listing's ID and secret: they're dropped.)
    cp.listing = { name: l.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 40) };
  }
  return cp;
}

/** A whole number from 0 to `most`, else null: what a mode has besides is left out when it is off, not bent into range. */
const whole = (v: unknown, most: number): number | null => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= most ? (v as number) : null);

/** As many whole numbers as `most` has, each up to its own there, else null. */
const parseWholes = (v: unknown, most: readonly number[]): number[] | null => (Array.isArray(v) && v.length === most.length && v.every((n, i) => whole(n, most[i]!) !== null) ? (v as number[]) : null);

/** Places in a checkpoint's `players` (`players`: how many it has), none twice; null if any is off, or there are none. */
function parsePlaces(v: unknown, players: number): number[] | null {
  if (!Array.isArray(v) || !v.length || v.length > players || new Set(v).size !== v.length) return null;
  return v.every((i) => whole(i, players - 1) !== null) ? (v as number[]) : null;
}

/** Who left play and may be back (`lf`), checked: nobody twice, one successor at most; null if anything is off, or there is nobody. */
function parseLeavers(v: unknown): CheckpointLeaver[] | null {
  if (!Array.isArray(v) || !v.length || v.length > LEAVERS_KEPT) return null;
  const out: CheckpointLeaver[] = [];
  for (const e of v as unknown[]) {
    if (typeof e !== 'object' || e === null) return null;
    const { key, team, ...o } = e as Record<string, unknown>;
    if (typeof key !== 'string' || !KEY_RE.test(key) || (team !== undefined && !id(team))) return null;
    const l: CheckpointLeaver = { key, ...(team !== undefined ? { team: team as string } : {}) };
    for (const f of ['succ', 'out', 'due'] as const) {
      if (o[f] !== undefined && o[f] !== 1) return null;
      if (o[f]) l[f] = 1;
    }
    for (const f of ['g', 'k', 'd', 'x', 'o', 'a'] as const) {
      const n = o[f] === undefined ? 0 : whole(o[f], 100_000);
      if (n === null) return null;
      if (n) l[f] = n;
    }
    out.push(l);
  }
  return new Set(out.map((l) => l.key)).size === out.length && out.filter((l) => l.succ).length <= 1 ? out : null;
}

/** A checkpoint's Fort Wars state (`fw`), checked, or null (the successor then starts the first build phase again). */
function parseForts(v: unknown): FortsCheckpoint | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const p = whole(o.p, FORT_COMBAT);
  const n = whole(o.n, 1000);
  const s = whole(o.s, 3600);
  if (p === null || !n || s === null || !Array.isArray(o.b) || o.b.length > 2 * FORT_MAX_PIECES) return null;
  const feet = new Set<string>();
  for (const e of o.b as unknown[]) {
    if (!Array.isArray(e) || e.length < 6 || e.length > 7) return null;
    const [kind, side, x, y, z, turns, health] = e as unknown[];
    const k = whole(kind, FORT_PIECE_KINDS.length - 1);
    if (k === null || whole(side, 1) === null || whole(turns, 3) === null) return null;
    if (![x, y, z].every((at) => typeof at === 'number' && Number.isFinite(at) && Math.abs(at) <= POS_LIMIT)) return null;
    if (e.length === 7 && !(typeof health === 'number' && health > 0 && health <= FORT_PIECES[FORT_PIECE_KINDS[k]!].health)) return null;
    feet.add(`${x},${y},${z}`);
  }
  // (No two pieces stand in the same place.)
  if (feet.size !== o.b.length) return null;
  return { p, n, s, ...(o.ot === 1 && p === FORT_COMBAT ? { ot: 1 as const } : {}), b: o.b as FortPieceCheckpoint[] };
}

/** A checkpoint's Breakthrough state (`bt`), checked and bounded, or null (the successor then starts the round again). */
function parseBreakthrough(v: unknown, players: number): BreakthroughCheckpoint | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const r = int(o.r, 1, 2);
  const s = int(o.s, 0, 256);
  const p = int(o.p, 0, 1_000_000);
  const out = int(o.o, 0, 2);
  const c = int(o.c, 0, 7 * 24 * 3600);
  if (r === null || s === null || p === null || out === null || c === null || !Array.isArray(o.res) || !Array.isArray(o.ob) || o.ob.length > 1024) return null;
  const res = o.res.slice(0, 16).flatMap((e): [string, number, number][] => {
    const team = Array.isArray(e) ? id(e[0]) : null;
    const n = Array.isArray(e) ? int(e[1], 0, 256) : null;
    const left = Array.isArray(e) ? int(e[2], 0, 7 * 24 * 3600) : null;
    return team && n !== null && left !== null ? [[team, n, left]] : [];
  });
  const ob: [number, number, number][] = [];
  for (const e of o.ob) {
    const st = Array.isArray(e) ? int(e[0], 0, 4) : null;
    const pr = Array.isArray(e) ? int(e[1], 0, 1000) : null;
    const fuse = Array.isArray(e) ? int(e[2], 0, 1_000_000) : null;
    if (st === null || pr === null || fuse === null) return null;
    ob.push([st, pr, fuse]);
  }
  const fp = parsePlaces(o.fp, players);
  const e = int(o.e, 0, 3600);
  return { r, s, p, o: out, c, ...(o.w === 1 ? { w: 1 as const } : {}), ...(o.q === 1 ? { q: 1 as const } : {}), ...(o.b === 1 ? { b: 1 as const } : {}), ...(e !== null ? { e } : {}), res, ob, ...(fp ? { fp } : {}) };
}

/** A checkpoint's vote, checked (`players`: how many players the checkpoint has), or null. */
function parseCheckpointVote(v: unknown, players: number): CheckpointVote | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (!Array.isArray(o.o) || o.o.length < 2 || o.o.length > 4) return null;
  const opts: VoteOption[] = [];
  for (const x of o.o as unknown[]) {
    const e = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
    const map = id(e.map, 80);
    if (!map || typeof e.name !== 'string' || typeof e.mode !== 'string' || !isGameMode(e.mode)) return null;
    opts.push({ map, name: e.name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80) || map, mode: e.mode });
  }
  const left = int(o.left, 0, 120);
  if (left === null) return null;
  const votes: [number, number][] = [];
  const seen = new Set<number>();
  for (const e of Array.isArray(o.votes) ? o.votes.slice(0, MAX_PLAYER_SLOTS) : []) {
    const who = Array.isArray(e) ? e[0] : null;
    const i = Array.isArray(e) ? e[1] : null;
    if (Number.isInteger(who) && Number.isInteger(i) && (who as number) >= 0 && (who as number) < players && (i as number) >= 0 && (i as number) < opts.length && !seen.has(who as number)) {
      seen.add(who as number);
      votes.push([who as number, i as number]);
    }
  }
  const out: CheckpointVote = { o: opts, votes, left };
  if (Number.isInteger(o.w) && (o.w as number) >= 0 && (o.w as number) < opts.length) {
    out.w = o.w as number;
    out.left = 0;
    if (o.by === 'votes' || o.by === 'host' || o.by === 'order' || o.by === 'none') out.by = o.by;
  }
  return out;
}

/** A join code the host named for its successor (the same shape as every join code). */
export const isJoinCode = (v: unknown): v is string => typeof v === 'string' && /^[A-HJKMNP-Z2-9]{6}$/.test(v);
