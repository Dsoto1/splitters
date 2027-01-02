import type { Vec3 } from '../math.ts';
import { TICK_RATE } from '../sim/constants.ts';
import type { Corridor } from '../nav/corridors.ts';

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

export class EntranceMemory {
  private readonly value: Float64Array;
  private readonly since: Float64Array;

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
    if (i >= 0) this.set(i, this.danger(i, tick) + (damage / 100) * HIT_SHARE, tick);
  }

  /** A living member went from `a` to `b`: through a dangerous entrance, it eases. */
  moved(a: Vec3, b: Vec3, tick: number): void {
    for (let i = 0; i < this.value.length; i++) if (this.value[i]! > 0 && crosses(this.entrances[i]!, a, b)) this.set(i, this.danger(i, tick) * EASED, tick);
  }

  private set(i: number, v: number, tick: number): void {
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

/** Whether the step or stretch of a route from `a` to `b` goes through an entrance. */
export function crosses(e: Entrance, a: Vec3, b: Vec3): boolean {
  const sa = (a.x - e.pos.x) * e.nx + (a.z - e.pos.z) * e.nz;
  const sb = (b.x - e.pos.x) * e.nx + (b.z - e.pos.z) * e.nz;
  if (sa === sb || sa * sb > 0) return false;
  const f = sa / (sa - sb);
  const y = a.y + (b.y - a.y) * f;
  if (y < e.pos.y - FLOOR_BELOW || y > e.pos.y + FLOOR_ABOVE) return false;
  const x = a.x + (b.x - a.x) * f - e.pos.x;
  const z = a.z + (b.z - a.z) * f - e.pos.z;
  return Math.abs(x * e.nz - z * e.nx) <= e.half;
}

/** A side's memory with the entrances each corridor really goes through (TeamBrain.entrances). */
export interface SideEntrances {
  readonly memory: EntranceMemory;
  through(c: Corridor): readonly number[];
}
