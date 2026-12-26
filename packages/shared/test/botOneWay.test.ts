// FIGHT-TWO-GOALS: a bot on its way to an objective that meets an enemy far off goes on to the objective, shooting. Before, it asked for the way to the
// enemy and for the way to its goal every tick, and the two took turns: a route planned every other tick (9 to 14 a second), and a zigzag between them.
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, horizontalDistance, initPhysics, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type OrderGoal } from '../src/match.ts';
import { makeMap } from './helpers.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const FROM: Vec3 = { x: 0, y: 0, z: 20 };
const FOE: Vec3 = { x: 34, y: 0, z: 0 };

/** Four seconds of a bot in an open yard, 80 × 48 m, sent to `goal`, with an enemy that stands and shoots at it: the routes it planned from its first sight of it on, how far it walked, and how much nearer to the enemy it came. */
function walk(goal: OrderGoal, tags: string[] = []): { routes: number; way: number; closed: number } {
  const tiles = [];
  for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [
    [0, 0, 20],
    [34, 0, 0],
  ]);
  const m = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1], startingWeapons: ['core.shotgun'], weaponSet: 'standard' }, 1) as Any;
  try {
    const bot = m.addBot('goer', { ...CORE_BOT_PROFILES[3]!, tags }, BOT_DIFFICULTIES.normal);
    const foe = m.addBot('foe', CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal);
    const stand = foe.bot.think.bind(foe.bot);
    foe.bot.think = (v: Any) => ({ ...stand(v), forward: 0, right: 0 });
    // (No fireteam's halves here: the one that covers the other goes by rules of its own.)
    bot.bot.boundPhase = () => null;
    const think = bot.bot.think.bind(bot.bot);
    bot.bot.think = (v: Any) => think({ ...v, orderGoal: goal });
    m.step();
    bot.move = { pos: { ...FROM }, velY: 0, grounded: true };
    foe.move = { pos: { ...FOE }, velY: 0, grounded: true };
    let seen = -1;
    let before = 0;
    let way = 0;
    let far = 0;
    let last = { ...bot.move.pos };
    for (let t = 0; t < TICK_RATE * 20; t++) {
      m.step();
      foe.health = 100;
      bot.health = 100;
      if (seen < 0 && bot.bot.state === 'engage' && bot.bot.targetSlot === foe.slot) {
        seen = t;
        before = bot.bot.pathSearches;
        far = horizontalDistance(bot.move.pos, foe.move.pos);
        last = { ...bot.move.pos };
      }
      if (seen < 0) continue;
      way += horizontalDistance(last, bot.move.pos);
      last = { ...bot.move.pos };
      if (t - seen >= TICK_RATE * 4) break;
    }
    expect(seen).toBeGreaterThanOrEqual(0);
    return { routes: bot.bot.pathSearches - before, way, closed: far - horizontalDistance(bot.move.pos, foe.move.pos) };
  } finally {
    m.destroy();
  }
}

describe('a fight on the way to an objective', () => {
  const pos: Vec3 = { x: 56, y: 0, z: 40 };
  it('goes on there by one route', () => {
    const r = walk({ pos, radius: 0.5, push: true });
    expect(r.routes).toBeLessThan(4);
    expect(r.way).toBeGreaterThan(10);
  });
  it('and so does one that keeps a hill, charging or not', () => {
    for (const tags of [[], ['BERSERKER']]) {
      const r = walk({ pos, radius: 3, push: true, stand: true }, tags);
      expect(r.routes, tags.join()).toBeLessThan(4);
      expect(r.way, tags.join()).toBeGreaterThan(10);
    }
  });
  it('one that is there closes in on the enemy, unless it keeps the place', () => {
    expect(walk({ pos: FROM, radius: 60, push: true }).closed).toBeGreaterThan(8);
    expect(Math.abs(walk({ pos: FROM, radius: 6, push: true, stand: true }).closed)).toBeLessThan(6);
  });
});
