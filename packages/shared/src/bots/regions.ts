import { horizontalDistance, type Vec3, hypot } from '../math.ts';
import { TICK_RATE } from '../sim/constants.ts';
import type { MapMemory } from './explore.ts';
import { HIGH_GROUND, climbDistance, heightOver, highValue } from './height.ts';

/** Region size (m): a few rooms, a street, a stretch of field. */
export const REGION = 24;
const FLOOR = 4;

/** The regions of a navmesh (shared by every side's RegionMap of a match). */
export interface RegionLayout {
  /** A walkable spot per region (the sample place nearest its centre). */
  readonly spots: readonly Vec3[];
  readonly index: ReadonlyMap<number, number>;
  /** Each spot's height over the ground round about (m; height.ts): an upper floor, a roof or a raised position. */
  readonly heights: Float32Array;
  /** The regions whose spot is high ground (HIGH_GROUND and up): looked at on top of the random samples by picks that value it. */
  readonly high: readonly number[];
}

/** High-ground regions looked at per pick that values it (RegionPick.high), on top of its samples. */
const HIGH_SAMPLES = 6;

const layouts = new WeakMap<readonly Vec3[], RegionLayout>();

const regionKey = (p: Vec3): number => ((Math.floor(p.x / REGION) + 1024) * 2048 + (Math.floor(p.z / REGION) + 1024)) * 128 + (Math.floor(p.y / FLOOR) + 64);

/**
 * The regions over a navmesh's sample places (NavWorld.places()), built once per places list. `terrain`: the map's
 * terrain height, for each region's height as high ground (height.ts heightOver).
 */
export function regionLayout(places: readonly Vec3[], terrain?: ((x: number, z: number) => number | null) | null): RegionLayout {
  let l = layouts.get(places);
  if (l) return l;
  const best = new Map<number, { p: Vec3; d: number }>();
  for (const p of places) {
    const k = regionKey(p);
    const cx = (Math.floor(p.x / REGION) + 0.5) * REGION;
    const cz = (Math.floor(p.z / REGION) + 0.5) * REGION;
    const d = hypot(p.x - cx, p.z - cz);
    const prev = best.get(k);
    if (!prev || d < prev.d) best.set(k, { p, d });
  }
  const keys = [...best.keys()].sort((a, b) => a - b);
  const index = new Map<number, number>();
  keys.forEach((k, i) => index.set(k, i));
  const spots = keys.map((k) => best.get(k)!.p);
  const over = heightOver(places, terrain);
  const heights = Float32Array.from(spots, over);
  l = { spots, index, heights, high: spots.map((_, i) => i).filter((i) => heights[i]! >= HIGH_GROUND) };
  layouts.set(places, l);
  return l;
}

export interface RegionPick {
  from: Vec3;
  tick: number;
  rng: () => number;
  /** Distance the bot likes to go (m). */
  ideal: number;
  /** How much a region nobody on the side has been to lately counts (explorers more). */
  novelty: number;
  /** How much regions with teammates in them put the bot off (lone wolves more; squads less). */
  crowd: number;
  /** Team modes: the enemy's side of the map (regions toward it score higher, by `push`). */
  towards?: readonly Vec3[] | null;
  push?: number;
  /** The bot's own memory of where it has been this life. */
  memory?: MapMemory | null;
  /** Leave out regions another squad of the side is heading for. */
  avoidClaimed?: boolean;
  /** How much a region where the side met the enemy lately draws the bot (unless the side is crowding it already). */
  contact?: number;
  /** Regions sampled (bounded work). */
  samples?: number;
  /**
   * How much reachable high ground draws the bot (0: not at all; about 1: lone wolves, snipers and campers between
   * posts; squads holding an area less): an upper floor or a roof over the fight, not one far behind it. Its climb is
   * still paid for (each metre up as two of walking); with `high` set, going down costs a metre a metre.
   */
  high?: number;
  /** Enemies close to the bot now (seen or heard lately): climbing away from them is worth half as much. */
  near?: boolean;
}

/** Leaving out high ground a teammate went up to lately (RegionMap.perch), so a side's bots spread over the perches. */
const PERCH_TAKEN = 1.5;

/**
 * One side's knowledge of the map at region level: when someone on the side
 * last stood in each region, how many are in it now, and which regions a
 * squad is heading for. Bots pick where to go next from it, so the side
 * spreads over the map instead of everyone heading down the same street.
 * Updated at low rate (Match: once a second); reading it is a few dozen
 * samples per pick.
 */
export class RegionMap {
  readonly lastVisit: Float64Array;
  readonly count: Uint16Array;
  readonly claimedUntil: Float64Array;
  /** Until when each region counts as where the side last met the enemy. */
  readonly contactUntil: Float64Array;
  /** Until when each region's high ground is a teammate's perch (RegionMap.perch). */
  readonly perchUntil: Float64Array;
  /** The regions of the latest contacts (a few, newest last): always among the candidates a pick looks at. */
  private readonly contacts: number[] = [];

  constructor(readonly layout: RegionLayout) {
    const n = layout.spots.length;
    this.lastVisit = new Float64Array(n).fill(-Infinity);
    this.count = new Uint16Array(n);
    this.claimedUntil = new Float64Array(n);
    this.contactUntil = new Float64Array(n);
    this.perchUntil = new Float64Array(n);
  }

  /** A bot of the side is going up to the high ground of region `i`: the others leave it to it until `until`. */
  perch(i: number, until: number): void {
    if (i >= 0) this.perchUntil[i] = until;
  }

  /** A region's height over the ground round about (m), or 0. */
  heightOf(i: number): number {
    return i >= 0 ? (this.layout.heights[i] ?? 0) : 0;
  }

  /**
   * How well high ground at `p` overlooks the action, 0.2..1: the side's latest contacts, else the enemy's side. Best
   * from 15 to 90 m off (a view over the fight); right on top of it less (climbing in the middle of it), and fading
   * further out (a dead end far from the action).
   */
  overlook(p: Vec3, tick: number, towards?: readonly Vec3[] | null): number {
    let near = Infinity;
    for (const i of this.contacts) if (tick < this.contactUntil[i]!) near = Math.min(near, horizontalDistance(this.layout.spots[i]!, p));
    if (near === Infinity && towards?.length) for (const t of towards) near = Math.min(near, horizontalDistance(t, p));
    if (near === Infinity || near < 15) return 0.6;
    if (near <= 90) return 1;
    return Math.max(0.2, 1 - (near - 90) / 60);
  }

  /** Whether the side has a live contact (the last 20 s) within `r` m of `p`. */
  contactWithin(p: Vec3, r: number, tick: number): boolean {
    for (const i of this.contacts) if (tick < this.contactUntil[i]! && horizontalDistance(this.layout.spots[i]!, p) < r) return true;
    return false;
  }

  /** Someone on the side is fighting an enemy seen at `p`. */
  contact(p: Vec3, until: number): void {
    const i = this.regionOf(p);
    if (i < 0) return;
    this.contactUntil[i] = until;
    const at = this.contacts.indexOf(i);
    if (at >= 0) this.contacts.splice(at, 1);
    this.contacts.push(i);
    if (this.contacts.length > 8) this.contacts.shift();
  }

  get size(): number {
    return this.layout.spots.length;
  }

  regionOf(p: Vec3): number {
    return this.layout.index.get(regionKey(p)) ?? -1;
  }

  /** Where the side's living members are now. */
  update(members: readonly Vec3[], tick: number): void {
    this.count.fill(0);
    for (const p of members) {
      const i = this.regionOf(p);
      if (i < 0) continue;
      this.lastVisit[i] = tick;
      if (this.count[i]! < 65535) this.count[i]!++;
    }
  }

  claim(i: number, until: number): void {
    if (i >= 0) this.claimedUntil[i] = until;
  }

  /**
   * Somewhere worth going: regions nobody on the side has seen for a while
   * (and the bot hasn't either), at about the distance it likes, toward the
   * enemy in team modes, not crowded with teammates, not another squad's
   * goal. A walkable spot, or null.
   */
  /**
   * The best high ground for a bot at `o.from` to go up to now (fix 6): over the fight (overlook), higher better, its
   * climb and walk paid for (an `o.ideal` m trip is free, each 40 m more or less costs as much as a perch's worth),
   * not a teammate's perch, not crowded, a bit of chance. Null with no free high ground within `reach` m of trip.
   */
  pickPerch(o: RegionPick, reach = 130): { pos: Vec3; region: number } | null {
    let best = -1;
    let bestS = -Infinity;
    for (const i of this.layout.high) {
      if (o.tick < this.perchUntil[i]! || this.count[i]! >= 2) continue;
      const p = this.layout.spots[i]!;
      const d = climbDistance(horizontalDistance(p, o.from), o.from, p, 2, 1);
      if (d < 12 || d > reach) continue;
      const score = highValue(this.layout.heights[i]!) * this.overlook(p, o.tick, o.towards) - Math.abs(d - o.ideal) / 40 + o.rng() * 0.4;
      if (score > bestS) {
        bestS = score;
        best = i;
      }
    }
    return best < 0 ? null : { pos: { ...this.layout.spots[best]! }, region: best };
  }

  pick(o: RegionPick): { pos: Vec3; region: number } | null {
    const n = this.size;
    if (!n) return null;
    const samples = Math.min(n, o.samples ?? 24);
    let best = -1;
    let bestS = -Infinity;
    let fromTowards = Infinity;
    if (o.towards?.length && o.push) for (const t of o.towards) fromTowards = Math.min(fromTowards, horizontalDistance(t, o.from));
    const extra = o.contact ? this.contacts.length : 0;
    const highs = this.layout.high;
    const extraHigh = o.high && highs.length ? Math.min(HIGH_SAMPLES, highs.length) : 0;
    for (let s = 0; s < samples + extra + extraHigh; s++) {
      const i = s < samples ? Math.floor(o.rng() * n) : s < samples + extra ? this.contacts[s - samples]! : highs[Math.floor(o.rng() * highs.length)]!;
      const p = this.layout.spots[i]!;
      const d = climbDistance(horizontalDistance(p, o.from), o.from, p, 2, o.high ? 1 : 2);
      if (d < 12) continue;
      const sideAge = Math.min(90, (o.tick - this.lastVisit[i]!) / TICK_RATE) / 90;
      const ownAge = o.memory ? Math.min(90, o.memory.ageSeconds(p, o.tick)) / 90 : 1;
      let score = (sideAge * 0.6 + ownAge * 0.4) * 2 * o.novelty - Math.abs(d - o.ideal) / 40 - Math.min(this.count[i]!, 6) * 0.25 * o.crowd + o.rng() * 0.6;
      if (o.avoidClaimed && o.tick < this.claimedUntil[i]!) score -= 1.5;
      // High ground over the fight, for the bots that like it (its climb is in `d` above).
      const h = this.layout.heights[i]!;
      if (o.high && h >= HIGH_GROUND) {
        score += o.high * highValue(h) * this.overlook(p, o.tick, o.towards) * (o.near ? 0.5 : 1);
        if (o.tick < this.perchUntil[i]!) score -= PERCH_TAKEN * o.high;
      }
      // Where the side is meeting the enemy, unless plenty of the side are there already (not everyone into one fight).
      if (o.contact && o.tick < this.contactUntil[i]! && this.count[i]! < 4) score += o.contact;
      if (o.towards?.length && o.push) {
        let near = Infinity;
        for (const t of o.towards) near = Math.min(near, horizontalDistance(t, p));
        // Closer to the enemy's side than the bot is now.
        score += Math.max(-1, Math.min(1, (fromTowards - near) / 60)) * o.push;
      }
      if (score > bestS) {
        bestS = score;
        best = i;
      }
    }
    return best < 0 ? null : { pos: { ...this.layout.spots[best]! }, region: best };
  }
}
