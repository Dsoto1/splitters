import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import type { BotDirector } from '../src/bots/director.ts';
import { VantageBoard } from '../src/bots/vantage.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

// Iron Maw's pit-floor ladder (ladder_006: the pit floor at -48 m to the bench at -40 m) and a place on each level by it.
const BENCH: Vec3 = { x: -48.3, y: -39.9, z: -22.9 };
const PIT: Vec3 = { x: -41.8, y: -47.9, z: -37 };

/**
 * One bot on Iron Maw sent from `from` to `to` (a sniper spot there: the route goes by the ladder), its route planned
 * again every half second as a regrouping bot's is (its leader moving). How many times it got onto the rungs, and when
 * it arrived (ticks, -1: never).
 */
function trip(from: Vec3, to: Vec3, seconds: number): { mounts: number; arrived: number; holds: number } {
  const r = loadMap(readFileSync(new URL('../../../maps/iron_maw.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  const rules = rulesForMode(r.map, 'core.tdm');
  const match = new Match(r.map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [1, 1], startingWeapons: [...rules.startingWeapons, 'core.sniper'], weaponSet: 'standard' }, 1);
  const bot = match.addBot('climber', CORE_BOT_PROFILES[1]!, BOT_DIFFICULTIES.normal)!;
  match.step();
  const director = (match as unknown as { director: BotDirector }).director;
  director.setRole(bot.slot, 'sniper');
  director.planFor(bot.slot).vantage = new VantageBoard([{ kind: 'sniper', pos: to, yaw: 0, reach: 90, height: 0, score: 2 }]);
  // Its goal treated as a moving one (a leader's position), so the route is asked for again every half second.
  const brain = bot.bot as unknown as { followPathNow: (v: unknown, g: Vec3, m: boolean) => number | null; ladderHolds: number; vantage: { arrived: boolean } | null };
  const follow = brain.followPathNow.bind(brain);
  brain.followPathNow = (v, g) => follow(v, g, true);
  bot.move = { pos: { ...from }, velY: 0, grounded: true };
  let mounts = 0;
  let was = false;
  let arrived = -1;
  for (let t = 0; t < TICK_RATE * seconds && arrived < 0; t++) {
    match.step();
    const on = !!bot.move.climb;
    if (on && !was) mounts++;
    was = on;
    if (bot.alive && brain.vantage?.arrived) arrived = t;
  }
  const holds = brain.ladderHolds;
  match.destroy();
  return { mounts, arrived, holds };
}

describe('bots on ladders (docs/bots/2026-12-11-ladders.md)', () => {
  it('finish a climb down before planning again: on the rungs once, there in seconds', () => {
    // Before: a route planned on the rungs started at the nearer end, so the bot climbed back to it and set off again,
    // dithering near the top (on Iron Maw, up to a minute and more).
    const r = trip(BENCH, PIT, 30);
    expect(r.arrived).toBeGreaterThanOrEqual(0);
    expect(r.arrived).toBeLessThan(TICK_RATE * 12);
    expect(r.mounts).toBe(1);
    expect(r.holds).toBeGreaterThan(0);
  }, 60_000);

  it('and a climb up likewise', () => {
    const r = trip(PIT, BENCH, 30);
    expect(r.arrived).toBeGreaterThanOrEqual(0);
    expect(r.arrived).toBeLessThan(TICK_RATE * 12);
    expect(r.mounts).toBe(1);
  }, 60_000);
});
