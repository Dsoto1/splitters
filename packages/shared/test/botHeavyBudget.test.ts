// Bot review 2026-12-11, fix 8: a per-tick budget for bots' heavy calls (docs/bots/2026-12-11-review.md): vehicle fit
// checks spread over ticks by a count of physics calls, and only a few long route searches a tick.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { FitCheck, vehicleRouteFits } from '../src/bots/vehicles.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Flat ground at y 0, open everywhere except a wall across the way at x = `wallAt` (none: Infinity). */
const world = (wallAt: number) => ({
  raycastHit: (o: Vec3) => ({ dist: o.y }),
  boxClear: (c: Vec3, half: Vec3) => !(c.x + half.x > wallAt && c.x - half.x < wallAt + 0.5),
});
const route: Vec3[] = [{ x: 0, y: 0, z: 0 }, { x: 120, y: 0, z: 0 }, { x: 240, y: 0, z: 30 }];
const tank = { routeHalfWidth: 1.6, half: [1.6, 1.2, 3.2] as [number, number, number] };

describe('heavy bot calls on a budget (fix 8)', () => {
  it('a vehicle fit check spread over ticks gives the same answer as one in a go, a few hundred physics calls a tick', () => {
    for (const wallAt of [Infinity, 200, 30]) {
      const once = vehicleRouteFits(world(wallAt), tank, route);
      const check = new FitCheck(world(wallAt), tank, route);
      let ticks = 0;
      let answer: boolean | undefined;
      let most = 0;
      while (answer === undefined) {
        const before = check.calls;
        answer = check.run(400);
        most = Math.max(most, check.calls - before);
        ticks++;
        expect(ticks).toBeLessThan(1000);
      }
      expect(answer).toBe(once);
      // Over the allowance by at most one sample's calls (a footprint at a corner: every shift at up to five headings).
      expect(most).toBeLessThanOrEqual(400 + 200);
      // The whole long route clear: many ticks' worth, not one.
      if (wallAt === Infinity) expect(ticks).toBeGreaterThan(3);
    }
    // Unbudgeted (an allowance of Infinity, as tests and tools have it): done at once.
    expect(new FitCheck(world(Infinity), tank, route).run(Infinity)).toBe(true);
  });

  it('the tick has a few long route searches and a physics allowance for fit checks; infinite until the match sets them', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('st_johns failed to load');
    const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [16, 16] }, 42);
    const nav = (match as Any).nav;
    expect(nav.takeLongSearch()).toBe(true);
    expect(nav.fitAllowance).toBe(Infinity);
    nav.beginTick(24, 2, 100);
    expect([nav.takeLongSearch(), nav.takeLongSearch(), nav.takeLongSearch()]).toEqual([true, true, false]);
    expect(nav.fitAllowance).toBe(100);
    nav.spendFit(130);
    expect(nav.fitAllowance).toBe(0);
    // In play: bots that weigh up driving check the vehicle's route over several ticks, never more than the tick's
    // allowance (and one sample) in a tick, and the checks finish.
    const dealer = new ProfileDealer();
    for (let i = 0; i < 32; i++) match.addBot(`b${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    let started = 0;
    let done = 0;
    let spentMost = 0;
    const was = new Map<number, unknown>();
    for (let t = 0; t < TICK_RATE * 40; t++) {
      match.step();
      spentMost = Math.max(spentMost, 400 - nav.fitLeft);
      for (const c of match.combatants()) {
        const f = (c.bot as Any)?.fitCheck ?? null;
        const before = was.get(c.slot) ?? null;
        if (f && f !== before) started++;
        if (before && f !== before) done++;
        was.set(c.slot, f);
      }
    }
    match.destroy();
    expect(started).toBeGreaterThan(0);
    expect(done).toBeGreaterThan(0);
    expect(spentMost).toBeLessThanOrEqual(400 + 200);
  }, 120_000);
});
