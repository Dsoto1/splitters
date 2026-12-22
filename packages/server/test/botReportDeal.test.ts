import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, initPhysics, type MatchRules } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { addReportBots } from '../src/tools/botMeasures.ts';
import { makeMap } from '../../shared/test/helpers.ts';

/** bot-report deals its bots' personalities per side, as the game's bot filler does (AS-B4-DEAL). */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const tiles = Array.from({ length: 24 }, (_, i) => ({ id: `y${i}`, tile: 'core.yard', x: i % 6, y: Math.floor(i / 6), z: 0, rotation: 0 as const }));

/** The base personality each bot was given, by side, in the order they joined (its look may play its own over it). */
function dealt(rules: MatchRules, total: number): Map<string, string[]> {
  const match = new Match(makeMap(tiles, [[0, 0, 4], [40, 0, 4], [10, 0, 30], [30, 0, 30]]), rules, 3);
  const out = new Map<string, string[]>();
  const add = match.addBot.bind(match);
  match.addBot = (name, profile, ...rest) => {
    const c = add(name, profile, ...rest);
    const side = c?.faction ?? '';
    if (c) out.set(side, [...(out.get(side) ?? []), profile.id]);
    return c;
  };
  addReportBots(match, total);
  return out;
}

const ids = CORE_BOT_PROFILES.map((p) => p.id);

describe("bot-report's bots", () => {
  it.each([
    [4, 12],
    [12, 4],
    [8, 8],
  ])('both sides (%i against %i) get every personality in turn', (a, b) => {
    const sides = dealt({ ...DEFAULT_RULES['core.tdm'], teamSizes: [a, b] }, a + b);
    expect([...sides.values()].map((s) => s.length).sort((x, y) => x - y)).toEqual([a, b].sort((x, y) => x - y));
    for (const [side, got] of sides) {
      const counts = ids.map((id) => got.filter((x) => x === id).length);
      expect(Math.max(...counts) - Math.min(...counts), `${side}: ${counts.join(', ')} of ${ids.join(', ')}`).toBeLessThanOrEqual(1);
    }
  });

  it('a free-for-all is dealt the plain cycle, as before', () => {
    const all = [...dealt({ ...DEFAULT_RULES['core.deathmatch'] }, 8).values()].flat();
    expect(all).toEqual([...ids, ...ids]);
  });
});
