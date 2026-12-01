/**
 * A map's ambience bed (sound pass 2, docs/AUDIO.md "Ambience beds"): a quiet looped bed of the place under the match
 * (distant traffic, birds, crickets, machinery, a station's hum, wind, surf). A map may name one (`ambience`, map
 * format v57; MapMaker's Map settings), or "none"; absent, it follows the map's theme, sky and scenery (ambienceFor).
 * `campus` (a quiet quad by day: a breeze in the grass and trees; fix batches 2026-11-30 and 2026-12-01) is offered to choose, never picked by theme. New ids go last: a
 * map names its bed by id.
 * The client plays it as `ambience.<id>` (content/sounds.json).
 */
export const AMBIENCE_IDS = ['city', 'nature', 'night', 'industrial', 'station', 'desert', 'cold', 'coast', 'jungle', 'cave', 'campus'] as const;
export type AmbienceId = (typeof AMBIENCE_IDS)[number];
/** A map's own choice: a bed, or none at all. */
export type AmbienceChoice = AmbienceId | 'none';
/**
 * Indoor beds (map format v59; docs/AUDIO.md "Interiors sound like interiors"): under a roof the outdoor bed fades down
 * and this one fades in (about a second). A map names its one (`indoorAmbience`, MapMaker's Ambience → Indoors), or
 * "none"; absent, there is none and the outdoor bed only drops a third under a roof, as before. New ids go last.
 * The client plays it as `ambience.indoor.<id>` (content/sounds.json).
 */
export const INDOOR_AMBIENCE_IDS = ['hum', 'hall', 'cellar', 'hangar'] as const;
export type IndoorAmbienceId = (typeof INDOOR_AMBIENCE_IDS)[number];
export type IndoorAmbienceChoice = IndoorAmbienceId | 'none';
export const INDOOR_AMBIENCE_LABELS: Readonly<Record<IndoorAmbienceChoice, string>> = {
  hum: 'Office hum (lights, air)',
  hall: 'Hall (big quiet room, vents)',
  cellar: 'Cellar (drips, pipes)',
  hangar: 'Hangar (big shed, rattles)',
  none: 'None',
};

/** The indoor bed a map plays under a roof (null: none, and the outdoor bed stays, a third lower). */
export function indoorAmbienceFor(map: { indoorAmbience?: IndoorAmbienceChoice }): IndoorAmbienceId | null {
  const a = map.indoorAmbience;
  return a && a !== 'none' ? a : null;
}

export const AMBIENCE_LABELS: Readonly<Record<AmbienceChoice, string>> = {
  city: 'City (distant traffic)',
  nature: 'Woods (birds, breeze)',
  night: 'Night (crickets)',
  industrial: 'Industrial (machinery)',
  station: 'Station (ship hum)',
  desert: 'Desert (dry wind)',
  cold: 'Arctic (cold wind)',
  coast: 'Coast (surf, gulls)',
  jungle: 'Jungle',
  cave: 'Cave (drips)',
  campus: 'Campus (quiet quad, breeze)',
  none: 'None',
};

/** The bed of each map theme (classicStructure.theme, without `core.`); a theme not here has none (the plain prototype). */
const THEME_AMBIENCE: Readonly<Record<string, AmbienceId>> = {
  city: 'city', neon_megacity: 'city', neon: 'city', suburban: 'city', imperial: 'city',
  garden: 'nature', forest: 'nature', manor: 'nature', castle: 'nature', medieval: 'nature', gothic_estate: 'nature',
  factory: 'industrial', industrial: 'industrial', military: 'industrial', bunker: 'industrial',
  lab: 'station', station: 'station', orbital: 'station',
  ruins: 'desert', temple: 'desert', ancient_temple: 'desert', egypt: 'desert', canyon: 'desert', desert_city: 'desert', frontier: 'desert', saloon: 'desert',
  arctic: 'cold', snow_outpost: 'cold',
  coastal: 'coast',
  jungle_temple: 'jungle',
  tomb: 'cave',
};
/** Outdoor beds that turn to crickets after dark (a map's own choice of one too). */
const NIGHT_TURNS: ReadonlySet<AmbienceId> = new Set(['nature', 'desert', 'jungle', 'campus']);

export interface AmbienceSource {
  ambience?: AmbienceChoice;
  classicStructure?: { theme?: string } | null;
  backdrop?: { sky?: string; scenery?: string } | null;
  timeOfDay?: number;
}

/** The bed a map plays (null: none): its own choice, else by theme, after dark the woods' crickets, by the sea its surf, a dry theme among trees the woods, in space a station's hum. */
export function ambienceFor(map: AmbienceSource): AmbienceId | null {
  const sky = map.backdrop?.sky;
  const dark = sky === 'night' || (map.timeOfDay !== undefined && (map.timeOfDay < 5.5 || map.timeOfDay > 20.5));
  if (map.ambience) {
    if (map.ambience === 'none') return null;
    return dark && NIGHT_TURNS.has(map.ambience) ? 'night' : map.ambience;
  }
  if (sky === 'space') return 'station';
  const theme = (map.classicStructure?.theme ?? '').replace(/^core\./, '');
  let bed: AmbienceId | null = THEME_AMBIENCE[theme] ?? null;
  if (!bed) return null;
  // By the sea, the surf: the industrial themes too (every military or bunker map with an ocean is a beach, a ship or
  // an island; fix batch 2026-12-01). A dry theme in a forest is woods, not desert wind (a lodge, temples in trees).
  if (bed !== 'cave' && bed !== 'station' && map.backdrop?.scenery === 'ocean') bed = 'coast';
  if (bed === 'desert' && map.backdrop?.scenery === 'forest') bed = 'nature';
  if (dark && NIGHT_TURNS.has(bed)) bed = 'night';
  return bed;
}
