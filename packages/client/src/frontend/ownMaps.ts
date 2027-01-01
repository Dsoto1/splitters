import { isMenuMode, type MapDocument } from '@tiletrigger/shared';
import type { LocalMapEntry } from '../localMaps.ts';
import type { ArcadeMap } from './frontEnd.ts';
import { suggestedBots } from './quickPlay.ts';

/**
 * A map of your own library (localMaps.ts) as the card Match setup and an offline host's Change map show, under "Your
 * maps": what the library's list says of it, the map itself read when it is picked (`read`) and kept.
 */
export function ownMapEntry(e: LocalMapEntry, read: () => Promise<MapDocument>): ArcadeMap {
  const recommendedPlayers = e.recommendedPlayers ?? { min: 2, max: 8 };
  const entry: ArcadeMap = {
    key: `own:${e.id}`,
    metadata: { id: e.id, name: e.name, description: e.description ?? '', author: e.author ?? '', recommendedPlayers },
    load: async () => (entry.map = await read()),
    blurb: 'Your map',
    modes: (e.modes ?? ['core.deathmatch']).filter(isMenuMode),
    // As many as ours suggest for the players the map is made for (OWN-MAP-BOTS: it said 4 for every map).
    bots: suggestedBots(recommendedPlayers),
    ...(e.matchDefaults ? { defaults: e.matchDefaults } : {}),
    group: 'Your',
  };
  return entry;
}
