import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, initPhysics, type MapDocument, type GameMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Entity = MapDocument['entities'][number];

/** A yard for both modes, whose entities count how often a list of them is made (filter, flatMap). */
function countedYard(): { map: MapDocument; passes: () => number } {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[2, 0, 4], [34, 0, 4]]);
  map.entities.push(
    { id: 'site_a', kind: 'bombsite', position: [20, 0, 8], label: 'A', radius: 4 } as Entity,
    { id: 'site_b', kind: 'bombsite', position: [28, 0, 8], label: 'B', radius: 4 } as Entity,
    { id: 'hostage_1', kind: 'hostage', position: [30, 0, 8], yaw: 0 } as Entity,
    { id: 'rescue_1', kind: 'rescue', position: [4, 0, 8], radius: 3 } as Entity,
  );
  let n = 0;
  for (const name of ['filter', 'flatMap'] as const) {
    const own = Array.prototype[name] as (...a: unknown[]) => unknown;
    Object.defineProperty(map.entities, name, { enumerable: false, value(this: unknown[], ...a: unknown[]) { n++; return own.apply(this, a); } });
  }
  return { map, passes: () => n };
}

describe('The things a mode is played at are looked up once a match', () => {
  it.each(['core.bomb', 'core.hostage'] as GameMode[])('%s: no tick goes through the map’s entities', (mode) => {
    const { map, passes } = countedYard();
    const match = new Match(map, { ...DEFAULT_RULES[mode], teamSizes: [4, 4] }, 1);
    expect(match.map).toBe(map);
    for (let i = 0; i < 8; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, undefined, true);
    match.step();
    const before = passes();
    for (let i = 0; i < 120; i++) match.step();
    expect(passes() - before).toBe(0);
    match.destroy();
  });
});
