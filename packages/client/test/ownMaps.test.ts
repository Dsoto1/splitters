import { loadMap, setupLimits, setupPlayers, type MapDocument, type MatchDefaults } from '@tiletrigger/shared';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { LocalMapEntry } from '../src/localMaps.ts';
import { ownMapEntry } from '../src/frontend/ownMaps.ts';
import { mapDefaultSetup, suggestedBots } from '../src/frontend/quickPlay.ts';

const shipped = (id: string): MapDocument => {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(`${id} doesn't load`);
  return r.map;
};
/** The library's line for a copy of a map (what Save writes there: localMaps.ts). */
const copyOf = (map: MapDocument, more: Partial<LocalMapEntry> = {}): LocalMapEntry => ({
  id: 'map_copy',
  name: `${map.metadata.name}, my copy`,
  updatedAt: '2026-12-24T00:00:00.000Z',
  recommendedPlayers: map.metadata.recommendedPlayers,
  modes: [...map.metadata.supportedModes],
  ...more,
});

describe('a map of your own in Match setup', () => {
  // (Bot counts matter in the modes without teams: teams are filled from the map's own sides.)
  it.each(['runway_nine', 'phase0_arena', 'bunker_cross', 'riot_junction'])('a copy of %s starts Deathmatch and Zombies as the original does: its players and its score', (id) => {
    const map = shipped(id);
    const card = ownMapEntry(copyOf(map), () => Promise.resolve(map));
    for (const mode of ['core.deathmatch', 'core.zombies'] as const) {
      const start = (bots: number) => {
        const s = mapDefaultSetup('x', [mode], bots, 'normal', mode);
        return { bots: s.bots, players: setupPlayers(s, map, 64), ...setupLimits(s, map, 64) };
      };
      expect(start(card.bots), mode).toEqual(start(suggestedBots(map.metadata.recommendedPlayers)));
    }
  });

  it("Runway Nine's copy: 11 bots and Deathmatch to 40 (it was 4 and 25)", () => {
    const map = shipped('runway_nine');
    const card = ownMapEntry(copyOf(map), () => Promise.resolve(map));
    const s = mapDefaultSetup(card.key, card.modes, card.bots, 'normal', 'core.deathmatch', card.defaults, 64);
    expect([s.bots, setupLimits(s, map, 64).scoreLimit]).toEqual([11, 40]);
  });

  it("what its maker set as the map's match defaults stands", () => {
    const map = shipped('runway_nine');
    const matchDefaults: MatchDefaults = { mode: 'core.deathmatch', bots: 6, scoreLimit: 15 };
    const card = ownMapEntry(copyOf(map, { matchDefaults }), () => Promise.resolve(map));
    const s = mapDefaultSetup(card.key, card.modes, card.bots, 'normal', undefined, card.defaults, 64);
    expect([s.mode, s.bots, setupLimits(s, map, 64).scoreLimit]).toEqual(['core.deathmatch', 6, 15]);
  });

  it('a line an older save wrote, without players or modes, still makes a card', () => {
    const card = ownMapEntry({ id: 'old_map', name: 'Old', updatedAt: '2026-10-01T00:00:00.000Z' }, () => Promise.reject(new Error('not read')));
    expect(card).toMatchObject({ key: 'own:old_map', modes: ['core.deathmatch'], bots: 7, group: 'Your', metadata: { author: '', description: '', recommendedPlayers: { min: 2, max: 8 } } });
  });

  it('the map is read when it is picked, and kept', async () => {
    const map = shipped('phase0_arena');
    let reads = 0;
    const card = ownMapEntry(copyOf(map), async () => (reads++, map));
    expect([card.map, reads]).toEqual([undefined, 0]);
    expect(await card.load()).toBe(map);
    expect([card.map, reads]).toEqual([map, 1]);
  });
});
