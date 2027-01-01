/** Elimination's bots know they have one life a round, as Last Man Standing's do; no other mode's but these two (its rounds and scoring stay). */
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { GAME_MODES, initPhysics, loadMap, rulesForMode, type GameMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(async () => {
  await Promise.all([initPhysics(), initNavigation()]);
});

it('one life counts in Elimination and Last Man Standing, and in no other mode', () => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/glasswork_office.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('the map does not load');
  const map = loaded.map;
  const told = (mode: GameMode) => {
    const m = new Match(map, rulesForMode(map, mode), 1);
    return !!(m as unknown as { mode: { lastLife?: boolean } | null }).mode?.lastLife;
  };
  expect(GAME_MODES.filter(told).sort()).toEqual(['core.elim', 'core.lastman']);
});
