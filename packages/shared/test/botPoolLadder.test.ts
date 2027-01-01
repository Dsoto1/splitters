import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, mapLiquids, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import type { BotDirector } from '../src/bots/director.ts';
import { VantageBoard } from '../src/bots/vantage.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * One bot on St. Jasper's dropped into the pool (setpiece.pool_hall with Depth: Shallow and deep ends: a deck 1.5 m up,
 * 1.4 m of water in the south with a ladder on its east side, 0.7 m in the north with steps out) and sent to a sniper spot on the deck. When it got there (ticks, -1: never), and whether
 * it got onto the ladder. The owner's live TDM, 2026-12-12: bots stood in the water by the ladder for good, as swimming
 * took the ladder away (movement.ts stepMovement).
 */
function outOfThePool(from: Vec3, to: Vec3, seconds: number): { arrived: number; climbed: boolean } {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  const water = mapLiquids(r.map.entities);
  // The pool is where this test thinks it is (the map may move it; then move the points with it).
  expect(water.some((w) => from.x > w.min.x && from.x < w.max.x && from.z > w.min.z && from.z < w.max.z && w.max.y - w.min.y > 1.2)).toBe(true);
  const rules = rulesForMode(r.map, 'core.tdm');
  const match = new Match(r.map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1], startingWeapons: [...rules.startingWeapons, 'core.sniper'], weaponSet: 'standard' }, 1);
  const bot = match.addBot('swimmer', CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal)!;
  match.step();
  const director = (match as unknown as { director: BotDirector }).director;
  director.setRole(bot.slot, 'sniper');
  director.planFor(bot.slot).vantage = new VantageBoard([{ kind: 'sniper', pos: to, yaw: 0, reach: 90, height: 0, score: 2 }]);
  const brain = bot.bot as unknown as { vantage: { arrived: boolean } | null };
  bot.move = { pos: { ...from }, velY: 0, grounded: true };
  let arrived = -1;
  let climbed = false;
  for (let t = 0; t < TICK_RATE * seconds && arrived < 0; t++) {
    match.step();
    climbed ||= !!bot.move.climb;
    if (bot.alive && brain.vantage?.arrived) arrived = t;
  }
  match.destroy();
  return { arrived, climbed };
}

describe("bots get out of St. Jasper's pool", () => {
  it('from mid-pool to the deck: each of three starts gets there, the middle one in under half a minute', () => {
    // Mid-pool to the west deck (the locker wing's side): up the ladder, or since a jump works from the bottom
    // (STJ-DEEP-JUMP) over the edge. (Three starts: how many tries the edge takes is luck. Of 77 starts across the pool
    // 7 took over half a minute, 15 s on average, so one start alone is a coin's throw at any change of a route.)
    // The last one stands in the shallow end, whose floor is 0.7 m higher.
    const at = [[14, 0.05], [20, 0.05], [26, 0.75]].map(([z, y]) => outOfThePool({ x: 172, y: y!, z: z! }, { x: 165.8, y: 1.5, z: 21.5 }, 60).arrived);
    expect(Math.min(...at)).toBeGreaterThanOrEqual(0);
    expect([...at].sort((x, y) => x - y)[1]).toBeLessThan(TICK_RATE * 30);
  }, 180_000);

  it('up the pool ladder when that is the way: from its foot to the deck behind it', () => {
    const r = outOfThePool({ x: 176, y: 0.05, z: 17.5 }, { x: 179.2, y: 1.5, z: 17.5 }, 45);
    expect(r.climbed).toBe(true);
    expect(r.arrived).toBeGreaterThanOrEqual(0);
    expect(r.arrived).toBeLessThan(TICK_RATE * 30);
  }, 90_000);
});
