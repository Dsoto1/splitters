// A body breathes at its own eyes. Before, everyone's were counted at a standard body's: a large one drowned with its head out of the water, a small one breathed under it.
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BREATH_SECONDS, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Seconds without air of a body that stands for five seconds in water `deep` metres deep. */
function without(deep: number, scale: number): number {
  const doc = makeMap([{ id: 'yard00', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 }], [
    [0, 0, 0],
    [2, 0, 2],
  ]);
  doc.entities.push({ id: 'pool', kind: 'water', position: [0, 0, 0], size: [40, deep, 40], liquid: 'water' } as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1) as Any;
  const c = match.addBot('bot', new ProfileDealer().deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  c.size = scale;
  const think = c.bot.think.bind(c.bot);
  c.bot.think = (v: Any) => ({ ...think(v), forward: 0, right: 0, buttons: 0 });
  for (let t = 0; t < 5 * TICK_RATE; t++) match.step();
  const s = c.breath / TICK_RATE;
  match.destroy();
  return s;
}

it('a body breathes once its own eyes are out of the water', () => {
  expect(BREATH_SECONDS).toBeGreaterThan(5);
  // Eyes at 1.6 m; a large body's at 1.89, a small one's at 1.25.
  expect(without(1.75, 1)).toBeGreaterThan(3);
  expect(without(1.75, 1.18)).toBe(0);
  expect(without(1.4, 1)).toBe(0);
  expect(without(1.4, 0.78)).toBeGreaterThan(3);
});
