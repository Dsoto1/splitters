/** Elimination's bots once a round has run 30 s: they go after the nearest enemy left, and keep to it (docs/BOTS.md). */
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { loaded } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

it('roams at first; from 30 s on hunts the nearest enemy, keeping to it', () => {
  const t = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 3; z++) t.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const m: Any = new Match(loaded(makeMap(t as Any, [[0, 0, 0], [36, 0, 0]])), { ...DEFAULT_RULES['core.elim'], teamSizes: [1, 1] } as Any, 2);
  const foe = m.addHuman('far')!;
  const bot = m.addBot('bot', CORE_BOT_PROFILES[3]!, BOT_DIFFICULTIES.normal, true);
  m.step();
  expect(m.mode.botGoal(bot, [foe])).toBeNull();
  m.mode.roundStart = m.tick - 31 * TICK_RATE;
  // (Without `push` it walked there and turned off for every noise within its hearing.)
  expect(m.mode.botGoal(bot, [foe])).toMatchObject({ pos: foe.move.pos, push: true });
});
