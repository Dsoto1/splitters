/**
 * A map's ambience bed (sound pass 2, docs/AUDIO.md "Ambience beds"): a quiet looped bed of the place under the match
 * (distant traffic, birds, crickets, machinery, a station's hum, wind, surf). A map may name one (`ambience`, map
 * format v57; MapMaker's Map settings), or "none"; absent, it follows the map's theme, sky and scenery (ambienceFor).
 * The client plays it as `ambience.<id>` (content/sounds.json).
 */
export const AMBIENCE_IDS = ['city', 'nature', 'night', 'industrial', 'station', 'desert', 'cold', 'coast', 'jungle', 'cave'] as const;
export type AmbienceId = (typeof AMBIENCE_IDS)[number];
/** A map's own choice: a bed, or none at all. */
export type AmbienceChoice = AmbienceId | 'none';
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
/** Outdoor beds that turn to crickets after dark. */
const NIGHT_TURNS: ReadonlySet<AmbienceId> = new Set(['nature', 'desert', 'jungle']);

export interface AmbienceSource {
  ambience?: AmbienceChoice;
  classicStructure?: { theme?: string } | null;
  backdrop?: { sky?: string; scenery?: string } | null;
  timeOfDay?: number;
}

/** The bed a map plays (null: none): its own choice, else by theme, after dark the woods' crickets, by the sea its surf, in space a station's hum. */
export function ambienceFor(map: AmbienceSource): AmbienceId | null {
  if (map.ambience) return map.ambience === 'none' ? null : map.ambience;
  const sky = map.backdrop?.sky;
  if (sky === 'space') return 'station';
  const theme = (map.classicStructure?.theme ?? '').replace(/^core\./, '');
  let bed: AmbienceId | null = THEME_AMBIENCE[theme] ?? null;
  if (!bed) return null;
  const dark = sky === 'night' || (map.timeOfDay !== undefined && (map.timeOfDay < 5.5 || map.timeOfDay > 20.5));
  if (bed !== 'cave' && bed !== 'station' && bed !== 'industrial' && map.backdrop?.scenery === 'ocean') bed = 'coast';
  if (dark && NIGHT_TURNS.has(bed)) bed = 'night';
  return bed;
}
