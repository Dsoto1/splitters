import { resolveBackdrop } from '../map/backdrop.ts';
import { cycleHours, cycleStartHours, darkAt, matchDayCycle } from '../map/dayCycle.ts';
import type { WorldBox } from '../map/geometry.ts';
import { underCover } from '../map/indoors.ts';
import type { MapDocument } from '../map/schema.ts';
import { TICK_RATE } from '../sim/constants.ts';

/**
 * How dark a spot is, as bots' noticing reads it (docs/BOTS.md, "Noticing": darkness). Worked out from what the map
 * already says, nothing new in it: the time of day (the match's day cycle, the client's own clock: map/dayCycle.ts
 * darkAt, 0 by day and 1 at night), whether the spot is under cover (a ceiling, a roof or the floor above:
 * map/indoors.ts underCover, as the client's outdoor lamps read it) and the map's lights (their range and intensity;
 * a light that starts switched off stays off here: logic switching lights is the client's, not the sim's).
 *
 * The darkness of a spot (0 lit .. 1 black) is its base (outdoors the hour's darkness; under cover at least
 * DARK.indoor) less what the nearest lamps light: full within DARK.lampFull of a lamp's range, fading to nothing at its
 * edge, times its intensity (at most 1). Built once a match (the lamps in a grid, the cover index); the hour's darkness
 * once a tick. Pure data, no rays.
 */
export const DARK = {
  /** A spot under cover with no lamp is at least this dark, day or night (rooms lit only through their windows). */
  indoor: 0.45,
  /** Within this share of a lamp's range it lights fully; past it, fading to its edge. */
  lampFull: 0.5,
  /** The meter's fill at full dark (a multiple; between, linear): someone in the dark takes about three times as long. */
  rate: 0.3,
  /**
   * At full dark, past this (m) someone isn't noticed at all by sight (firing still gives them away); less dark,
   * further: DARK.reach / darkness (at the indoor 0.45, 67 m).
   */
  reach: 30,
} as const;

/** Grid cell (m) the lamps are kept in. */
const CELL = 16;

interface Lamp {
  x: number;
  y: number;
  z: number;
  range: number;
  strength: number;
}

export class LightField {
  private readonly lamps = new Map<number, Lamp[]>();
  private readonly covered: (at: readonly [number, number, number]) => boolean;
  /** Day cycle: start hour and length (minutes; 0 fixed), or null (no sky clock: a starfield, lit as by day). */
  private readonly start: number | null;
  private readonly minutes: number;
  private hourTick = -1;
  private outdoor = 0;
  private readonly at: [number, number, number] = [0, 0, 0];

  constructor(map: MapDocument, boxes: readonly WorldBox[], rules: { dayCycle?: number | undefined } | null | undefined) {
    const sky = resolveBackdrop(map).sky;
    this.start = cycleStartHours(map, sky);
    this.minutes = this.start === null ? 0 : matchDayCycle(rules, map, sky);
    this.covered = underCover(map, boxes);
    for (const e of map.entities) {
      if (e.kind !== 'light' || e.off) continue;
      const lamp: Lamp = { x: e.position[0], y: e.position[1], z: e.position[2], range: e.range, strength: Math.min(1, e.intensity) };
      const r = Math.ceil(e.range / CELL);
      const gx = Math.floor(lamp.x / CELL);
      const gz = Math.floor(lamp.z / CELL);
      for (let x = gx - r; x <= gx + r; x++) {
        for (let z = gz - r; z <= gz + r; z++) {
          const k = key(x, z);
          const list = this.lamps.get(k);
          if (list) list.push(lamp);
          else this.lamps.set(k, [lamp]);
        }
      }
    }
  }

  /** The hour's darkness outdoors at `tick` (0 by day, 1 at night). */
  outdoorDark(tick: number): number {
    if (tick !== this.hourTick) {
      this.hourTick = tick;
      this.outdoor = this.start === null ? 0 : darkAt(cycleHours(this.start, this.minutes, Math.max(0, tick) / TICK_RATE));
    }
    return this.outdoor;
  }

  /** How dark it is round a body standing at `pos` (its chest), 0 lit .. 1 black. */
  darkness(x: number, y: number, z: number, tick: number): number {
    const at = this.at;
    at[0] = x;
    at[1] = y + 1;
    at[2] = z;
    let base = this.outdoorDark(tick);
    if (base < DARK.indoor && this.covered(at)) base = DARK.indoor;
    if (base <= 0) return 0;
    return base * (1 - this.lit(x, y + 1, z));
  }

  /** How much the lamps light a point (0..1, the brightest). */
  lit(x: number, y: number, z: number): number {
    const list = this.lamps.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!list) return 0;
    let best = 0;
    for (const l of list) {
      const d = Math.hypot(x - l.x, y - l.y, z - l.z);
      if (d >= l.range) continue;
      const t = Math.min(1, (1 - d / l.range) / (1 - DARK.lampFull));
      best = Math.max(best, t * l.strength);
      if (best >= 1) break;
    }
    return best;
  }
}

/** The meter's factor for someone at `darkness` seen `dist` m off: slower the darker, none past the dark's reach. */
export function darkFactor(darkness: number, dist: number): number {
  if (darkness <= 0) return 1;
  if (dist > DARK.reach / darkness) return 0;
  return 1 - (1 - DARK.rate) * darkness;
}

function key(x: number, z: number): number {
  return (x + 32768) * 65536 + (z + 32768);
}
