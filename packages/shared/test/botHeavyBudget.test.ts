// Bot review 2026-12-11, fix 8: a per-tick budget for bots' heavy calls (docs/bots/2026-12-11-review.md): vehicle fit
// checks spread over ticks by a count of physics calls, and only a few long route searches a tick.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { FitCheck, vehicleRouteFits } from '../src/bots/vehicles.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** The bots' look (named: left to the match, the seed deals one by the character list, and a new character changes the test). */
const LOOK = { look: 'core.vietnamsoldier' };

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
    const fresh = (seed: number) => new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [16, 16] }, seed);
    const match = fresh(43);
    const nav = (match as Any).nav;
    expect(nav.takeLongSearch()).toBe(true);
    expect(nav.fitAllowance).toBe(Infinity);
    nav.beginTick(24, 2, 100);
    expect([nav.takeLongSearch(), nav.takeLongSearch(), nav.takeLongSearch()]).toEqual([true, true, false]);
    expect(nav.fitAllowance).toBe(100);
    nav.spendFit(130);
    expect(nav.fitAllowance).toBe(0);
    match.destroy();
    // In play: bots that weigh up driving check the vehicle's route over several ticks, never more than the tick's
    // allowance (and one sample) in a tick, and the checks finish. Whether anybody thinks of driving in 40 s is the
    // seed's luck and the map's, and the map is still growing (seed 43: 3 checks, then 0 with one fence more), so
    // matches are played until there are three to look at, six matches at most; the allowance holds in every one.
    let started = 0;
    let done = 0;
    let spentMost = 0;
    for (let seed = 45; seed <= 50 && (started < 3 || done === 0); seed++) {
      const play = fresh(seed);
      const budget = (play as Any).nav;
      const dealer = new ProfileDealer();
      for (let i = 0; i < 32; i++) play.addBot(`b${i}`, dealer.deal(play.nextBotTeam()), BOT_DIFFICULTIES.normal, true, LOOK);
      const was = new Map<number, unknown>();
      for (let t = 0; t < TICK_RATE * 40; t++) {
        play.step();
        spentMost = Math.max(spentMost, 400 - budget.fitLeft);
        for (const c of play.combatants()) {
          const f = (c.bot as Any)?.fitCheck ?? null;
          const before = was.get(c.slot) ?? null;
          if (f && f !== before) started++;
          if (before && f !== before) done++;
          was.set(c.slot, f);
        }
      }
      play.destroy();
    }
    expect(started).toBeGreaterThanOrEqual(3);
    expect(done).toBeGreaterThan(0);
    expect(spentMost).toBeLessThanOrEqual(400 + 200);
  }, 120_000);

  // docs/perf/2026-12-18-driver-route-fit.md: a driver's route refresh (on a new goal, or every 2 s) checked the new
  // route in one go, 1,000-4,800 physics calls, up to 16 ms of one tick on Iron Maw (a 20.5 ms tick). Now on the same
  // allowance as considerMount's checks (GPT audit S04: mountedFit, brain.ts). Counted: the hull sweeps (boxClear with
  // a heading: only fit checks make them).
  it('a driver refreshing its route checks the new one within the tick\'s allowance', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/iron_maw.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('iron_maw failed to load');
    const match = new Match(r.map, { ...rulesForMode(r.map, 'core.ctf'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [8, 8] }, 42);
    const physics = (match as Any).physics;
    const boxClear = physics.boxClear.bind(physics);
    let sweeps = 0;
    physics.boxClear = (...a: Any[]) => {
      if (a[4] !== undefined) sweeps++;
      return boxClear(...a);
    };
    const dealer = new ProfileDealer();
    for (let i = 0; i < 16; i++) match.addBot(`b${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true, LOOK);
    let most = 0;
    let driving = 0;
    for (let t = 0; t < TICK_RATE * 60; t++) {
      sweeps = 0;
      match.step();
      most = Math.max(most, sweeps);
      if (match.combatants().some((c) => (c.bot as Any)?.state === 'mounted' && (match as Any).mounts.some((m: Any) => m.def.vehicle && m.seats[0] === c.slot))) driving++;
    }
    match.destroy();
    // Someone drove (the refreshes happened), and no tick swept more than the allowance and one sample.
    expect(driving).toBeGreaterThan(TICK_RATE * 5);
    expect(most).toBeLessThanOrEqual(400 + 200);
  }, 180_000);
});
