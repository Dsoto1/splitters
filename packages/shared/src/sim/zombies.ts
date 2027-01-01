import { horizontalDistance, type Vec3 } from '../math.ts';
import type { WaveCheckpoint } from '../net/handoff.ts';
import type { GameEvent } from '../protocol.ts';
import { PLAYER, TICK_RATE } from './constants.ts';

/**
 * Zombie survival: every player (and Player Bot) holds out together against
 * endless waves of zombies. Each wave brings more of them, tougher and a
 * little faster; a short break between waves lets everyone regroup, and the
 * fallen come back at the start of the next one. The game is over when
 * nobody is left standing; the score is the wave reached.
 */

/** A player those who rise come for. */
export interface Prey {
  pos: Vec3;
  eye: Vec3;
}

/** What raising enemies out of sight, and noticing the lost among them, needs from the match (the waves', sim/modes/turned.ts's). */
export interface RiseHost {
  readonly tick: number;
  /** Where zombies may come from: the map's NPC spawners first, then its spawn points, then open floor. */
  spawnSpots(): readonly Vec3[];
  /** Can one that rises here get to the players (Match.inPlay)? Asked for the place picked only. */
  inPlay(p: Vec3): boolean;
  /**
   * Did inPlay stop answering this tick, its searches used up, and say no to places it never looked at? Then no place is
   * picked, and whoever asks asks again in the next tick. A host that has this is never given a place out of play either;
   * without it (the waves'), with none in play any will do.
   */
  spent?(): boolean;
  /** Is there a clear line between two points? */
  sees(a: Vec3, b: Vec3): boolean;
  /** Raise one of wave `wave` at a spot, as tough as its kind is by then (sim/holdout.ts); returns its actor ID (or null when it couldn't be placed). */
  spawnZombie(pos: Vec3, wave: number): number | null;
  /** Where a living zombie is; null once it is down. */
  zombieAt(id: number): Vec3 | null;
  /**
   * Is it in a fight (a soldier who fired a moment ago)? It trades shots from cover and comes no nearer, but it isn't
   * lost. Zombies have to come close: never.
   */
  fighting?(id: number): boolean;
  /** Take one that got lost off the field, with no kill for anybody. */
  takeAway(id: number): void;
  random(): number;
}

/** What the director needs from the match. */
export interface ZombieHost extends RiseHost {
  /** Every player and Player Bot, alive or not. */
  players(): readonly { slot: number; alive: boolean; pos: Vec3; eye: Vec3; bot: boolean }[];
  /** A wave cleared: everyone standing is resupplied. */
  cleared?(wave: number): void;
  /** Bring a fallen player back. */
  revive(slot: number): void;
  emit(ev: GameEvent): void;
  /** Everyone is down: the round ends in defeat. */
  defeat(): void;
}

/** Seconds before the first wave, and between waves. */
export const ZOMBIE_FIRST_BREAK_SECONDS = 8;
export const ZOMBIE_BREAK_SECONDS = 12;
/** Zombies don't rise closer than this to a player, or in plain sight of one, when there's any other choice. */
const SPAWN_CLEAR = 16;
/** ...nor so far away that they take ages to arrive. */
const SPAWN_REACH = 70;
/** Further up or down than this, a player isn't on their floor: near is no longer with them. */
const SAME_FLOOR = 2.5;
/**
 * One that comes no nearer to anybody for this long and isn't in a fight (soldiers: ZombieHost.fighting), out of
 * everybody's sight and further than SPAWN_CLEAR (or a floor up or down), is lost (stuck, or on ground it can't leave):
 * it rises again elsewhere, so a wave can always be beaten. Nearer than that it may only be behind a door: it gets twice
 * as long (one in a hollow two steps from six players held a wave up for good).
 */
export const ZOMBIE_LOST_SECONDS = 30;
/** After a change of host in a wave, the first of those left rises this much later (s): everyone has time to reconnect. */
export const HANDED_WAVE_SECONDS = 5;

/** The most players (people and Player Bots) a Zombies match takes (owner, 2026-11-11: 16 for now, and a bigger horde). */
export const ZOMBIES_MAX_PLAYERS = 16;

/**
 * Zombies in wave `n` (1-based) for this many players. Humans count as one
 * each and Player Bots as a half (see `zombieHeadcount`), so the horde grows
 * with the squad, bots included, without a full bot squad doubling it.
 * Owner, 2026-11-11: a bigger horde (it was (4 + 3n) a wave, bots a third,
 * 32 up at once): a full squad of 16 people meets 85 in wave 1 and 255 by wave 10.
 */
export function zombiesInWave(n: number, players: number): number {
  return Math.round((6 + 4 * n) * (1 + 0.5 * Math.max(0, players - 1)));
}

/** Players for wave sizes: humans count as one, Player Bots as a half, never less than one. */
export function zombieHeadcount(players: readonly { bot: boolean }[]): number {
  return Math.max(1, players.reduce((n, p) => n + (p.bot ? 1 / 2 : 1), 0));
}

/** How many may be up at once: the rest wait their turn (64 at the most: with 16 players, 80 bodies fighting). */
export function zombieCap(n: number, players: number): number {
  return Math.min(64, Math.round(10 + 3 * n + 3 * Math.max(0, players - 1)));
}

/** Health multiple (on the zombie's own) and walking-speed multiple in wave `n`. */
export function zombieToughness(n: number): { health: number; speed: number } {
  return { health: 1 + 0.15 * (n - 1), speed: Math.min(1.25, 1 + 0.04 * (n - 1)) };
}

/**
 * A wave game's numbers (Zombies' are ZOMBIE_TUNING; Horde's in sim/horde.ts): enemies in a wave and up at once for
 * a headcount (zombieHeadcount), the breaks, how fast they arrive, and the line when it's over.
 */
export interface WaveTuning {
  inWave(n: number, players: number): number;
  cap(n: number, players: number): number;
  firstBreak: number;
  breakSeconds: number;
  /** Seconds between arrivals in wave `n`. */
  spawnEvery(n: number): number;
  /** The line when everyone is down: "Overrun on wave 4". */
  overLine(wave: number): string;
}

export const ZOMBIE_TUNING: WaveTuning = {
  inWave: zombiesInWave,
  cap: zombieCap,
  firstBreak: ZOMBIE_FIRST_BREAK_SECONDS,
  breakSeconds: ZOMBIE_BREAK_SECONDS,
  spawnEvery: (n) => Math.max(0.35, 1.6 - 0.1 * n),
  overLine: (w) => `Overrun on wave ${w}`,
};

/** How far a place is from the nearest of these players (a floor up or down counts double). */
const nearest = (players: readonly { pos: Vec3 }[], s: Vec3): number => Math.min(...players.map((p) => horizontalDistance(p.pos, s) + Math.abs(p.pos.y - s.y) * 2));

const inSight = (host: RiseHost, players: readonly Prey[], p: Vec3): boolean => players.some((x) => host.sees(x.eye, { x: p.x, y: p.y + PLAYER.eyeHeight, z: p.z }));

/** Those up, by actor ID: how near each has come to a player, and since when no nearer. */
export type Risen = Map<number, { near: number; since: number }>;

/** Once a second: takes the lost among `up` (ZOMBIE_LOST_SECONDS) off the field, and says who they were. */
export function takeLost(host: RiseHost, up: Risen, players: readonly Prey[]): number[] {
  const lost: number[] = [];
  if (!players.length) return lost;
  const tick = host.tick;
  for (const [id, z] of up) {
    const at = host.zombieAt(id)!;
    const near = nearest(players, at);
    const by = players.some((p) => horizontalDistance(p.pos, at) < SPAWN_CLEAR && Math.abs(p.pos.y - at.y) < SAME_FLOOR);
    if (near < z.near - 1 || host.fighting?.(id)) Object.assign(z, { near: Math.min(z.near, near), since: tick });
    else if (by) z.since += TICK_RATE / 2;
    if (tick - z.since < ZOMBIE_LOST_SECONDS * TICK_RATE) continue;
    if (inSight(host, players, at)) Object.assign(z, { near, since: tick });
    else {
      host.takeAway(id);
      lost.push(id);
    }
  }
  return lost;
}

/**
 * Where one rises: somewhere out of sight, not too close and not too far: a random pick among
 * the good spots, else the farthest spot that is at least out of sight, else
 * the farthest one. Only a spot in play; with none there, any (RiseHost.spent: none).
 */
export function risePlace(host: RiseHost, players: readonly Prey[]): Vec3 | null {
  const spots = host.spawnSpots();
  if (!spots.length) return null;
  // One by one, so only the places drawn are asked about (a look from every player to every place was 25 ms in one tick
  // with twelve of them spread out).
  const draw = (from: Vec3[], good: (s: Vec3) => boolean = () => true): Vec3 | null => {
    while (from.length) {
      const i = Math.floor(host.random() * from.length);
      const s = from[i]!;
      if (host.inPlay(s) && good(s)) return s;
      from[i] = from[from.length - 1]!;
      from.pop();
    }
    return null;
  };
  const any = (s: Vec3): Vec3 | null => (host.spent ? null : s);
  if (!players.length) return draw([...spots]) ?? any(spots[0]!);
  const near = new Map(spots.map((s) => [s, nearest(players, s)]));
  const seen = new Set<Vec3>();
  const hidden = (s: Vec3) => !seen.has(s) && (!inSight(host, players, s) || (seen.add(s), false));
  const at = draw(spots.filter((s) => near.get(s)! >= SPAWN_CLEAR && near.get(s)! <= SPAWN_REACH), hidden);
  if (at) return at;
  if (host.spent?.()) return null;
  const byDistance = [...spots].sort((a, b) => near.get(b)! - near.get(a)!);
  const far = byDistance.find((s) => near.get(s)! >= SPAWN_CLEAR && host.inPlay(s) && hidden(s));
  if (far) return far;
  // (Nor one in their sight while others haven't been looked at.)
  if (host.spent?.()) return null;
  return byDistance.find((s) => host.inPlay(s)) ?? any(byDistance[0]!);
}

export class ZombieSurvival {
  wave = 0;
  /** Best wave reached in this match (kept across games). */
  best = 0;
  private phase: 'break' | 'wave' = 'break';
  private toSpawn = 0;
  private readonly alive: Risen = new Map();
  private breakUntil: number;
  private nextSpawn = 0;
  private over = false;

  constructor(
    private readonly host: ZombieHost,
    private readonly tuning: WaveTuning = ZOMBIE_TUNING,
  ) {
    this.breakUntil = host.tick + tuning.firstBreak * TICK_RATE;
  }

  /** A new game: back to the first break. */
  reset(): void {
    this.wave = 0;
    this.phase = 'break';
    this.toSpawn = 0;
    this.alive.clear();
    this.breakUntil = this.host.tick + this.tuning.firstBreak * TICK_RATE;
    this.over = false;
  }

  /** Zombies still to beat this wave (up and yet to come). */
  get left(): number {
    return this.toSpawn + this.alive.size;
  }

  /** The wave being fought (whoever fell in it waits for the next), null in a break or once the game is over. */
  get fought(): number | null {
    return this.phase === 'wave' && !this.over ? this.wave : null;
  }

  /** Seconds until the next wave starts (0 during a wave). */
  get breakSeconds(): number {
    return this.phase === 'break' ? Math.max(0, Math.ceil((this.breakUntil - this.host.tick) / TICK_RATE)) : 0;
  }

  step(): void {
    if (this.over) return;
    const tick = this.host.tick;
    const players = this.host.players();
    if (this.wave > 0 && players.length && players.every((p) => !p.alive)) {
      this.over = true;
      this.host.emit({ e: 'msg', text: this.tuning.overLine(this.wave), secs: 5 });
      this.host.defeat();
      return;
    }
    for (const id of [...this.alive.keys()]) if (!this.host.zombieAt(id)) this.alive.delete(id);
    if (this.phase === 'break') {
      if (tick >= this.breakUntil) this.startWave(zombieHeadcount(players));
      return;
    }
    if (this.left === 0) {
      // Wave cleared: a breather, then the next.
      this.phase = 'break';
      this.breakUntil = tick + this.tuning.breakSeconds * TICK_RATE;
      this.host.cleared?.(this.wave);
      this.host.emit({ e: 'msg', text: `Wave ${this.wave} cleared`, secs: 4 });
      this.host.emit({ e: 'cue', cue: 'chime' });
      return;
    }
    if (tick % TICK_RATE === 0) this.findLost(players.filter((p) => p.alive));
    // Raise zombies up to the cap, a second or two apart (faster in later waves).
    if (this.toSpawn > 0 && this.alive.size < this.tuning.cap(this.wave, zombieHeadcount(players)) && tick >= this.nextSpawn) {
      const at = risePlace(this.host, players.filter((p) => p.alive));
      if (at) {
        const id = this.host.spawnZombie(at, this.wave);
        if (id !== null) {
          this.alive.set(id, { near: Infinity, since: tick });
          this.toSpawn--;
        }
      }
      this.nextSpawn = tick + Math.round(TICK_RATE * this.tuning.spawnEvery(this.wave));
    }
  }

  /** Once a second: whoever is lost (ZOMBIE_LOST_SECONDS) goes back among those still to rise. */
  private findLost(players: readonly Prey[]): void {
    for (const id of takeLost(this.host, this.alive, players)) {
      this.alive.delete(id);
      this.toSpawn++;
    }
  }

  private startWave(players: number): void {
    this.wave++;
    this.best = Math.max(this.best, this.wave);
    this.phase = 'wave';
    this.toSpawn = this.tuning.inWave(this.wave, Math.max(1, players));
    this.nextSpawn = this.host.tick;
    for (const p of this.host.players()) if (!p.alive) this.host.revive(p.slot);
    this.host.emit({ e: 'msg', text: `Wave ${this.wave}`, secs: 3 });
    this.host.emit({ e: 'cue', cue: 'alarm' });
  }

  /** [wave, zombies left, seconds to the next wave, best wave]. */
  snapshot(): [number, number, number, number] {
    return [this.wave, this.left, this.breakSeconds, this.best];
  }

  /** Host handoff: the wave as it stands, for the checkpoint (`zo`; net/handoff.ts WaveCheckpoint). */
  zoState(): WaveCheckpoint {
    return [this.wave, this.best, this.left, this.phase === 'break' ? Math.max(1, this.breakSeconds) : 0];
  }

  /**
   * Host handoff: carry on from a checkpoint's `zo`, `age` seconds old (Match.resume, after its reset; null: between
   * matches, where only the best wave comes over). A break goes on, for a second at least; a wave goes on with as many as
   * were left of it, who rise anew. The fallen wait for the next wave as they did, and what the old host said and gave for
   * a wave isn't said or given again.
   */
  restoreZoState([wave, best, left, seconds]: WaveCheckpoint, age: number | null): void {
    this.best = Math.max(this.best, best, wave);
    if (age === null) return;
    this.wave = wave;
    if (seconds > 0 || !left) {
      this.breakUntil = this.host.tick + Math.max(1, seconds - age) * TICK_RATE;
      return;
    }
    this.phase = 'wave';
    this.toSpawn = left;
    this.nextSpawn = this.host.tick + HANDED_WAVE_SECONDS * TICK_RATE;
  }
}
