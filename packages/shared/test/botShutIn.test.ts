// Bots behind a shut door (docs/bots/2026-12-24-failed-searches.md): the way through the door counted as found, both ways round
// it failed, and the bot asked again two ticks later. Ironhold Prison locks its cells for the first 8 seconds.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

type Any = any;

describe('a bot shut in behind a door', () => {
  beforeAll(async () => {
    await initPhysics();
    await initNavigation();
  });

  it('asks for a way about once a second, and is off the moment the door opens', () => {
    const l = loadMap(JSON.parse(readFileSync(new URL('../../../maps/ironhold_prison.json', import.meta.url), 'utf8')));
    if (!l.ok) throw new Error('ironhold_prison did not load');
    const rules = { ...rulesForMode(l.map, 'core.bomb'), scoreLimit: 0, timeLimitSeconds: 0 } as Any;
    const m = new Match(l.map, rules, 1) as Any;
    const n = rules.teamSizes.reduce((a: number, b: number) => a + b, 0);
    for (let i = 0; i < n; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    let failed = 0;
    const find = m.nav.findPath.bind(m.nav);
    m.nav.findPath = (...a: Any[]) => {
      const r = find(...a);
      if (!r) failed++;
      return r;
    };
    // The cells open at 8 s: who has a way again, and when.
    let opened = 0;
    const off = new Map<number, number>();
    const before = m.scenario.blockers(null).length;
    for (let t = 1; t <= TICK_RATE * 10; t++) {
      m.step();
      if (!opened && m.scenario.blockers(null).length < before - 4) opened = t;
      if (opened) for (const c of m.combatants()) if (!off.has(c.slot) && c.bot.path.length) off.set(c.slot, t - opened);
    }
    expect(opened).toBeGreaterThan(TICK_RATE * 7);
    // Ten bots, eight seconds, two searches each time (3,520 before).
    expect(failed).toBeLessThan(400);
    expect(off.size).toBe(n);
    for (const t of off.values()) expect(t).toBeLessThanOrEqual(12);
    m.destroy();
  }, 120000);
});
