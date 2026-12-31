import {
  PRECIPITATION,
  TIME_OF_DAY_STEP,
  TIME_PRESETS,
  formatTime,
  mapWeather,
  withClouds,
  cloudAmount,
  cloudLabel,
  resolveBackdrop,
  setTimeOfDayCommand,
  setDayCycleCommand,
  DAY_CYCLE_LENGTHS,
  DEFAULT_DAY_CYCLE,
  DAY_CYCLE_OFF,
  setWeatherCommand,
  timeOfDayApplies,
  weatherLabel,
  type EditCommand,
  type MapDocument,
  type MapWeather,
  type Precipitation,
  AMBIENCE_IDS,
  AMBIENCE_LABELS,
  INDOOR_AMBIENCE_IDS,
  INDOOR_AMBIENCE_LABELS,
  type IndoorAmbienceChoice,
  ambienceFor,
  indoorAmbienceFor,
  type AmbienceChoice,
} from '@tiletrigger/shared';
import { hearButton, type HearSound } from './hearSound.ts';
import { choice } from '../frontend/setupControls.ts';

/**
 * Map properties → Time of day and Weather (MapMaker overhaul Phase 5; map format v34). The time slider and the
 * weather sliders preview live as they move (no edit: EditorView.previewSky) and make one undo step when let go
 * (shared editor/skyWeather.ts). Both are fixed for a match; the host may play another weather (Match setup, the
 * Host tab).
 */
export interface SkyWeatherHost {
  current(): MapDocument;
  run(label: string, cmd: EditCommand): boolean;
  /** Show a time (null: the sky's own look; undefined: the map's) and/or a weather without an edit. */
  preview(hours: number | null | undefined, weather?: MapWeather): void;
  /** Hearing the ambience chosen here. */
  readonly hear: HearSound;
}

const FALL_LABELS: Record<Precipitation, string> = { none: 'None', rain: 'Rain', snow: 'Snow' };

function slider(id: string, value: number, max: number, step: number): HTMLInputElement {
  const i = document.createElement('input');
  i.type = 'range';
  i.id = id;
  i.min = '0';
  i.max = String(max);
  i.step = String(step);
  i.value = String(value);
  return i;
}

function line(label: string, ...controls: HTMLElement[]): HTMLElement {
  const r = document.createElement('div');
  r.className = 'row';
  const t = document.createElement('span');
  t.textContent = label;
  r.append(t, ...controls);
  return r;
}

export function skyWeatherSection(host: SkyWeatherHost): HTMLElement {
  const doc = host.current();
  const wrap = document.createElement('div');
  wrap.className = 'ed-skyweather';
  wrap.id = 'ed-skyweather';
  const head = document.createElement('div');
  head.className = 'sub-h';
  head.textContent = 'Time of day & weather';
  wrap.append(head);

  // ---- time of day
  const sky = resolveBackdrop(doc).sky;
  const hours = doc.timeOfDay;
  const on = document.createElement('input');
  on.type = 'checkbox';
  on.id = 'ed-tod-on';
  on.checked = hours !== undefined;
  on.title = "Off: the sky's own look (Ground → Sky). On: the sun at this time, its light and the sky between the presets.";
  const time = slider('ed-tod', hours ?? 12, 24, TIME_OF_DAY_STEP);
  time.disabled = !on.checked;
  const shown = document.createElement('span');
  shown.id = 'ed-tod-label';
  shown.className = 'ed-tod-label';
  shown.textContent = on.checked ? formatTime(hours!) : 'Sky';
  time.addEventListener('input', () => {
    shown.textContent = formatTime(Number(time.value));
    host.preview(Number(time.value));
  });
  time.addEventListener('change', () => host.run(`Time of day ${formatTime(Number(time.value))}`, setTimeOfDayCommand(host.current(), Number(time.value))));
  on.addEventListener('change', () => host.run(on.checked ? 'Set a time of day' : 'Clear time of day', setTimeOfDayCommand(host.current(), on.checked ? Number(time.value) : null)));
  const slide = document.createElement('div');
  slide.className = 'ed-tod-row';
  slide.append(time);
  wrap.append(line('Time of day', on, shown), slide);
  const presets = document.createElement('div');
  presets.className = 'ed-tod-presets';
  for (const [label, h] of TIME_PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ed-tod-preset${hours === h ? ' on' : ''}`;
    b.dataset.hours = String(h);
    b.textContent = label;
    b.title = formatTime(h);
    b.addEventListener('click', () => host.run(`Time of day: ${label}`, setTimeOfDayCommand(host.current(), h)));
    presets.append(b);
  }
  wrap.append(presets);
  // ---- day cycle (map/dayCycle.ts): the time moves while the match plays, from the time above (or the sky's hour).
  // Every map cycles over DEFAULT_DAY_CYCLE minutes unless its maker picks another length or Off (owner, 2026-12-01):
  // the default chip is on for a map with no `dayCycle`; Off is stored (`dayCycle: 0`), so the time stays fixed.
  const cycle = doc.dayCycle ?? DEFAULT_DAY_CYCLE;
  const cycleLabel = (m: number) => (m === DEFAULT_DAY_CYCLE ? `${m} min (default)` : `${m} min`);
  const cycleRow = choice([['off', 'Off (fixed time)'], ...DAY_CYCLE_LENGTHS.map((m) => [String(m), cycleLabel(m)] as const)], cycle ? String(cycle) : 'off', (v: string) => host.run(v === 'off' ? 'Day cycle off' : `Day cycle ${v} min`, setDayCycleCommand(host.current(), v === 'off' ? DAY_CYCLE_OFF : Number(v))), 'ed-daycycle');
  cycleRow.classList.add('wrap');
  cycleRow.title = `The time of day moves while the match plays: a whole day in this many real minutes, starting at the time above (or, with none, the hour the sky looks like). Every map cycles over ${DEFAULT_DAY_CYCLE} minutes (an hour a minute) unless you pick another length or Off. Off (fixed time): the time above stays put all match. Lit windows and outdoor lamps switch at dusk and dawn. The host may play another.`;
  wrap.append(line('Day cycle', cycleRow));
  if (!timeOfDayApplies(sky)) {
    const note = document.createElement('small');
    note.className = 'ed-note';
    note.textContent = 'A starfield has no sun: the time of day changes nothing under it.';
    wrap.append(note);
  }

  // ---- weather
  const w = mapWeather(doc);
  // Chips, not a drop-down (owner, 2026-11-19, "5a"): ids `ed-weather-fall`, each one's data-value.
  const fall = choice(PRECIPITATION.map((p) => [p, FALL_LABELS[p]] as const), w.fall, (p: Precipitation) => host.run(`Weather: ${FALL_LABELS[p]}`, setWeatherCommand(host.current(), { fall: p })), 'ed-weather-fall');
  wrap.append(line('Weather', fall));
  const live = (key: 'amount' | 'wind' | 'fog', label: string, id: string, tip: string) => {
    const s = slider(id, Math.round(w[key] * 100), 100, 5);
    s.title = tip;
    if (key === 'amount') s.disabled = w.fall === 'none';
    const patch = () => ({ [key]: Number(s.value) / 100 }) as Partial<MapWeather>;
    s.addEventListener('input', () => host.preview(undefined, { ...withClouds(mapWeather(host.current()), host.current()), ...patch() }));
    s.addEventListener('change', () => host.run(`Weather ${label.toLowerCase()}`, setWeatherCommand(host.current(), patch())));
    wrap.append(line(label, s));
  };
  live('amount', 'How hard', 'ed-weather-amount', 'From a few drops (or flakes) to a downpour (or a blizzard).');
  live('wind', 'Wind', 'ed-weather-wind', 'Slants the rain, drives the snow, moves the fog banks; and its sound.');
  live('fog', 'Fog banks', 'ed-weather-fog', 'Fog drifting low over the ground, and haze that hides the distance: everyone sees less far (its one effect on play).');
  // Clouds (map format v64, map/clouds.ts): clear to overcast, drifting with the wind, their shadows on the ground.
  // Untouched, they follow the weather (a few on a clear day, a closed sky in rain); "By the weather" goes back to that.
  const ownClouds = doc.weather?.clouds;
  const clouds = slider('ed-weather-clouds', Math.round(cloudAmount(withClouds(w, doc)) * 100), 100, 5);
  clouds.title = 'How much of the sky is cloud, clear to overcast: clouds drift over the sky with the wind and their soft shadows slide over the ground, walls and props (Medium and High graphics; Low draws the clouds only).';
  const cloudsShown = document.createElement('span');
  cloudsShown.id = 'ed-weather-clouds-label';
  const showClouds = (v: number, own: boolean) => (cloudsShown.textContent = `${cloudLabel(v)}${own ? '' : ' (by the weather)'}`);
  showClouds(Number(clouds.value) / 100, ownClouds !== undefined);
  clouds.addEventListener('input', () => {
    showClouds(Number(clouds.value) / 100, true);
    host.preview(undefined, { ...mapWeather(host.current()), clouds: Number(clouds.value) / 100 });
  });
  clouds.addEventListener('change', () => host.run('Clouds', setWeatherCommand(host.current(), { clouds: Number(clouds.value) / 100 })));
  const byWeather = document.createElement('button');
  byWeather.type = 'button';
  byWeather.id = 'ed-weather-clouds-auto';
  byWeather.className = 'ed-clouds-auto';
  byWeather.textContent = 'By the weather';
  byWeather.disabled = ownClouds === undefined;
  byWeather.addEventListener('click', () => host.run('Clouds by the weather', setWeatherCommand(host.current(), { clouds: undefined })));
  wrap.append(line('Clouds', clouds, cloudsShown), line('', byWeather));
  const note = document.createElement('small');
  note.className = 'ed-note';
  note.id = 'ed-weather-note';
  note.textContent = `${weatherLabel(w)}. Fixed for the match; the host may pick another. Low graphics draw no rain or snow, only the fog.`;
  wrap.append(note);

  // ---- ambience (sound pass 2, map format v57): a quiet bed of the place, by the theme unless the map names one.
  const amb = document.createElement('select');
  amb.id = 'ed-ambience';
  const byTheme = ambienceFor({ ...doc, ambience: undefined });
  const opts: [string, string][] = [['', `By the theme (${byTheme ? AMBIENCE_LABELS[byTheme] : 'none'})`], ...[...AMBIENCE_IDS, 'none' as const].map((a) => [a, AMBIENCE_LABELS[a]] as [string, string])];
  for (const [v, label] of opts) amb.append(new Option(label, v, false, (doc.ambience ?? '') === v));
  amb.title = 'A quiet looped sound of the place under the match (on the game sound volume). By the theme: city traffic, woods, crickets after dark, machinery, a ship hum, wind or surf.';
  amb.addEventListener('change', () => {
    const before = host.current().ambience ?? null;
    const after = (amb.value || null) as AmbienceChoice | null;
    if (after !== before) host.run(`Ambience: ${after ? AMBIENCE_LABELS[after] : 'by the theme'}`, { kind: 'setAmbience', before, after });
  });
  host.hear.rebuilt();
  const bed = ambienceFor(doc);
  wrap.append(line('Ambience', amb, hearButton(host.hear, amb.id, bed && { id: `ambience.${bed}`, label: AMBIENCE_LABELS[bed] })));
  // Indoors (map format v59, "Interiors sound like interiors"): under a roof the bed above fades down and this one in.
  const indoor = document.createElement('select');
  indoor.id = 'ed-ambience-indoor';
  for (const [v, label] of [['', 'None (the bed above, a third lower)'] as [string, string], ...INDOOR_AMBIENCE_IDS.map((a) => [a, INDOOR_AMBIENCE_LABELS[a]] as [string, string])]) indoor.append(new Option(label, v, false, (doc.indoorAmbience ?? '') === v));
  indoor.title = "Under a roof (a building, a hall, a tunnel), the outdoor bed fades down and this one fades in over about a second: a room's hum, a hall's air, a cellar's drips or a hangar's rattles. Every shot and step under a roof also rings in the room's echo, whatever is picked here.";
  indoor.addEventListener('change', () => {
    const before = host.current().indoorAmbience ?? null;
    const after = (indoor.value || null) as IndoorAmbienceChoice | null;
    if (after !== before) host.run(`Indoors: ${after ? INDOOR_AMBIENCE_LABELS[after] : 'none'}`, { kind: 'setIndoorAmbience', before, after });
  });
  const room = indoorAmbienceFor(doc);
  wrap.append(line('Indoors', indoor, hearButton(host.hear, indoor.id, room && { id: `ambience.indoor.${room}`, label: INDOOR_AMBIENCE_LABELS[room] })));
  return wrap;
}
