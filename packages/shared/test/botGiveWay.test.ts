import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Sky Islands' bridges are crumbling slabs (3.2 m, gone 0.9 s after a foot is on them, back after 6 s). After their
// routes kept off fallen slabs (wip/fix-bot-crumble-floor), most of the bots that still fell off the map stood on a
// slab when it went: 210 of 483 falls in four 8-minute TDMs (main 7a6df0c22), 207 of them standing still, fighting (89)
// or with no route (98). Now a bot doesn't stand on a floor that gives way: it steps off onto sound ground and fights or
// waits from there.
const sky = () => {
  const r = loadMap(readFileSync(new URL('../../../maps/sky_islands.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('Sky Islands does not load');
  return r.map;
};
/** Block_046, the west bridge's second slab off the middle island (x -17.6 to -14.4; its top at about y 3). */
const SLAB = { x: -16, y: 3.05, z: 0 };

it('a bot that would stand on a crumbling slab steps off it instead of falling with it', () => {
  const map = sky();
  const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const bot = match.addBot('b', CORE_BOT_PROFILES[0]!)!;
  for (let i = 0; i < 30; i++) match.step();
  // Its errand ends on the slab (as a fight, a hold or a bot with no route would stand there).
  bot.move.pos = { x: -7, y: 4, z: 0 };
  bot.move.velY = 0;
  const brain = bot.bot as unknown as { roamGoal: unknown };
  let lowest = Infinity;
  let onSlab = 0;
  for (let i = 0; i < 60 * 6; i++) {
    brain.roamGoal = { ...SLAB };
    match.step();
    if (!bot.alive) break;
    lowest = Math.min(lowest, bot.move.pos.y);
    // (On the bridge's first two slabs: it stops short of its goal.)
    if (bot.move.pos.x > -17.6 && bot.move.pos.x < -11.1 && Math.abs(bot.move.pos.z) < 1.6 && bot.move.pos.y > 2) onSlab++;
  }
  // It went out onto the bridge, and it is still on the level: not fallen with a slab.
  expect(onSlab).toBeGreaterThan(10);
  expect(lowest).toBeGreaterThan(1);
}, 60000);
