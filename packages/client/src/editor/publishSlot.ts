import { isRetiredMap, slotAsks, type MapDocument, type ValidationIssue } from '@tiletrigger/shared';
import { CAMPAIGN } from '../campaign/storyProgress.ts';
import { loadMapContent } from '../mapContentLoader.ts';
import { MAP_INDEX, shippedMapJson } from '../mapIndex.ts';
import { PLAYLISTS, ROTATION_PRESETS } from '../playlists.ts';
import type { FromMapTest, ToMapTest } from './mapTestWorkerCore.ts';
import { newMapTestWorker } from './newMapTestWorker.ts';

/**
 * What the owner's Publish dialog (ownerPublish.ts) needs to put a map in an official map's place, its slot (shared
 * map/slot.ts; docs/HOSTING.md, "A new version in an official map's place"): the maps to choose from, and the check
 * against the one chosen.
 */

/** The official maps, by name: those built into the site and shown in its lists. */
export const officialMaps = (): { id: string; name: string }[] =>
  MAP_INDEX.filter((m) => !isRetiredMap(m.key))
    .map((m) => ({ id: m.key, name: m.metadata.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

/**
 * What would break or change if `map` took the place of the official map `slot`: against the one built into the site,
 * with what Story, the rotations and the playlists play there. On a core of its own (its navmesh takes seconds on a big
 * map), which `signal` ends.
 */
export async function checkSlot(slot: string, map: MapDocument, signal: AbortSignal): Promise<ValidationIssue[]> {
  const [json, { loadMap }] = await Promise.all([shippedMapJson(slot), loadMapContent()]);
  const r = loadMap(json, undefined, { forEditing: true });
  if (!r.ok) throw new Error(`the official map (${slot}) does not open`);
  signal.throwIfAborted();
  const opts = {
    asks: slotAsks(r.map, { campaign: CAMPAIGN, rotations: ROTATION_PRESETS, playlists: PLAYLISTS }),
    formats: { official: (json as { formatVersion: number }).formatVersion, map: map.formatVersion },
  };
  const w = newMapTestWorker('slotcheck');
  return new Promise<ValidationIssue[]>((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('ended')));
    w.onmessage = (e: MessageEvent<FromMapTest>) => {
      if (e.data.k === 'slot') resolve(e.data.issues);
      else if (e.data.k === 'failed') reject(new Error(e.data.error));
    };
    w.onerror = (e) => reject(new Error(e.message || 'it stopped'));
    w.postMessage({ k: 'slot', official: r.map, map, opts } satisfies ToMapTest);
  }).finally(() => w.terminate());
}
