import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' bridges are crumbling slabs (3.2 m, gone 0.9 s after a foot is on them, back after 6 s). After their
// routes kept off fallen slabs (wip/fix-bot-crumble-floor), most of the bots that still fell off the map stood on a
// slab when it went: 210 of 483 falls in four 8-minute TDMs (main 7a6df0c22), 207 of them standing still, fighting (89)
// or with no route (98). Now a bot doesn't stand on a floor that gives way: it steps off it (to sound ground, or a slab
// nobody has stepped on on the way there) and doesn't step onto one that is going.
const sky = () => {
  const r = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('Sky Islands does not load');
  return r.map;
};
/** Block_047, in the middle of the west bridge (x -12.7 to -29.3 along z 0, slab tops at y 3). */
const SLAB = { x: -19.3, y: 3.02, z: 0 };

it('a bot with nowhere to go, on a crumbling slab, steps off it instead of falling with it', () => {
  const map = sky();
  const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const bot = match.addBot('b', CORE_BOT_PROFILES[0]!)!;
  for (let i = 0; i < 30; i++) match.step();
  bot.move.pos = { ...SLAB };
  bot.move.velY = 0;
  // Its errand is somewhere no route reaches (out in the sky): it has no way on, and would stand where it is.
  const brain = bot.bot as unknown as { roamGoal: unknown };
  let lowest = Infinity;
  for (let i = 0; i < 60 * 6; i++) {
    brain.roamGoal = { x: -20, y: -40, z: 60 };
    match.step();
    if (!bot.alive) break;
    lowest = Math.min(lowest, bot.move.pos.y);
  }
  expect(bot.alive).toBe(true);
  // Still on the level (not fallen with the slab), and off the bridge's middle.
  expect(lowest).toBeGreaterThan(2);
  expect(Math.abs(bot.move.pos.x - SLAB.x)).toBeGreaterThan(1.6);
}, 60000);
