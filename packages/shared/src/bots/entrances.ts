import type { Vec3 } from '../math.ts';
import { TICK_RATE } from '../sim/constants.ts';
import type { Corridor } from '../nav/corridors.ts';

/** For comparing (docs/bots/2027-01-02-entrances): the planner's memory of entrances, fighting bots heeding it, the flanker. */
export const ENTRANCE_SWITCHES = { memory: true, cover: true, flanker: true };

/**
 * What a side remembers of the map's entrances (BOT-ENTRANCES; docs/bots/2027-01-02-entrances): each doorway by itself,
 * what it cost the side lately. A loss at a door used to count against every route within 12 m of it, the one beside the
 * building too. It fades with time and eases as teammates get through. One number per entrance: no search, no randomness.
 */
export interface Entrance {
  /** The middle of its foot. */
  readonly pos: Vec3;
  /** Across the wall it is in (a unit vector on the ground; either way). */
  readonly nx: number;
  readonly nz: number;
  /** Half its width (m). */
  readonly half: number;
}

/** A loss or a hit this close to an entrance (m), on its floor, is its. */
const AT_ENTRANCE = 5;
const FLOOR_BELOW = 1;
const FLOOR_ABOVE = 2.5;
/** What it remembers halves in this long (ticks). */
const HALF_LIFE = TICK_RATE * 20;
/** What 100 points of damage count, a loss being 1. */
const HIT_SHARE = 0.5;
/** What is left of it when a teammate gets through. */
const EASED = 0.6;
/** This far past the line of an entrance (m) a member is clear of it. */
const CLEAR = 1.5;
/** Below this an entrance is forgotten. */
const FORGOTTEN = 0.05;
/** From this danger on a fighting bot would rather not go through (one loss in the last half minute, or a few hits). */
const HEED = 0.3;
/** What going through costs a cover spot's score (cover.ts: a spot 5 m off costs 4, a good one gains 3), a loss and at most. */
const RISK = 3;
const MOST_RISK = 6;
/** From this danger on (two losses not long ago) the next attacker to set out is sent another way. */
export const FLANK_FROM = 1;

export class EntranceMemory {
  private readonly value: Float64Array;
  private readonly since: Float64Array;
  /** The entrances it remembers something of (a few). */
  private readonly known: number[] = [];
  /** By entrance, each member by it: the side it was last clear on, and whether it is over the line from there. */
  private readonly passing: (Map<number, { from: number; over: boolean }> | undefined)[] = [];

  constructor(readonly entrances: readonly Entrance[]) {
    this.value = new Float64Array(entrances.length);
    this.since = new Float64Array(entrances.length);
  }

  /** How dangerous an entrance is to the side now: about the losses there in the last half minute. */
  danger(i: number, tick: number): number {
    const v = this.value[i] ?? 0;
    return v > 0 ? v * 2 ** (-(tick - this.since[i]!) / HALF_LIFE) : 0;
  }

  /** A member died here: the entrance it counts against, or -1 (in the open). */
  loss(pos: Vec3, tick: number): number {
    const i = this.near(pos);
    if (i >= 0) this.set(i, this.danger(i, tick) + 1, tick);
    return i;
  }

  /** A member lost `damage` points here. */
  hit(pos: Vec3, damage: number, tick: number): void {
    const i = this.near(pos);
    if (i >= 0) this.set(i, this.danger(i, tick) + (Math.min(damage, 100) / 100) * HIT_SHARE, tick);
  }

  /**
   * A living member went from `a` to `b`: a dangerous entrance eases once it stands clear on the other side of it than it
   * came from, having gone through. Stepping over the line and back in a fight there eases nothing.
   */
  moved(slot: number, a: Vec3, b: Vec3, tick: number): void {
    for (const i of this.known) {
      const e = this.entrances[i]!;
      const going = (this.passing[i] ??= new Map<number, { from: number; over: boolean }>());
      let g = going.get(slot);
      if (!g) going.set(slot, (g = { from: sideOf(e, a), over: false }));
      if (crosses(e, a, b)) g.over = !g.over;
      if (Math.abs(across(e, b)) < CLEAR) continue;
      const now = sideOf(e, b);
      if (g.over && now !== g.from) this.set(i, this.danger(i, tick) * EASED, tick);
      g.from = now;
      g.over = false;
    }
  }

  /** A member died, or is somewhere else at once (back at its spawn): what it was going through is over. */
  gone(slot: number): void {
    for (const i of this.known) this.passing[i]?.delete(slot);
  }

  /** Forgets what has faded (once a second: the planner's update), so that asking looks at the few that count. */
  fade(tick: number): void {
    for (let k = this.known.length - 1; k >= 0; k--) {
      const i = this.known[k]!;
      if (this.danger(i, tick) >= FORGOTTEN) continue;
      this.value[i] = 0;
      this.passing[i]?.clear();
      this.known.splice(k, 1);
    }
  }

  /** The dearest dangerous entrance straight from `a` to `b`, as a cost for a spot's score (0: none). */
  risk(a: Vec3, b: Vec3, tick: number): number {
    let most = 0;
    for (const i of this.known) {
      const d = this.danger(i, tick);
      if (d >= HEED && d > most && crosses(this.entrances[i]!, a, b)) most = d;
    }
    return Math.min(MOST_RISK, most * RISK);
  }

  /** Whether it remembers anything (tests, measuring). */
  any(): boolean {
    return this.known.length > 0;
  }

  /** Whether any entrance is dangerous enough to heed now. */
  wary(tick: number): boolean {
    return this.known.some((i) => this.danger(i, tick) >= HEED);
  }

  private set(i: number, v: number, tick: number): void {
    if (!(this.value[i]! > 0)) this.known.push(i);
    this.value[i] = v;
    this.since[i] = tick;
  }

  /** The nearest entrance within AT_ENTRANCE on this floor, or -1. */
  private near(p: Vec3): number {
    let best = -1;
    let bestD = AT_ENTRANCE * AT_ENTRANCE;
    for (let i = 0; i < this.entrances.length; i++) {
      const e = this.entrances[i]!.pos;
      if (p.y < e.y - FLOOR_BELOW || p.y > e.y + FLOOR_ABOVE) continue;
      const d = (p.x - e.x) * (p.x - e.x) + (p.z - e.z) * (p.z - e.z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }
}

/** How far in front of the line of an entrance (m; negative: behind it), and which side that is (on the line: in front). */
const across = (e: Entrance, p: Vec3): number => (p.x - e.pos.x) * e.nx + (p.z - e.pos.z) * e.nz;
const sideOf = (e: Entrance, p: Vec3): number => (across(e, p) >= 0 ? 1 : -1);

/** Whether the step or stretch of a route from `a` to `b` goes through an entrance. */
export function crosses(e: Entrance, a: Vec3, b: Vec3): boolean {
  // (Ending on the line and going on from it is once through.)
  if (sideOf(e, a) === sideOf(e, b)) return false;
  const sa = across(e, a);
  const sb = across(e, b);
  const f = sa / (sa - sb);
  const y = a.y + (b.y - a.y) * f;
  if (y < e.pos.y - FLOOR_BELOW || y > e.pos.y + FLOOR_ABOVE) return false;
  const x = a.x + (b.x - a.x) * f - e.pos.x;
  const z = a.z + (b.z - a.z) * f - e.pos.z;
  return Math.abs(x * e.nz - z * e.nx) <= e.half;
}

/**
 * What a fighting bot's cover search adds (CoverQuery.risk): the cost of a spot past an entrance its side remembers.
 * Undefined with none to heed, for a bot under orders and for one running an objective home: then all is as without.
 */
export function entranceRisk(m: EntranceMemory | undefined, from: Vec3, tick: number, bound: boolean): ((p: Vec3) => number) | undefined {
  if (!m || bound || !ENTRANCE_SWITCHES.cover || !m.wary(tick)) return undefined;
  return (p) => m.risk(from, p, tick);
}

/** A side's memory with the entrances each corridor really goes through (TeamBrain.entrances). */
export interface SideEntrances {
  readonly memory: EntranceMemory;
  through(c: Corridor): readonly number[];
}
