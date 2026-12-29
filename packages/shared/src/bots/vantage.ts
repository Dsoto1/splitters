import { horizontalDistance, type Vec3 } from '../math.ts';
import { laneCover } from './sniper.ts';
import { climbDistance, groundNear } from './height.ts';
import { BLIND, placedLook, postLook, some, type PostLook } from './postView.ts';

/**
 * Vantage spots (docs/BOTS.md "Roles"): places worth holding, worked out once
 * per map from the navmesh's sample places and a few sight lines each, never
 * per tick. Sniper spots look a long way down one direction, ideally from
 * up high; camp spots are tucked in (walls on two or more sides) with a view
 * of 10–50 m. Bots claim a spot while they use it, so two don't share one.
 */
export type VantageKind = 'sniper' | 'camp';

export interface VantageSpot {
  pos: Vec3;
  kind: VantageKind;
  /** The direction to watch (yaw) and how far one can see that way (m). */
  yaw: number;
  reach: number;
  /** How much higher than the ground around it (m). */
  height: number;
  score: number;
  /** Only parkour gets there (a roof or ledge a jump reaches: nav/parkour.ts): where others don't normally go. */
  parkour?: boolean;
  /** From the map's bot hints (hints.ts; the hint's id), and the team it is for (absent: every side's). */
  hint?: string;
  team?: string;
}

/** Sample places looked at (a spread-out subset of the navmesh's places), and spots kept of each kind. */
const SAMPLES = 640;
const KEEP = 36;
const SPACING = 14;
const DIRS = 8;
const EYE = 1.5;
const FAR = 90;
/** A sniper spot only parkour reaches: worth this much more (the owner: "where others don't normally go (roofs, etc)"). */
const PARKOUR_SPOT = 0.45;
/** Places only parkour reaches looked at, at most (all of them are, on top of the spread-out samples). */
const PARKOUR_SAMPLES = 160;
/**
 * A side's holders of one kind of spot: closer than this (m) to a teammate's spot counts against a spot
 * (VantageBoard.pick); a sniper spot within SNIPER_SPREAD of a teammate sniper's is never picked (review fix 5: about
 * 35 m apart; it was 30).
 */
const SIDE_SPREAD = 30;
const SNIPER_SPREAD = 35;
/**
 * Ground-level sniper spots at the map's edge are dropped (review fix 5): under EDGE_LOW m over the ground round about,
 * within the edge band of the walkable area's bounds (EDGE_SHARE of its shorter side, EDGE_BAND m at least and at most).
 * Their long views across the open made them score well, but on St. Jasper's the three east-edge spots were held for
 * two minutes each without a shot, and on Capitol Mall every held spot was on the ground. A map keeps at least
 * EDGE_KEEP sniper spots (the best of the dropped ones come back on a small or flat map).
 */
const EDGE_LOW = 3.5;
const EDGE_SHARE = 0.08;
const EDGE_BAND: readonly [number, number] = [6, 20];
const EDGE_KEEP = 8;
/** Sight lines a tick for asking the spots what a body sees from them (VantageBoard.step). */
const LOOKS = 150;

export type Raycast = (origin: Vec3, dir: Vec3, maxDist: number) => number | null;

/**
 * Vantage spots for a navmesh: SAMPLES places × DIRS horizontal rays (about
 * 5,000 rays, tens of milliseconds, at match start). Deterministic.
 */
export function computeVantage(places: readonly Vec3[], raycast: Raycast, parkour: readonly Vec3[] = []): VantageSpot[] {
  if (!places.length) return [];
  // Height of the ground round about: the lowest of the average heights of nearby 16 m cells (height.ts).
  const ground = groundNear(places);
  const stride = Math.max(1, places.length / SAMPLES);
  const sniper: VantageSpot[] = [];
  const camp: VantageSpot[] = [];
  const dist = new Float64Array(DIRS);
  // The spread-out samples, then the places only parkour reaches (each looked at: few, and the spots worth most).
  const samples: { p: Vec3; parkour: boolean }[] = [];
  for (let f = 0; f < places.length; f += stride) samples.push({ p: places[Math.floor(f)]!, parkour: false });
  const pStride = Math.max(1, parkour.length / PARKOUR_SAMPLES);
  for (let f = 0; f < parkour.length; f += pStride) samples.push({ p: parkour[Math.floor(f)]!, parkour: true });
  for (const { p, parkour: only } of samples) {
    const eye = { x: p.x, y: p.y + EYE, z: p.z };
    for (let k = 0; k < DIRS; k++) {
      const a = (k / DIRS) * Math.PI * 2;
      dist[k] = raycast(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, FAR) ?? FAR;
    }
    // The most open sector (three neighbouring directions), and walls close by.
    let bestK = 0;
    let bestOpen = -1;
    let walls = 0;
    for (let k = 0; k < DIRS; k++) {
      const open = (dist[(k + DIRS - 1) % DIRS]! + dist[k]! * 2 + dist[(k + 1) % DIRS]!) / 4;
      if (open > bestOpen) {
        bestOpen = open;
        bestK = k;
      }
      if (dist[k]! < 3) walls++;
    }
    const yaw = (bestK / DIRS) * Math.PI * 2;
    const height = p.y - ground(p);
    const backed = dist[(bestK + DIRS / 2) % DIRS]! < 4 ? 1 : 0;
    if (bestOpen >= 40 && walls < DIRS - 2) {
      // High, tucked away (walls close on the sides), a wall behind (Phase B item 5: the owner's "tucked away high
      // spots"), and a long view.
      const score = Math.min(bestOpen, FAR) / FAR + Math.max(0, Math.min(height / 8, 1)) * 0.8 + backed * 0.5 + Math.min(walls, 4) * 0.12 + (only ? PARKOUR_SPOT : 0);
      sniper.push({ pos: { ...p }, kind: 'sniper', yaw, reach: bestOpen, height, score, ...(only ? { parkour: true } : {}) });
    }
    if (walls >= 2 && walls <= DIRS - 3 && bestOpen >= 10 && bestOpen <= 55) {
      const score = (walls / DIRS) * 1.2 + (Math.min(bestOpen, 40) / 40) * 0.6 + (height > 1.5 ? 0.2 : 0) + backed * 0.2;
      camp.push({ pos: { ...p }, kind: 'camp', yaw, reach: bestOpen, height, score });
    }
  }
  return [...spread(offTheEdge(sniper, places)), ...spread(camp)];
}

/**
 * Sniper spots without the ground-level ones at the map's edge (EDGE_LOW, EDGE_SHARE; review fix 5), keeping at least
 * EDGE_KEEP (the best scored of the dropped ones put back).
 */
export function offTheEdge(spots: VantageSpot[], places: readonly Vec3[]): VantageSpot[] {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (const p of places) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.z < z0) z0 = p.z;
    if (p.z > z1) z1 = p.z;
  }
  const band = Math.max(EDGE_BAND[0], Math.min(EDGE_BAND[1], Math.min(x1 - x0, z1 - z0) * EDGE_SHARE));
  const edge = (s: VantageSpot) => s.height < EDGE_LOW && !s.parkour && Math.min(s.pos.x - x0, x1 - s.pos.x, s.pos.z - z0, z1 - s.pos.z) < band;
  const kept = spots.filter((s) => !edge(s));
  if (kept.length >= EDGE_KEEP) return kept;
  const dropped = spots.filter(edge).sort((a, b) => b.score - a.score);
  return [...kept, ...dropped.slice(0, EDGE_KEEP - kept.length)];
}

/** The best spots, at least SPACING apart, KEEP at most. */
function spread(list: VantageSpot[]): VantageSpot[] {
  list.sort((a, b) => b.score - a.score || a.pos.x - b.pos.x || a.pos.z - b.pos.z);
  const out: VantageSpot[] = [];
  for (const s of list) {
    if (out.length >= KEEP) break;
    if (out.some((o) => horizontalDistance(o.pos, s.pos) < SPACING && Math.abs(o.pos.y - s.pos.y) < 3)) continue;
    out.push(s);
  }
  return out;
}

/** Spots per map, by a fingerprint of its navmesh places (the same map in the next match reuses them). */
const cache = new Map<string, VantageSpot[]>();

function fingerprint(places: readonly Vec3[]): string {
  let h = 2166136261;
  for (let i = 0; i < places.length; i += Math.max(1, places.length >> 6)) {
    const p = places[i]!;
    h = Math.imul(h ^ Math.round(p.x * 10), 16777619);
    h = Math.imul(h ^ Math.round(p.y * 10), 16777619);
    h = Math.imul(h ^ Math.round(p.z * 10), 16777619);
  }
  return `${places.length}:${h >>> 0}`;
}

export function vantageFor(places: readonly Vec3[], raycast: Raycast, parkour: readonly Vec3[] = []): VantageSpot[] {
  const key = `${fingerprint(places)}+${fingerprint(parkour)}`;
  let spots = cache.get(key);
  if (!spots) {
    spots = computeVantage(places, raycast, parkour);
    if (cache.size >= 8) cache.delete(cache.keys().next().value!);
    cache.set(key, spots);
  }
  return spots;
}

/**
 * A match's vantage spots and who holds which (one bot a spot), plus spots
 * a bot found it couldn't reach (left alone for a while).
 */
export class VantageBoard {
  private readonly holder: Int32Array;
  private readonly holdUntil: Float64Array;
  private readonly badUntil: Float64Array;
  /** The side of the bot holding each spot ('' when none said). */
  private readonly holderSide: string[];
  /** Each spot's worth for this match on top of its own score (snipers: how well it covers the ways the enemy comes). */
  readonly bonus: Float32Array;
  /** By body size: how a bot that tall watches from each spot (postView.ts); null: as the spot was found. */
  private readonly looks = new Map<number, (PostLook | null)[]>();
  /** What the spots are asked against (watchFrom); the kinds and sizes asked for (true: done) and those still being asked. */
  private watch: { land: readonly Vec3[]; lanes: readonly Vec3[]; lines: readonly (readonly Vec3[])[]; sees: (a: Vec3, b: Vec3) => boolean; weight: number } | null = null;
  private readonly asked = new Map<string, boolean>();
  private readonly asking: Generator<void, void>[] = [];

  constructor(readonly spots: readonly VantageSpot[]) {
    this.holder = new Int32Array(spots.length).fill(-1);
    this.holdUntil = new Float64Array(spots.length);
    this.badUntil = new Float64Array(spots.length);
    this.holderSide = new Array<string>(spots.length).fill('');
    this.bonus = new Float32Array(spots.length);
  }

  /**
   * The match's lanes (the trips' corridors' routes): each sniper spot's bonus is how well it covers them (sniper.ts
   * laneCover: the share of the lane points in its view it can see), × `weight`. A sight line per point checked, at most
   * 24 a spot, once per match.
   */
  lanes(lines: readonly (readonly Vec3[])[], sees: (a: Vec3, b: Vec3) => boolean, weight = 0.8): void {
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]!;
      if (s.kind === 'sniper') this.bonus[i] = laneCover(s, lines, sees) * weight;
    }
  }

  /**
   * From here on the spots are asked what a body sees from them (postView.ts), a kind and a body size at a time, when a bot
   * first wants one (`ready`), LOOKS sight lines a tick (`step`). `ground`: the main area's places; `lines`: the match's lanes.
   */
  watchFrom(ground: readonly Vec3[], lines: readonly (readonly Vec3[])[], sees: (a: Vec3, b: Vec3) => boolean, weight = 0.8): void {
    this.watch = { land: some(ground), lanes: some(lines.flat()), lines, sees, weight };
  }

  /** Whether the spots of a kind have been asked for a body of `size`; if not, they are next. */
  ready(kind: VantageKind, size: number): boolean {
    if (!this.watch) return true;
    const key = `${kind}:${size}`;
    if (this.asked.has(key)) return this.asked.get(key)!;
    this.asked.set(key, false);
    this.asking.push(this.ask(kind, size, key));
    return false;
  }

  /** One tick's share of the asking. */
  step(): void {
    for (let n = 0; n < LOOKS && this.asking.length; n++) if (this.asking[0]!.next().done) this.asking.shift();
  }

  private *ask(kind: VantageKind, size: number, key: string): Generator<void, void> {
    const { land, lanes, lines, sees, weight } = this.watch!;
    let looks = this.looks.get(size);
    if (!looks) this.looks.set(size, (looks = new Array<PostLook | null>(this.spots.length).fill(null)));
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]!;
      if (s.kind !== kind) continue;
      // (A placed spot is the map maker's word, where and which way; only how low a bot watches from it is worked out.)
      const look = yield* (s.hint ? placedLook : postLook)(s, size, land, lanes, sees);
      // (Turned another way: a sniper's spot is worth how well it covers the lanes that way.)
      if (look && look !== BLIND && kind === 'sniper' && look.yaw !== s.yaw) look.bonus = laneCover({ ...s, yaw: look.yaw, reach: look.reach }, lines, sees) * weight;
      looks[i] = look;
    }
    this.asked.set(key, true);
  }

  /** How a bot of `size` watches from spot `i`: null as the spot was found, BLIND when it sees nothing from there. */
  lookFrom(i: number, size: number): PostLook | null {
    return this.looks.get(size)?.[i] ?? null;
  }

  /**
   * The best free spot of a kind for a bot at `from`: by the spot's own score,
   * nearer is better (within `within` m), and `prefer` (0..1 per spot, e.g. the
   * middle of the map in team modes) on top. Returns its index, or -1.
   */
  pick(kind: VantageKind, from: Vec3, tick: number, within: number, rng: () => number, prefer?: (p: Vec3) => number, skip = -1, side?: string, size = 1): number {
    let best = -1;
    let bestS = -Infinity;
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]!;
      if (s.kind !== kind || i === skip || (s.team !== undefined && s.team !== side) || tick < this.badUntil[i]! || (this.holder[i]! >= 0 && tick < this.holdUntil[i]!)) continue;
      const look = this.lookFrom(i, size);
      if (look === BLIND) continue;
      // (The way there: each metre up as 1.2 of walking, down as 0.6: a stair is slower than the street, but a spot up
      // high is what a sniper or camper is after; it was 2 either way, which kept them off the roofs: fix 6.)
      const d = climbDistance(horizontalDistance(s.pos, from), from, s.pos, 1.2, 0.6);
      if (d > within) continue;
      let score = s.score + (look?.bonus ?? this.bonus[i]!) - d / within + (prefer ? prefer(s.pos) : 0) + rng() * 0.3;
      // A side's holders spread out: a spot near one a teammate holds counts for less (fix 6: not all on one perch).
      if (side !== undefined) {
        for (let j = 0; j < this.spots.length; j++) {
          if (j === i || this.holder[j]! < 0 || tick >= this.holdUntil[j]! || this.holderSide[j] !== side) continue;
          const o = this.spots[j]!;
          const apart = horizontalDistance(o.pos, s.pos);
          if (o.kind !== kind || apart >= (kind === 'sniper' ? SNIPER_SPREAD : SIDE_SPREAD)) continue;
          // (Snipers never within SNIPER_SPREAD of a teammate's: with jobs by weapon more bots snipe, and a soft price
          // let two share a CTF flag's overwatch 26 m apart; docs/bots/2026-12-11-roles.md.)
          if (kind === 'sniper') {
            score = -Infinity;
            break;
          }
          score -= 0.6 * (1 - apart / SIDE_SPREAD);
        }
      }
      if (score > bestS) {
        bestS = score;
        best = i;
      }
    }
    return best;
  }

  claim(i: number, slot: number, until: number, side = ''): void {
    this.holder[i] = slot;
    this.holdUntil[i] = until;
    if (side) this.holderSide[i] = side;
  }

  release(i: number, slot: number): void {
    if (this.holder[i] === slot) this.holder[i] = -1;
  }

  /** No way there: leave it alone for a while. */
  unreachable(i: number, slot: number, tick: number, ticks: number): void {
    this.release(i, slot);
    this.badUntil[i] = tick + ticks;
  }

  heldBy(i: number): number {
    return this.holder[i]!;
  }

  /** How well spot `i` looks down the ways the enemy comes, 0..1 (its lanes bonus over the weight it was given). */
  laneShare(i: number, size = 1, weight = 0.8): number {
    return Math.max(0, Math.min(1, (this.lookFrom(i, size)?.bonus ?? this.bonus[i]!) / weight));
  }
}
