import { type GameMode, type MapDocument, type MatchDefaults } from '@tiletrigger/shared';
import index from 'virtual:map-index';
import { loadMapContent } from './mapContentLoader.ts';
import { fileToPlay, publishedMapJson } from './publishedMaps.ts';

/**
 * The built-in maps (maps/*.json). The menu draws from MAP_INDEX, worked out at
 * build time (mapIndexPlugin.ts: the same loadMap and playableModes as before);
 * each map file is its own chunk, loaded when a map is opened, drawn or played,
 * so the first visit doesn't fetch and parse every map. See docs/LOADING.md.
 */

/** What a map card shows before the map itself has loaded. */
export type MapMeta = Pick<MapDocument['metadata'], 'id' | 'name' | 'description' | 'author' | 'recommendedPlayers' | 'thumbnail' | 'tier' | 'category'> & {
  /** Of a built-in map: the hour a match on it begins at (shared map/dayCycle.ts cycleStartHours); absent, by day; null, a map among the stars. */
  hour?: number | null;
};

export interface MapIndexEntry {
  /** The file name without .json. */
  key: string;
  metadata: MapMeta;
  /** playableModes(map). */
  modes: GameMode[];
  /** The most players the map takes in each of `modes` (mapPlayerCaps), in the same order. */
  caps?: number[];
  /** The players Team Deathmatch, Deathmatch and Capture the Flag recommend here (mapPlayerCaps; 0: not played): the Play picker's sizes. */
  rec?: [number, number, number];
  /** The map's match defaults (v78, map/matchDefaults.ts), when it has any: what Custom match starts from on it. */
  defaults?: MatchDefaults;
}

/** Every built-in map that loads (sorted by key), with its one category (none for retired maps: no list shows them). */
export const MAP_INDEX: readonly MapIndexEntry[] = index as MapIndexEntry[];

const FILES = import.meta.glob<unknown>('../../../maps/*.json', { import: 'default' });
const path = (key: string) => `../../../maps/${key}.json`;

/** Whether maps/<key>.json is shipped. */
export const isBuiltInMap = (key: string): boolean => path(key) in FILES;

/** The file built into the site, whatever is published in its place (undefined when there is none). */
export const shippedMapJson = async (key: string): Promise<unknown> => FILES[path(key)]?.();

/**
 * The file of one of our maps: the version the owner published, if there is one
 * (publishedMaps.ts) and this page can read it, else the one built into the site (undefined if neither).
 */
export async function builtInMapJson(key: string): Promise<unknown> {
  return fileToPlay(await publishedMapJson(key), () => shippedMapJson(key));
}

/** A built-in map, loaded and checked (null when there is none or it doesn't load). */
export async function loadBuiltInMap(key: string, opts: { forEditing?: boolean } = {}): Promise<MapDocument | null> {
  // The map's file and the tables that check it (mapContent.ts) come in side by side.
  const [json, { loadMap }] = await Promise.all([builtInMapJson(key), loadMapContent()]);
  if (json === undefined) return null;
  const r = loadMap(json, undefined, opts);
  return r.ok ? r.map : null;
}
