import ownerAudio from '../../../../content/owner-audio.json';
import type { AudioSystem, SoundId, VoiceLine } from './audio.ts';
import { versioned } from '../assetUrl.ts';

/** Every announcer line (content/owner-audio.json). */
export const VOICE_LINES = Object.keys(ownerAudio.announcer) as VoiceLine[];

/**
 * Lines shipped but switched off (`disabled: true` in content/owner-audio.json; owner, 2026-11-23: "We ain't no botta,
 * boi" and "That guy just blew up a dog"): never said, never loaded. Delete the flag to switch one back on.
 */
export const DISABLED_LINES: ReadonlySet<VoiceLine> = new Set(
  (Object.entries(ownerAudio.announcer) as [VoiceLine, { disabled?: boolean }][]).filter(([, v]) => v.disabled).map(([id]) => id),
);

/** The lines the announcer can say (and loads). */
export const ACTIVE_LINES = VOICE_LINES.filter((id) => !DISABLED_LINES.has(id));

let voiceAsked = false;

/**
 * Load the announcer's lines into `audio` (about half a megabyte): once audio is unlocked and the game's own sounds
 * are in, when the page is idle, so a match (or MapMaker's Test) never waits on them; a line not in yet falls back
 * or is skipped. Once a page.
 */
export function loadVoiceLines(audio: AudioSystem): void {
  if (voiceAsked) return;
  voiceAsked = true;
  audio.onUnlock(() =>
    void audio.load().then(() => {
      const go = () => {
        const ctx = audio.context;
        if (!ctx) return;
        for (const id of ACTIVE_LINES) {
          void fetch(versioned(`${import.meta.env.BASE_URL}voice/${id}.ogg`))
            .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`${res.status}`))))
            .then((data) => ctx.decodeAudioData(data))
            .then(
              (buf) => {
                audio.voice.set(id, buf);
                audio.stats.voice++;
              },
              (err) => {
                audio.stats.voiceFailed++;
                console.warn(`announcer line ${id} failed to load`, err);
              },
            );
        }
      };
      if (typeof requestIdleCallback === 'function') requestIdleCallback(go, { timeout: 4000 });
      else setTimeout(go, 1000);
    }),
  );
}

/**
 * The announcer (docs/AUDIO_MUSIC_ANNOUNCER_PLAN.md, "Announcer"): which of the owner's lines to say, when.
 *
 * One line at a time, at least COOLDOWN seconds from one start to the next; when several wait, the most important
 * goes first (PRIORITY: match flow, objectives, multi-kills, streaks, special kills, hype), and a newer line of the
 * same kind takes a waiting one's place (a grenade's three kills say the best of them, once). A line that has
 * waited too long is dropped (old news). Kill lines are only ever queued for the player they're about (the session
 * calls `kill` with its own slot); team and match lines are heard by everyone. A line that can't be heard yet (not
 * loaded) falls back to the old Kenney line where there is one, or is skipped.
 */
export const PRIORITY = { flow: 0, objective: 1, multi: 2, streak: 3, special: 4, hype: 5 } as const;
export type Priority = keyof typeof PRIORITY;

/** Seconds from one line's start to the next's (and at least a short breath after it ends). */
export const COOLDOWN = 2.5;
const BREATH = 0.3;
/** Kills this close together (seconds) make a multi-kill chain (the kill sound's window, sessionAudio.ts). */
export const MULTI_KILL_WINDOW = 4;
/** Kills from one explosion arrive together: this close (seconds) and from the same blast. */
const BLAST_WINDOW = 0.25;
/** A headshot from this far (m) says "Dome shot". */
export const DOME_SHOT_RANGE = 40;
/** Seconds a line may wait before it's dropped (match flow and objectives wait longer). */
const STALE = { flow: 8, objective: 5, multi: 3, streak: 3.5, special: 3.5, hype: 4 } as const;
/**
 * The most of one frame's time (s) that counts against a waiting line: on a slow machine (frames seconds apart: two
 * views drawn in software) a line isn't old news before a frame could say it.
 */
export const MAX_FRAME_S = 0.25;
/**
 * Hype fills the kills of a spree that say nothing else: about one time in two, at most once in this many seconds, a
 * beat after the line before it, and never straight after another hype line.
 */
const HYPE_CHANCE = 1 / 2;
const HYPE_GAP = 8;
const HYPE_BEAT = 0.8;
/** "Hail to the chief" at most once a minute. */
const LEAD_GAP = 60;

export const HYPE_LINES: readonly VoiceLine[] = ['this_is_wild', 'incredible', 'can_you_believe_it', 'i_freakin_love_it', 'did_you_see_that', 'give_me_more', 'youre_my_boy_blue'];

/**
 * One spree a life (owner, 2026-11-18: "keep track of my spree and keep going and not repeat"): a line at each of these
 * kills without dying, each once a life. Every one has a line of its own (the owner's recordings of 2026-12-30).
 */
export const STREAK_LINES: ReadonlyMap<number, VoiceLine> = new Map([
  [3, 'youre_heating_up'],
  [5, 'killing_spree'],
  [7, 'absolutely_ruthless'],
  [10, 'eviscerator'],
  [12, 'somebody_stop_this_guy'],
  [15, 'never_stop'],
  [20, 'this_is_getting_ridiculous'],
  [25, 'you_are_the_final_boss'],
]);
/** The dozen's other line: the two take turns, life by life. */
const DOZEN: readonly VoiceLine[] = ['somebody_stop_this_guy', 'a_dozen_you_buying_in_bulk'];
/** A melee kill's lines and those of three deaths in a row, in turn. */
const MELEE_LINES: readonly VoiceLine[] = ['twist_his_eggplant', 'you_brought_a_what_to_a_gunfight', 'oh_thats_just_disrespectful'];
const DRY_LINES: readonly VoiceLine[] = ['irate_now', 'medic_actually_never_mind'];
/** The last one standing on a side, in turn. */
const LAST_LINES: readonly VoiceLine[] = ['timmy', 'last_man_standing'];
/** The clock's lines, by the seconds left: each once a match, and old news after CLOCK_STALE seconds. */
const CLOCK_LINES: readonly (readonly [number, VoiceLine])[] = [
  [60, 'one_minute_left'],
  [30, 'thirty_seconds_remaining'],
  [10, 'ten_seconds_remaining'],
];
const CLOCK_STALE = 2;
/** Health (of 1) at or under which a kill of yours is a narrow one ("How are you still alive?!"). */
const NARROW = 0.15;
/** A comeback: you win having been behind by at least this share of the winning score, and by at least two. */
const COMEBACK = 1 / 3;

/** The hype lines that fill a spree's quiet kills: those the spree doesn't say as its own. */
const FILL_LINES: readonly VoiceLine[] = HYPE_LINES.filter((l) => ![...STREAK_LINES.values()].includes(l));
const HEADSHOT_LINES: readonly VoiceLine[] = ['headshot', 'brain_cave', 'dome_shot'];

/** What the announcer says through: an owner line (its length in seconds, or null if it can't be heard) or a Kenney sound. */
export interface AnnouncerOut {
  speak(line: VoiceLine): number | null;
  sound(id: SoundId): number | null;
}

/** One kill, as the announcer needs it. */
export interface KillInfo {
  killer: number | null;
  victim: number;
  /** A team kill. */
  tk?: boolean;
  headshot?: boolean;
  /** Metres between killer and victim, where known. */
  distance?: number | null;
  melee?: boolean;
  /** Killed by a blast; `blast` tells explosions apart (the same blast's kills share it). */
  explosive?: boolean;
  blast?: string | null;
  /** The killer's health at the kill, 0 to 1, where known. */
  health?: number | null;
  /** The victim plays a character from the animals group. */
  victimAnimal?: boolean;
}

interface Pending {
  what: { line: VoiceLine } | { sound: SoundId };
  prio: Priority;
  /** A newer line of the same group replaces a waiting one. */
  group: string;
  at: number;
  /** Seconds it may wait, where not its priority's (STALE). */
  stale?: number;
}

/**
 * The one voice an announcer speaks with: when its next line may start, when the last one ends, and whether that was
 * a hype line. Split screen (docs/SPLIT_SCREEN.md, "Sound"): every player on the screen has their own announcer for
 * their own kills, and they share this, so there is one line at a time for the one pair of speakers.
 */
export interface AnnouncerVoice {
  freeAt: number;
  lastEnd: number;
  lastWasHype: boolean;
}

export class Announcer {
  private queue: Pending[] = [];
  private lastHypeAt = -Infinity;
  private lastHype: VoiceLine | null = null;
  private headshotTurn = 0;
  /** Your kills this life, your kills in the current chain, deaths since your last kill. */
  private life = 0;
  private chain = 0;
  private chainAt = -Infinity;
  private chainExplosive = false;
  /** This life: the longest chain announced, and every line said for its kills (none is said twice in a life). */
  private bestChain = 0;
  private lifeLines = new Set<VoiceLine>();
  private blastKills = 0;
  private blastKey: string | null = null;
  private blastAt = -Infinity;
  private dryDeaths = 0;
  /** Everyone's kills this life (for "Later, gator": you end a streak of 5 or more). */
  private readonly lives = new Map<number, number>();
  /** Once a match. */
  private clockSaid = new Set<number>();
  private saidTenLeft = false;
  private fightAt = -Infinity;
  private lastTime: number | null = null;
  private leading: boolean | null = null;
  private leadAt = -Infinity;
  private lastAliveRound: number | null = null;
  /** The mode as last seen (null: not yet): overtime on, a wave in play, the deciding round announced. */
  private overtime: boolean | null = null;
  private waveOn: boolean | null = null;
  private saidSudden = false;
  /** The furthest you have been behind the leader this match. */
  private behind = 0;
  /** The humorous lines said this match (each once), and whose turn it is among lines that take turns. */
  private quips = new Set<VoiceLine>();
  private turns = new Map<readonly VoiceLine[], number>();
  /** Lines said, for tests. */
  readonly said: string[] = [];

  constructor(
    private readonly out: AnnouncerOut,
    private readonly me: () => number,
    private readonly rng: () => number = Math.random,
    /** When the next line may start, when the last one ends, and whether it was hype (shared on a shared screen). */
    readonly voice: AnnouncerVoice = { freeAt: 0, lastEnd: 0, lastWasHype: false },
  ) {}

  /** A new match (or rejoining): forget the last one's counts. */
  /** The clock at the last update (null: none yet). */
  private lastUpdate: number | null = null;

  reset(): void {
    this.queue = [];
    this.life = this.chain = this.blastKills = this.dryDeaths = 0;
    this.chainAt = this.blastAt = -Infinity;
    this.newLife();
    this.lives.clear();
    this.clockSaid.clear();
    this.quips.clear();
    this.overtime = this.waveOn = null;
    this.saidSudden = this.saidTenLeft = false;
    this.behind = 0;
    this.lastTime = null;
    this.leading = null;
    this.lastAliveRound = null;
  }

  // ------------------------------------------------------------ the queue

  private push(what: Pending['what'], prio: Priority, group: string, now: number, stale?: number): void {
    this.queue = this.queue.filter((p) => p.group !== group);
    this.queue.push({ what, prio, group, at: now, ...(stale !== undefined ? { stale } : {}) });
  }

  line(line: VoiceLine, prio: Priority, now: number, group: string = line, stale?: number): void {
    if (DISABLED_LINES.has(line)) return;
    this.push({ line }, prio, group, now, stale);
  }

  /** The next of lines that take turns. */
  private turn(lines: readonly VoiceLine[]): VoiceLine {
    const n = this.turns.get(lines) ?? 0;
    this.turns.set(lines, n + 1);
    return lines[n % lines.length]!;
  }

  /** A Kenney announcer sound through the same queue (win, lose, tie: lines the owner's set has no match for). */
  sound(id: SoundId, prio: Priority, now: number, group: string = id): void {
    this.push({ sound: id }, prio, group, now);
  }

  /** Call every frame: say the most important waiting line once the last one is done. */
  update(now: number): void {
    // A long frame holds the waiting lines: only MAX_FRAME_S of it counts against them.
    const lost = this.lastUpdate === null ? 0 : now - this.lastUpdate - MAX_FRAME_S;
    if (lost > 0) for (const p of this.queue) p.at = Math.min(now, p.at + lost);
    this.lastUpdate = now;
    this.queue = this.queue.filter((p) => now - p.at <= (p.stale ?? STALE[p.prio]));
    if (!this.queue.length || now < this.voice.freeAt) return;
    this.queue.sort((a, b) => PRIORITY[a.prio] - PRIORITY[b.prio] || a.at - b.at);
    const next = this.queue[0]!;
    // Hype only into a quiet moment: never with another line waiting, and a beat after the last.
    if (next.prio === 'hype' && now < this.voice.lastEnd + HYPE_BEAT) return;
    this.queue.shift();
    // Never two hype lines back to back.
    if (next.prio === 'hype' && this.voice.lastWasHype) return;
    let secs: number | null;
    if ('line' in next.what) {
      secs = this.out.speak(next.what.line);
      if (secs === null) {
        const fb = FALLBACKS[next.what.line];
        secs = fb ? this.out.sound(fb) : null;
      }
      if (secs !== null) this.said.push(next.what.line);
    } else {
      secs = this.out.sound(next.what.sound);
      if (secs !== null) this.said.push(next.what.sound);
    }
    if (secs === null) return;
    this.voice.lastWasHype = next.prio === 'hype';
    this.voice.lastEnd = now + secs;
    this.voice.freeAt = Math.max(now + COOLDOWN, this.voice.lastEnd + BREATH);
  }

  /** What waits to be said (tests). */
  waiting(): string[] {
    return this.queue.map((p) => ('line' in p.what ? p.what.line : p.what.sound));
  }

  // ------------------------------------------------------------ match flow

  /** The start countdown's seconds left: "3, 2, 1, FIGHT!" begins at 3 so its "FIGHT" lands on the start. */
  countdown(secondsLeft: number, now: number): boolean {
    if (secondsLeft !== 3 || now - this.fightAt < 6) return false;
    // Said at once, over anything else (nothing else is said in a countdown); not loaded yet, the start says "Fight!".
    const secs = this.out.speak('fight_321');
    if (secs === null) return false;
    this.said.push('fight_321');
    this.fightAt = now;
    this.queue = this.queue.filter((p) => p.group !== 'fight');
    this.voice.lastEnd = now + secs;
    this.voice.freeAt = Math.max(now + COOLDOWN, this.voice.lastEnd + BREATH);
    return true;
  }

  /** The match or a round started (Fight!): the countdown's line if it hasn't just been said. */
  started(now: number): void {
    if (now - this.fightAt < 6) return;
    this.fightAt = now;
    this.line('fight_321', 'flow', now, 'fight');
  }

  /** Each snapshot while playing: the match clock (seconds; 0 when there is none). */
  clock(timeLeft: number, now: number): void {
    const before = this.lastTime;
    this.lastTime = timeLeft;
    if (before === null || timeLeft <= 0) return;
    for (const [secs, line] of CLOCK_LINES) {
      if (this.clockSaid.has(secs) || before <= secs || timeLeft > secs || timeLeft <= secs * 0.75) continue;
      this.clockSaid.add(secs);
      this.line(line, 'flow', now, 'clock', CLOCK_STALE);
    }
  }

  /**
   * Each snapshot while playing: the leader's score (the leading team's in team modes), the score limit (0: none),
   * and whether you (FFA) or your team lead outright; `mine`: your score (your team's), for a comeback.
   */
  scores(leader: number, limit: number, iLead: boolean, now: number, mine = leader): void {
    this.behind = Math.max(this.behind, leader - mine);
    if (!this.saidTenLeft && limit >= 20 && leader >= limit - 10 && leader < limit) {
      this.saidTenLeft = true;
      this.line('ten_kills_left', 'flow', now);
    }
    const was = this.leading;
    this.leading = iLead;
    if (was === false && iLead && leader > 0 && now - this.leadAt >= LEAD_GAP) {
      this.leadAt = now;
      this.line('hail_to_the_cheet', 'special', now);
    }
  }

  /** A Breakthrough or Bomb round's end, by side. */
  sideWon(attackers: boolean, now: number): void {
    this.line(attackers ? 'attackers_win' : 'defenders_win', 'flow', now, 'round');
  }

  /**
   * Each snapshot while playing, what the mode says of itself: `overtime` (Capture the Flag, Fort Wars: the next capture
   * wins), `deciding` (the round in play or coming decides the match) and `wave` (a wave mode: one is on, or null).
   * Only what changes while you watch is news: someone joining in overtime isn't told it has begun.
   */
  mode(state: { overtime?: boolean; deciding?: boolean; wave?: boolean | null }, now: number): void {
    const { overtime = false, deciding = false, wave = null } = state;
    if (overtime && this.overtime === false) this.line('overtime_next_capture_wins', 'objective', now, 'mode');
    this.overtime = overtime;
    if (deciding && !this.saidSudden) {
      this.saidSudden = true;
      this.line('sudden_death', 'flow', now);
    }
    if (wave !== null) {
      if (this.waveOn !== null && wave !== this.waveOn) this.line(wave ? 'wave_incoming' : 'wave_survived', 'objective', now, 'mode');
      this.waveOn = wave;
    }
  }

  /** You won (your team did) with `score`: a comeback, if you were far enough behind on the way. */
  private comeback(score: number): boolean {
    return this.behind >= Math.max(2, score * COMEBACK);
  }

  /**
   * The match is over: you top the board (the long line), and the next map loads after the scoreboard. `won`: the score
   * you (your team) won with, null if you didn't; a win from far behind is said in place of the long line.
   */
  matchOver(topScorer: boolean, nextMap: boolean, now: number, won: number | null = null): void {
    if (won !== null && this.comeback(won)) this.line('comeback_of_the_century', 'flow', now);
    else if (topScorer) this.line('this_is_my_rifle', 'flow', now);
    if (nextMap) this.line('next_in_queue', 'flow', now + 0.01);
  }

  // ------------------------------------------------------------ objectives (heard by all)

  flag(action: 'take' | 'drop' | 'return' | 'capture', now: number): void {
    const line = ({ take: 'flag_taken', drop: 'flag_dropped', return: 'flag_returned', capture: 'flag_captured' } as const)[action];
    this.line(line, 'objective', now, 'flag');
  }

  bomb(action: 'plant' | 'defuse', now: number): void {
    this.line(action === 'plant' ? 'bomb_planted' : 'bomb_disarmed', 'objective', now, 'bomb');
  }

  /** King of the Hill: the hill moved, or someone contests the one your side holds. */
  hill(what: 'move' | 'contested', now: number): void {
    this.line(what === 'move' ? 'the_hill_has_moved' : 'hill_contested', 'objective', now, 'hill');
  }

  hostageRescued(now: number): void {
    this.line('hostage_rescued', 'objective', now, 'hostage');
  }

  /** Breakthrough: a sector fell; or the attackers' reinforcements are spent (said to the attackers: a life each). */
  sector(now: number): void {
    this.line('sector_secured', 'objective', now, 'sector');
  }
  oneLife(now: number): void {
    this.line('one_life_remaining', 'objective', now, 'sector');
  }

  /** Last Man Standing: a round won as the last one alive. */
  lastStanding(now: number): void {
    this.line('last_man_standing', 'flow', now, 'round');
  }

  /** Your callout (sim/awards.ts): revenge on whoever downed you last, or the same player downed again and again. */
  callout(a: 'revenge' | 'nemesis', now: number): void {
    this.line(a === 'revenge' ? 'revenge' : 'that_was_personal', 'special', now, 'special');
  }

  /** Elimination rounds: you're the last one standing on your team (once a round). */
  lastAlive(round: number, now: number): void {
    if (this.lastAliveRound === round) return;
    this.lastAliveRound = round;
    this.line(this.turn(LAST_LINES), 'objective', now);
  }

  /** Roulette: your life rolled the jackpot. */
  jackpot(now: number): void {
    this.line('tree_fiddy', 'special', now);
  }

  // ------------------------------------------------------------ kills (yours only)

  kill(k: KillInfo, now: number): void {
    const me = this.me();
    const victimStreak = this.lives.get(k.victim) ?? 0;
    this.lives.delete(k.victim);
    if (k.killer !== null && k.killer !== k.victim) {
      if (k.tk) this.lives.delete(k.killer);
      else this.lives.set(k.killer, (this.lives.get(k.killer) ?? 0) + 1);
    }
    if (k.victim === me) {
      this.life = 0;
      this.chain = 0;
      this.newLife();
      // Three deaths in a row without a kill (however they came).
      if (++this.dryDeaths >= 3) {
        this.dryDeaths = 0;
        this.line(this.turn(DRY_LINES), 'special', now);
      }
      return;
    }
    if (k.killer !== me) return;
    if (k.tk) {
      this.life = 0;
      this.chain = 0;
      this.newLife();
      return;
    }
    this.dryDeaths = 0;
    this.life++;
    // The chain: each kill within the window of the last.
    if (now - this.chainAt <= MULTI_KILL_WINDOW) {
      this.chain++;
      this.chainExplosive &&= !!k.explosive;
    } else {
      this.chain = 1;
      this.chainExplosive = !!k.explosive;
    }
    this.chainAt = now;
    if (k.explosive && k.blast && k.blast === this.blastKey && now - this.blastAt <= BLAST_WINDOW) this.blastKills++;
    else this.blastKills = k.explosive ? 1 : 0;
    this.blastKey = k.explosive ? (k.blast ?? null) : null;
    this.blastAt = now;

    let said = false;
    const multi = this.multiLine();
    if (multi) {
      this.lifeLine(multi, 'multi', now, 'multi');
      said = true;
    }
    const streak = this.life === 12 ? this.turn(DOZEN) : STREAK_LINES.get(this.life);
    if (streak && !this.lifeLines.has(streak)) {
      this.lifeLine(streak, 'streak', now, 'streak');
      said = true;
    }
    // A switched-off line's moment goes silent (the blown-up animal, owner 2026-11-23).
    const special = victimStreak >= 5 ? 'later_gator' : k.explosive && k.victimAnimal ? 'blew_up_a_dog' : k.melee ? this.turn(MELEE_LINES) : k.headshot ? this.headshotLine(k.distance) : null;
    if (special && !DISABLED_LINES.has(special)) {
      this.line(special, 'special', now, 'special');
      said = true;
    }
    // Hype fills the spree's quiet kills (from the second on): never the spree's own lines, never the last one again.
    if (!said && this.life >= 2 && now - this.lastHypeAt >= HYPE_GAP && this.rng() < HYPE_CHANCE) {
      const quip = this.quip(k);
      const pool = quip ? [quip] : FILL_LINES.filter((l) => l !== this.lastHype);
      this.lastHypeAt = now;
      this.lastHype = pool[Math.floor(this.rng() * pool.length)] ?? pool[0]!;
      this.line(this.lastHype, 'hype', now, 'hype');
    }
  }

  /** A quiet kill with something to joke about, in place of hype: each of these lines once a match. */
  private quip(k: KillInfo): VoiceLine | null {
    const fits: (VoiceLine | false)[] = [
      !!k.health && k.health <= NARROW && 'how_are_you_still_alive',
      this.chain >= 3 && 'well_that_escalated_quickly',
      !!k.explosive && 'physics_has_left_the_building',
      !!k.explosive && 'somebody_check_on_that_man',
      (k.distance ?? 0) >= DOME_SHOT_RANGE && 'thats_going_in_the_highlight_reel',
      this.life > 25 && 'im_running_out_of_things_to_say',
    ];
    const line = fits.find((l): l is VoiceLine => l !== false && !this.quips.has(l) && !DISABLED_LINES.has(l)) ?? null;
    if (line) this.quips.add(line);
    return line;
  }

  /** A new life (or a new match): the spree, its best chain and the lines it said start again. */
  private newLife(): void {
    this.bestChain = 0;
    this.lifeLines.clear();
  }

  /** A line about this life's spree: remembered, so it isn't said again before you die. */
  private lifeLine(line: VoiceLine, prio: Priority, now: number, group: string): void {
    this.lifeLines.add(line);
    this.line(line, prio, now, group);
  }

  /**
   * The chain's line, if it is news: a chain longer than any announced this life (Double and Triple once a life at
   * most), never a line this life has said already; four or more from one blast is Server overload, once a life.
   */
  private multiLine(): VoiceLine | null {
    const n = this.chain;
    if (this.blastKills >= 4 && !this.lifeLines.has('server_overload')) {
      this.bestChain = Math.max(this.bestChain, n);
      return 'server_overload';
    }
    if (n < 2 || n <= this.bestChain) return null;
    let line: VoiceLine = n >= 8 ? 'server_overload' : n >= 6 ? 'mega_kill' : n === 5 ? 'multi_kill' : n === 4 ? 'quadra_kill' : n === 3 ? 'triple_kill' : 'double_kill';
    // Two or three kills, every one of them a blast: "Mr Boombastic" (once a life) in place of Double or Triple.
    if ((n === 2 || n === 3) && this.chainExplosive && !this.lifeLines.has('mr_boombastic')) line = 'mr_boombastic';
    // (A chain that goes on past Server overload.)
    if (n > 8 && this.lifeLines.has(line)) line = 'brother_i_cant_count_that_high';
    if (this.lifeLines.has(line)) return null;
    this.bestChain = n;
    return line;
  }

  private headshotLine(distance: number | null | undefined): VoiceLine {
    if (distance !== null && distance !== undefined && distance >= DOME_SHOT_RANGE) return 'dome_shot';
    const line = HEADSHOT_LINES[this.headshotTurn % HEADSHOT_LINES.length]!;
    this.headshotTurn++;
    return line;
  }
}

/** The old Kenney lines stand in where an owner line isn't loaded yet. */
const FALLBACKS: Partial<Record<VoiceLine, SoundId>> = {
  fight_321: 'announce.fight',
  double_kill: 'announce.multikill',
  triple_kill: 'announce.multikill',
  quadra_kill: 'announce.multikill',
  multi_kill: 'announce.multikill',
  mega_kill: 'announce.multikill',
  server_overload: 'announce.multikill',
  mr_boombastic: 'announce.multikill',
};

/** Whether `slot` tops the board at the end: the most kills, above zero, nobody level. */
export function topScorer(scores: readonly { s: number; k: number }[], slot: number): boolean {
  const mine = scores.find((x) => x.s === slot)?.k ?? 0;
  return mine > 0 && scores.every((x) => x.s === slot || x.k < mine);
}
