import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics } from '../src/index.ts';
import { Match, initNavigation, simProfile, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * Big matches share their bots' thinking out (Match.botBudget): each bot thinks in full on one tick in three, and at most
 * a third of the living ones and a few more on any one tick; the rest of those due wait a tick.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 16; x++) for (let y = 0; y < 16; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const spawns: [number, number, number][] = [];
  for (let x = 0; x < 12; x++) for (let z = 0; z < 8; z++) spawns.push([6 + x * 10, 0, 6 + z * 15]);
  return makeMap(tiles, spawns);
};

describe('the think budget of a big match', () => {
  it('is the living bots’ alone: a crowd of fallen ones puts nobody off, and thinks no more often than they do', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0, respawnDelayTicks: TICK_RATE * 60 }, 7);
    try {
      for (let i = 0; i < 96; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!);
      for (let i = 0; i < TICK_RATE * 10 && match.phase !== 'playing'; i++) match.step();
      for (let i = 0; i < TICK_RATE; i++) match.step();
      // Half of them fall at once, every other one (a third of what is left is due on each tick).
      const kill = (match as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill.bind(match);
      for (const c of match.combatants()) if (c.alive && c.slot % 2 === 0) kill(c, null, 'core.rifle');
      let fallen = 0;
      for (const c of match.combatants()) {
        const think = c.bot!.think.bind(c.bot!);
        c.bot!.think = (view) => {
          if (!view.self.alive) fallen++;
          return think(view);
        };
      }
      // (The tick they take their own death in.)
      match.step();
      fallen = 0;
      const down = match.combatants().filter((c) => !c.alive).length;
      expect(down).toBeGreaterThan(40);
      simProfile.reset();
      simProfile.on = true;
      const ticks = 30;
      for (let i = 0; i < ticks; i++) match.step();
      simProfile.on = false;
      expect((simProfile.n.get('botDeferred') ?? 0) / ticks).toBeLessThan(1);
      expect(fallen / ticks).toBeLessThan(down / 3 + 3);
    } finally {
      simProfile.on = false;
      match.destroy();
    }
  }, 60_000);
});
