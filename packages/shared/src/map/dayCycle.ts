import { mapTimeOfDay, sunAt, timeOfDayApplies, wrapHours } from './timeOfDay.ts';

/**
 * The day cycle (owner, 2026-11-29: "play a long match at St. Jasper's and it go through entire day cycle in 24 mins";
 * docs/LOOK.md, "Day cycle"): the time of day moves while a match plays. A full day takes `minutes` real minutes
 * (24: one game hour a real minute). Every map cycles over 24 minutes unless its maker picks another length or Off
 * (owner, 2026-12-01: "Maps can cycle by default to start"; `MapDocument.dayCycle`, MapMaker's Map properties beside
 * Time of day: absent the default, 0 off, the time fixed) and the host may play another or none (`MatchRules.dayCycle`).
 * Browser tests and other automated runs pin the default (`matchDayCycle`'s `pinDefault`), so pictures and timings
 * don't drift; a map or a host that names a length still cycles there.
 *
 * The clock starts at the map's time of day (or, without one, the time its sky looks like) and runs on the match's own
 * tick, so every player works the same time out from the snapshots they already get: no extra traffic. The sun, the
 * moon, the light and the sky move every frame (owner, 2026-12-02: the 5 s steps "stutter in chunks"); the static
 * shadows follow in steps of DAY_SHADOW_STEP_SECONDS, each step's redraw spread over frames. Low graphics (no shadows)
 * still moves in steps of DAY_CYCLE_STEP_SECONDS. Things built once at load (lit windows, outdoor lamps, the night
 * ambience bed) switch at dusk and dawn, eased.
 *
 * Pure: unit-tested in shared/test/dayCycle.test.ts.
 */

/** The lengths MapMaker and the host offer (real minutes for a whole day). */
export const DAY_CYCLE_LENGTHS = [12, 24, 48, 96] as const;
/** A map with no `dayCycle` cycles over this (the owner's 24 minutes: one game hour a real minute). */
export const DEFAULT_DAY_CYCLE = 24;
/** A map's or a host's "Off": the time fixed for the match (stored on the map, so it survives the default). */
export const DAY_CYCLE_OFF = 0;
/** The schema's bounds for a map's or a host's length (minutes). */
export const DAY_CYCLE_MIN = 2;
export const DAY_CYCLE_MAX = 240;
/** Low graphics: the sun, the moon and the sky move this often (real seconds), each step's look glided to. */
export const DAY_CYCLE_STEP_SECONDS = 5;
/**
 * Medium and High: the light moves every frame and the static shadows follow it this often (real seconds): a quarter of
 * a degree of sun at 24 min, so the shadows never disagree visibly with the shading.
 */
export const DAY_SHADOW_STEP_SECONDS = 1;

/** A length a map or a host may name (minutes, whole), else null. */
export function cleanDayCycle(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= DAY_CYCLE_MIN && v <= DAY_CYCLE_MAX ? Math.round(v) : null;
}

/** The map's own day cycle in minutes: its length, 0 for Off (the time fixed), DEFAULT_DAY_CYCLE when it names none. */
export function mapDayCycle(map: { dayCycle?: number | undefined } | null | undefined): number {
  const v = map?.dayCycle;
  if (v === DAY_CYCLE_OFF) return 0;
  return cleanDayCycle(v) ?? DEFAULT_DAY_CYCLE;
}

/**
 * The match's day cycle in minutes (0: off): the host's choice (`rules.dayCycle`: 0 off, a length) else the map's.
 * A starfield has no sun, so no cycle under it. `pinDefault` (browser tests, perf runs, screenshot tools: the client's
 * call) holds the time fixed when neither the host nor the map names a length, so their pictures and timings don't
 * drift; a length the map or the host names (`&daycycle=N`) still cycles.
 */
export function matchDayCycle(rules: { dayCycle?: number | undefined } | null | undefined, map: { dayCycle?: number | undefined; backdrop?: { sky?: string } | null } | null | undefined, sky?: string, pinDefault = false): number {
  if (sky !== undefined && !timeOfDayApplies(sky)) return 0;
  const host = rules?.dayCycle;
  if (host !== undefined) {
    if (host === 0) return 0;
    const len = cleanDayCycle(host);
    if (len !== null) return len;
  }
  if (pinDefault && map?.dayCycle === undefined) return 0;
  return mapDayCycle(map);
}

/** The hour a sky without a time of day looks like (a day sky noon; sunrise, sunset, dusk and night their own). */
export function skyHours(sky: string): number {
  switch (sky) {
    case 'night':
      return 0;
    case 'sunrise':
      return 6.5;
    case 'sunset':
      return 17.75;
    case 'dusk':
      return 19;
    default:
      return 12;
  }
}

/** Where a cycle's clock starts: the map's time of day, else the hour its sky looks like (null: a starfield, no cycle). */
export function cycleStartHours(map: { timeOfDay?: number | undefined }, sky: string): number | null {
  if (!timeOfDayApplies(sky)) return null;
  return mapTimeOfDay(map, sky) ?? skyHours(sky);
}

/** The step a match clock (seconds since the match began) is in (steps of `every` seconds: Low's 5 s by default). */
export const cycleStep = (seconds: number, every: number = DAY_CYCLE_STEP_SECONDS): number => Math.max(0, Math.floor(seconds / every));

/** Degrees the sun or moon turns a real second under a cycle of `minutes` (360° a day; 0.25° at 24 min). */
export const sunDegreesPerSecond = (minutes: number): number => (minutes > 0 ? 360 / (minutes * 60) : 0);

/** The time of day `seconds` into a match under a cycle of `minutes` (0: fixed at `start`), unstepped. */
export function cycleHours(start: number, minutes: number, seconds: number): number {
  if (!(minutes > 0)) return wrapHours(start);
  return wrapHours(start + (Math.max(0, seconds) / (minutes * 60)) * 24);
}

/** The time of day a step shows (the sun and sky hold it until the next step). */
export function stepHours(start: number, minutes: number, step: number): number {
  return cycleHours(start, minutes, step * DAY_CYCLE_STEP_SECONDS);
}

/**
 * Whether the lights are on at an hour: lit windows (the backdrop's city, the border's skyline) and outdoor lamps. The
 * same moment the fixed time's look chose them (the sky then looks like dusk or night: from 18:22 to 06:00).
 */
export function lightsOnAt(hours: number): boolean {
  const id = sunAt(hours, 'clear').sky.id;
  return id === 'night' || id === 'dusk';
}

/** Whether the night's ambience (crickets) plays at an hour: as map/ambience.ts reads a fixed time (before 05:30, after 20:30). */
export function cricketsAt(hours: number): boolean {
  const h = wrapHours(hours);
  return h < 5.5 || h > 20.5;
}

/** How dark it is at an hour (0 by day, 1 at night: timeOfDay.ts's moonlight weight): night sight follows it. */
export function darkAt(hours: number): number {
  return sunAt(hours, 'clear').night;
}

/** What a step switches: the lights, the crickets. The view and the session act when one of them changes. */
export interface DayPhase {
  lights: boolean;
  crickets: boolean;
}

export function dayPhase(hours: number): DayPhase {
  return { lights: lightsOnAt(hours), crickets: cricketsAt(hours) };
}

/**
 * A level eased toward a target: at most `rate` of the whole way a second (linear, so a switch takes 1/rate seconds
 * however far it goes). The dusk and dawn switches and night sight ease with it, never a jump (docs/LOOK.md, "Reduce
 * flashing").
 */
export function easeLevel(level: number, target: number, dt: number, rate: number): number {
  const d = target - level;
  const max = Math.max(0, dt) * rate;
  return Math.abs(d) <= max ? target : level + Math.sign(d) * max;
}
