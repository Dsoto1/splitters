import type { Vec3 } from '../math.ts';
import { FAMILY_DEFAULTS } from '../content/weaponFamilies.generated.ts';
import { STANCES } from '../sim/constants.ts';
import { BAY, mapBayAt } from './building.ts';
import { toMap } from './buildTool.ts';
import type { BuildingData, SetPiecePlacement } from '../map/schema.ts';
import { EXPOSURE_EYE, EXPOSURE_RANGE, type Sees } from './spawnExposure.ts';

/**
 * Fights on the grid (MapMaker 2d: docs/MAPMAKER_SHELL.md "MapMaker 2d"; docs/EXPERIENCE_REVIEW.md 7.1 "Fights on the
 * grid"): the map's lines of sight measured in bays and coloured by the range they suit, the heights of the low cover
 * (low walls, crates, props), and, with spawnExposure.ts, how exposed each spawn is. The maths is here, pure; the run
 * (the navmesh's places, the level's physics) is editor/mapTest.ts `mapFights`, in MapMaker's fights worker. Nothing
 * is stored in the map.
 */

export type FightBand = 'close' | 'mid' | 'long';
export const FIGHT_BANDS: readonly FightBand[] = ['close', 'mid', 'long'];

/** The most bays a line can be and still be close, and still be mid (longer is long). */
export interface FightBands {
  close: number;
  mid: number;
}

/** The guns each band suits (the review's words). */
export const BAND_GUNS: Readonly<Record<FightBand, string>> = {
  close: 'shotguns and SMGs',
  mid: 'rifles and carbines',
  long: 'rifles and snipers',
};

/**
 * The three bands from the weapon table: close is as far as the SMG family does full damage (its falloff `start`,
 * 15 m: 3 bays), mid as far as it has fallen off to its least (its falloff `end`, 35 m: 8 bays), long beyond it,
 * where only rifles and snipers still do their work. Whole bays, rounded down (a line of 3.75 bays is a 4-bay line,
 * past an SMG's best). Retuning the SMG family's falloff moves the bands with it.
 */
export function fightBands(families: { smg: { falloff?: { start: number; end: number } } } = FAMILY_DEFAULTS): FightBands {
  const f = families.smg.falloff ?? { start: 15, end: 35 };
  const close = Math.max(1, Math.floor(f.start / BAY));
  const mid = Math.max(close + 1, Math.floor(f.end / BAY));
  return { close, mid };
}

/** A length in metres in whole bays (4 m), at least 1 for any line at all. */
export function baysOf(metres: number): number {
  return metres <= 0 ? 0 : Math.max(1, Math.round(metres / BAY));
}

/** The band a line of this many metres suits. */
export function bandOf(metres: number, bands: FightBands = fightBands()): FightBand {
  const b = baysOf(metres);
  return b <= bands.close ? 'close' : b <= bands.mid ? 'mid' : 'long';
}

/** A band in words: "close: up to 3 bays, shotguns and SMGs". */
export function bandWords(band: FightBand, bands: FightBands = fightBands()): string {
  const span = band === 'close' ? `up to ${bands.close} bays` : band === 'mid' ? `${bands.close + 1}-${bands.mid} bays` : `${bands.mid + 1} bays and more`;
  return `${band}: ${span}, ${BAND_GUNS[band]}`;
}

/** A line's length in words: "7 bays (mid: rifles and carbines)". */
export function lineWords(metres: number, bands: FightBands = fightBands()): string {
  const b = baysOf(metres);
  const band = bandOf(metres, bands);
  return `${b} bay${b === 1 ? '' : 's'} (${band}: ${BAND_GUNS[band]})`;
}

export interface FightLine {
  /** Eye to eye (a standing player's eye over each place). */
  a: Vec3;
  b: Vec3;
  /** Flat length (m), in bays, and its band. */
  length: number;
  bays: number;
  band: FightBand;
}

/** The longest line of sight from one place: where it reaches (eye to eye), or none. */
export interface PlaceReach {
  /** The place (on the floor). */
  at: Vec3;
  /** Its longest line, or null when it sees no other place at least a bay away. */
  line: FightLine | null;
  /** Its longest line in each band it has one in (the longest of all is one of them). */
  bands: Partial<Record<FightBand, FightLine>>;
}

const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const eyeOf = (p: Vec3): Vec3 => ({ x: p.x, y: p.y + EXPOSURE_EYE, z: p.z });

function lineOf(a: Vec3, b: Vec3, length: number, bands: FightBands): FightLine {
  return { a, b, length, bays: baysOf(length), band: bandOf(length, bands) };
}

/**
 * Each place's longest line of sight to another place (eye to eye, the bots' sight test), within `max` m. Each pair is
 * looked at once (both ends share the answer), longest first, so a place that sees far stops early.
 */
export function placeReach(places: readonly Vec3[], sees: Sees, o: { max?: number; min?: number; bands?: FightBands } = {}): PlaceReach[] {
  const max = o.max ?? EXPOSURE_RANGE * 2;
  const min = o.min ?? BAY;
  const bands = o.bands ?? fightBands();
  const n = places.length;
  const eyes = places.map(eyeOf);
  // Each pair's answer: 0 not asked, 1 sees, 2 blocked.
  const asked = new Uint8Array(n * n);
  const out: PlaceReach[] = [];
  for (let i = 0; i < n; i++) {
    const others: { j: number; d: number }[] = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const d = flat(places[i]!, places[j]!);
      if (d >= min && d <= max) others.push({ j, d });
    }
    others.sort((p, q) => q.d - p.d || p.j - q.j);
    let line: FightLine | null = null;
    const best: Partial<Record<FightBand, FightLine>> = {};
    let found = 0;
    for (const { j, d } of others) {
      const band = bandOf(d, bands);
      // (Longest first: the first seen in a band is its longest; a place done once it has all three.)
      if (best[band]) continue;
      let ans = asked[i * n + j]!;
      if (!ans) {
        ans = sees(eyes[i]!, eyes[j]!) ? 1 : 2;
        asked[i * n + j] = ans;
        asked[j * n + i] = ans;
      }
      if (ans === 1) {
        const l = lineOf(eyes[i]!, eyes[j]!, d, bands);
        best[band] = l;
        line ??= l;
        if (++found === 3) break;
      }
    }
    out.push({ at: places[i]!, line, bands: best });
  }
  return out;
}

/**
 * The lines to draw, some of each band: first the longest lines of places whose own longest line is in that band (where
 * that range is all there is: a room's close fights, a yard's mid ones), then the longest line of that band from
 * anywhere else (a 3-bay line across an open square), longest first within each; a line whose two ends are both within
 * `apart` m of a kept line's ends is the same view and left out; at most `perBand` of each band. So a map shows its
 * close fights indoors beside its long lanes outside.
 */
export function fightLines(reach: readonly PlaceReach[], o: { perBand?: number; apart?: number } = {}): FightLine[] {
  const perBand = o.perBand ?? 24;
  const apart = o.apart ?? 8;
  const kept: FightLine[] = [];
  for (const band of FIGHT_BANDS) {
    const own: FightLine[] = [];
    const other: FightLine[] = [];
    for (const r of reach) {
      const l = r.bands[band];
      if (!l) continue;
      (r.line === l ? own : other).push(l);
    }
    const order = (p: FightLine, q: FightLine) => q.length - p.length || p.a.x - q.a.x || p.a.z - q.a.z;
    own.sort(order);
    other.sort(order);
    let count = 0;
    for (const l of [...own, ...other]) {
      if (count >= perBand) break;
      const same = kept.some((k) => (flat(k.a, l.a) < apart && flat(k.b, l.b) < apart) || (flat(k.a, l.b) < apart && flat(k.b, l.a) < apart));
      if (same) continue;
      kept.push(l);
      count++;
    }
  }
  return kept;
}

/** How many of each band the lines are. */
export function bandCounts(lines: readonly { band: FightBand }[]): Record<FightBand, number> {
  const c: Record<FightBand, number> = { close: 0, mid: 0, long: 0 };
  for (const l of lines) c[l.band]++;
  return c;
}

/**
 * The longest line from the places inside an area (map bays, a storey range in metres): a building's card ("longest
 * line from inside"), a wall's bay. Null when no place there sees anywhere.
 */
export function longestFrom(reach: readonly PlaceReach[], inside: (at: Vec3) => boolean): FightLine | null {
  let best: FightLine | null = null;
  for (const r of reach) if (r.line && inside(r.at) && (!best || r.line.length > best.length)) best = r.line;
  return best;
}

/** Whether a point is over one of these map bays ("x,y" keys, editor/building.ts mapBayAt) between two heights. */
export function inBays(bays: ReadonlySet<string>, lowY: number, highY: number): (at: Vec3) => boolean {
  return (at) => {
    if (at.y < lowY || at.y > highY) return false;
    const [bx, by] = mapBayAt(at.x, at.z);
    return bays.has(`${bx},${by}`);
  };
}

/** A building's bays on the map ("x,y" keys) and the heights its storeys span (m), for inBays. */
export function buildingArea(placement: Pick<SetPiecePlacement, 'x' | 'y' | 'z' | 'bay' | 'rotation'>, b: Pick<BuildingData, 'storeys'>, levelHeight: number): { bays: Set<string>; low: number; high: number } {
  const bays = new Set<string>();
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of b.storeys) {
    if (!s.bays.length) continue;
    lo = Math.min(lo, placement.z + s.z);
    hi = Math.max(hi, placement.z + s.z);
    for (const k of s.bays) {
      const [fx, fy] = k.split(',').map(Number) as [number, number];
      const [mx, my] = toMap(placement as SetPiecePlacement, fx, fy);
      bays.add(`${mx},${my}`);
    }
  }
  if (!bays.size) return { bays, low: 0, high: 0 };
  const [low, high] = levelSpan(lo, hi, levelHeight);
  return { bays, low, high };
}

/** The heights (m) the floors of these levels' places lie between (a ground level reaches down: terrain under it). */
export function levelSpan(lowLevel: number, highLevel: number, levelHeight: number): [number, number] {
  return [lowLevel <= 0 ? -Infinity : lowLevel * levelHeight - 1, (highLevel + 1) * levelHeight - 0.5];
}

/**
 * The longest line of sight with both ends inside an area (a room's card: "longest line inside"): the pairs of places
 * there, longest first, until one sees. Null when fewer than two places are inside or none sees another a bay away.
 */
export function longestInside(places: readonly Vec3[], sees: Sees, inside: (at: Vec3) => boolean, bands: FightBands = fightBands()): FightLine | null {
  const ins = places.filter(inside);
  const pairs: { i: number; j: number; d: number }[] = [];
  for (let i = 0; i < ins.length; i++) for (let j = i + 1; j < ins.length; j++) {
    const d = flat(ins[i]!, ins[j]!);
    if (d >= BAY) pairs.push({ i, j, d });
  }
  pairs.sort((p, q) => q.d - p.d || p.i - q.i || p.j - q.j);
  for (const { i, j, d } of pairs) {
    const a = eyeOf(ins[i]!);
    const b = eyeOf(ins[j]!);
    if (sees(a, b)) return lineOf(a, b, d, bands);
  }
  return null;
}

// ---- Cover heights -------------------------------------------------------------------------------------------------

/** What a low obstacle hides: someone crouched (a stance's eye under its top), or someone lying down. */
export type CoverHides = 'crouched' | 'prone';

export interface CoverHeight {
  /** The top of the cover, on its face toward where it was found from (m). */
  at: Vec3;
  /** Its height over the floor it was found from (m, to the centimetre). */
  height: number;
  hides: CoverHides;
  /** The way from the place to the cover (unit, flat): the face it shows. */
  dir: { x: number; z: number };
}

/** Distance to the first static surface along a unit ray, or null within `max` (PhysicsWorld.raycastWorld). */
export type CoverRay = (origin: Vec3, dir: Vec3, max: number) => number | null;

/** Cover hides someone standing from this height (m): a standing eye and a little more. Taller isn't "low" cover. */
export const COVER_FULL = STANCES[0].eye + 0.15;
/** Cover hides someone crouched from this height (m): the crouched eye and a little more. */
export const COVER_CROUCH = STANCES[1].eye;
/** Lower than this is a kerb, not cover (m): a prone body's eye. */
export const COVER_PRONE = STANCES[2].eye + 0.08;
/** How far from a place cover is looked for (m), and how high the ray runs (m over the floor). */
const COVER_REACH = 2.5;
const COVER_RAY_Y = 0.35;

/** Words for a cover's height: "1.1 m: crouch behind it". */
export function coverWords(c: Pick<CoverHeight, 'height' | 'hides'>): string {
  return `${c.height.toFixed(1)} m: ${c.hides === 'crouched' ? 'crouch behind it' : 'lie down behind it'}`;
}

/**
 * Low cover round the places: from each place, rays in eight directions a little over the floor; where one meets
 * something within COVER_REACH, its top is found by a ray down just behind its face, and a second just further on must
 * be no higher (a stair or a slope keeps rising; a wall or a crate doesn't). Cover lower than a standing eye and at
 * least a prone eye high is kept, one spot per `cell` m square and storey, at most `max`.
 */
export function coverHeights(places: readonly Vec3[], ray: CoverRay, o: { cell?: number; max?: number } = {}): CoverHeight[] {
  const cell = o.cell ?? 2;
  const max = o.max ?? 300;
  const out: CoverHeight[] = [];
  const seen = new Set<string>();
  const down = { x: 0, y: -1, z: 0 };
  const top = COVER_FULL + 0.6;
  for (const p of places) {
    for (let k = 0; k < 8; k++) {
      const ang = (k * Math.PI) / 4;
      const dir = { x: Math.cos(ang), y: 0, z: Math.sin(ang) };
      const from = { x: p.x, y: p.y + COVER_RAY_Y, z: p.z };
      const d = ray(from, dir, COVER_REACH);
      if (d === null) continue;
      const heightAt = (beyond: number): number | null => {
        const o2 = { x: p.x + dir.x * (d + beyond), y: p.y + top, z: p.z + dir.z * (d + beyond) };
        const t = ray(o2, down, top + 0.5);
        return t === null ? null : top - t;
      };
      const h = heightAt(0.15);
      if (h === null || h < COVER_PRONE || h >= COVER_FULL) continue;
      const h2 = heightAt(0.75);
      if (h2 !== null && h2 > h + 0.1) continue;
      const at = { x: p.x + dir.x * d, y: p.y + h, z: p.z + dir.z * d };
      const key = `${Math.floor(at.x / cell)},${Math.floor(at.z / cell)},${Math.floor(p.y / 2.5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ at, height: Math.round(h * 100) / 100, hides: h >= COVER_CROUCH ? 'crouched' : 'prone', dir: { x: dir.x, z: dir.z } });
      if (out.length >= max) return out;
    }
  }
  return out;
}
