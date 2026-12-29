// UP-FOR-AIR: a bot long under water swims up for air. Before, nothing told it to: it walked the bed after its goal until it drowned (17 a match on
// Saltmarsh Harbor).
import { beforeAll, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BREATH_SECONDS, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A minute of a bot on open yard tiles, 3 × 3, under 4.5 m of water: no way out of it, so it stays in. `deck`: with a jetty across the middle of it, its boards just under the surface. */
function swim(deck: boolean): { drowned: number; longest: number } {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [
    [0, 0, 3],
    [16, 0, 13],
  ]);
  doc.entities.push({ id: 'lake', kind: 'water', position: [8, 0, 8], size: [40, 4.5, 40], liquid: 'water' } as MapDocument['entities'][number]);
  if (deck) doc.entities.push({ id: 'jetty', kind: 'block', position: [8, 4, 8], size: [8, 0.3, 24], material: 'core.concrete' } as unknown as MapDocument['entities'][number]);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  match.addBot('bot', new ProfileDealer().deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  let drowned = 0;
  let longest = 0;
  for (let t = 0; t < 60 * TICK_RATE; t++) {
    for (const e of match.step()) if (e.e === 'kill' && e.weapon === 'core.drown') drowned++;
    for (const c of match.combatants()) longest = Math.max(longest, c.breath / TICK_RATE);
  }
  match.destroy();
  return { drowned, longest };
}

it('a bot at the bottom of deep water comes up for air before it drowns', () => {
  const { drowned, longest } = swim(false);
  expect(drowned).toBe(0);
  expect(longest).toBeGreaterThan(5);
  expect(longest).toBeLessThan(BREATH_SECONDS);
});

it('and where there is air: not under a jetty, pressed against its boards until it drowned', () => {
  const { drowned, longest } = swim(true);
  expect(drowned).toBe(0);
  expect(longest).toBeLessThan(BREATH_SECONDS);
});
