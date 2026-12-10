import type { MapDocument } from '../map/schema.ts';
import { TIME_OF_DAY_STEP, wrapHours } from '../map/timeOfDay.ts';
import { DAY_CYCLE_OFF, cleanDayCycle } from '../map/dayCycle.ts';
import { cleanWeather, weatherActive, type MapWeather } from '../map/weather.ts';
import { withClouds } from '../map/clouds.ts';
import type { EditCommand } from './commands.ts';

/**
 * MapMaker's time of day and weather (Map properties; map format v34). Each change is one undo step; the UI
 * (client/editor/skyWeatherSection.ts) only wires these up.
 */

/** A time snapped to MapMaker's quarter hours (24:00 is 00:00). */
export const snapTime = (hours: number): number => wrapHours(Math.round(hours / TIME_OF_DAY_STEP) * TIME_OF_DAY_STEP);

/** Set the map's time of day (null: back to the sky's own look). */
export function setTimeOfDayCommand(doc: MapDocument, hours: number | null): EditCommand {
  return { kind: 'setTimeOfDay', before: doc.timeOfDay ?? null, after: hours === null || !Number.isFinite(hours) ? null : snapTime(hours) };
}

/** Change part of the map's weather (clear weather leaves no `weather` key). */
export function setWeatherCommand(doc: MapDocument, patch: Partial<MapWeather>): EditCommand {
  const now = withClouds(cleanWeather(doc.weather), doc);
  // Clouds: a patch naming `clouds: undefined` goes back to the weather's own (cloudAmount).
  const next = withClouds(cleanWeather({ ...now, ...patch }), { weather: { clouds: 'clouds' in patch ? patch.clouds : now.clouds } });
  // Choosing rain or snow from nothing starts at a moderate fall.
  if (patch.fall && patch.fall !== 'none' && now.fall === 'none' && patch.amount === undefined) next.amount = 0.5;
  const round = (v: number) => Math.round(v * 100) / 100;
  const after: MapWeather = { fall: next.fall, amount: round(next.amount), wind: round(next.wind), fog: round(next.fog) };
  // Clouds (v64): kept when set, even at 0 (a clear sky on purpose, not the weather's default).
  if (next.clouds !== undefined) after.clouds = round(next.clouds);
  return { kind: 'setWeather', before: doc.weather ?? null, after: weatherActive(after) || after.clouds !== undefined ? after : null };
}

/**
 * Set the map's day cycle: minutes a whole day, 0 Off (the time fixed for the match; stored, so it survives the
 * default), null the default (no key: DEFAULT_DAY_CYCLE).
 */
export function setDayCycleCommand(doc: MapDocument, minutes: number | null): EditCommand {
  return { kind: 'setDayCycle', before: doc.dayCycle ?? null, after: minutes === null ? null : minutes === DAY_CYCLE_OFF ? DAY_CYCLE_OFF : cleanDayCycle(minutes) };
}
