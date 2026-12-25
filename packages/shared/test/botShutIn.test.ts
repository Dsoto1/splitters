// Bots behind a shut door (docs/bots/2026-12-24-failed-searches.md): the way through the door counted as found, both ways round
// it failed, and the bot asked again two ticks later. Ironhold Prison locks its cells for the first 8 seconds.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { BotBrain, Match, initNavigation } from '../src/match.ts';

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

  it('keeps the answer for a second, for goals about there and from about here, and drops it when a door changes', () => {
    const brain = new BotBrain(0, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, 1) as Any;
    const view = (o: Any = {}, x = 0) => ({ tick: 100, self: { pos: { x, y: 0, z: 0 } }, shut: 2, blockers: [{}, {}], ...o });
    const goal = { x: 40, y: 0, z: 0 };
    const asked = (v: Any, g = goal) => {
      brain.shutIn = { goal, from: { x: 0, y: 0, z: 0 }, until: 160, doors: '2:2:0' };
      return !brain.shutInFor(v, g);
    };
    expect(asked(view())).toBe(false);
    expect(asked(view(), { x: 43, y: 0, z: 3 }), 'a place to watch from, about there').toBe(false);
    expect(asked(view({ tick: 160 })), 'a second later').toBe(true);
    expect(asked(view({}, 5)), 'from somewhere else').toBe(true);
    expect(asked(view(), { x: 40, y: 4, z: 0 }), 'a floor up').toBe(true);
    expect(asked(view(), { x: 20, y: 0, z: 0 }), 'another goal').toBe(true);
    expect(asked(view({ shut: 0 })), 'the door opened').toBe(true);
    expect(asked(view({ blockers: [{}] })), 'a door opened').toBe(true);
    expect(asked(view({ doorButtons: [{}] })), 'a button is ready').toBe(true);
    // Close by, it may be on this side of the door.
    brain.shutIn = { goal: { x: 5, y: 0, z: 0 }, from: { x: 0, y: 0, z: 0 }, until: 160, doors: '2:2:0' };
    expect(brain.shutInFor(view(), { x: 2, y: 0, z: 0 })).toBe(false);
  });
});
