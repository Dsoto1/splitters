import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, clumpArea, clumpInto, initNavigation, simProfile } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * 48 v 48 with every bot in one fight (docs/MAP_BUDGETS.md, "Clumped 48 v
 * 48"): sight lines, aim and hit tests grow with the square of the crowd, so a
 * clump must not cost much more per tick than the same match spread out.
 * Measured as process CPU time over the same number of ticks in one process,
 * so the ratio holds on a busy CI box where absolute milliseconds don't.
 *
 * Over three seeds (owner, 2026-12-12): each seed's clump against its own spread match, the ratios averaged. One seed's
 * fight is chaotic: any change to how bots play reshuffles it, so a single seed measured the luck of one brawl as much as
 * the cost of a crowd. An unrelated change on main (December 2026) moved seed 42's ratio from about x0.8 to about x1.2,
 * and main's own code measured x1.42 on CI once (check/split-screen-2, 3532ba2b1). Bot noticing (wip/bot-notice) did
 * 1.5% more work a tick in the clump over seeds 41-48, but 8% more on seed 42 alone. Each seed's windows are shorter
 * than the single seed's were (4 s to settle, 3 s spread, 2 s for the clump to settle, 3 s clumped; were 5, 4, 4 and 4),
 * so the three take about 1.65 times the one (22 s on one core, was 13).
 */
const SEEDS = [41, 42, 43] as const;

interface Measure {
  cpu: number;
  rays: number;
  steering: number;
  kills: number;
}

function measureSeed(seed: number): { spread: Measure; clumped: Measure } {
  const loaded = loadMap(readFileSync(new URL('../../../maps/riot_junction.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map failed validation');
  const match = new Match(loaded.map, { ...rulesForMode(loaded.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [48, 48] }, seed);
  for (let i = 0; i < 96; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
  for (const c of match.combatants().slice(0, 4)) match.watchers.add(c.slot);
  const run = (ticks: number, clumped: ReturnType<typeof clumpArea> | null): Measure => {
    simProfile.reset();
    simProfile.on = true;
    const t0 = process.cpuUsage();
    let kills = 0;
    for (let i = 0; i < ticks; i++) {
      const events = match.step();
      for (const e of events) if (e.e === 'kill') kills++;
      if (clumped) {
        const back = events.filter((e) => e.e === 'spawn').map((e) => (e as { s: number }).s);
        if (back.length) clumpInto(match, clumped, back, match.tick);
      }
    }
    const t = process.cpuUsage(t0);
    simProfile.on = false;
    return { cpu: (t.user + t.system) / 1000 / ticks, rays: (simProfile.n.get('los') ?? 0) / ticks, steering: simProfile.n.get('botSteer') ?? 0, kills };
  };
  try {
    // Warm up (JIT, everyone spawned and on the move), then spread out vs everyone in one 40 m patch.
    for (let i = 0; i < TICK_RATE * 4; i++) match.step();
    const spread = run(TICK_RATE * 3, null);
    const area = clumpArea(match, 20);
    clumpInto(match, area, undefined, 7);
    run(TICK_RATE * 2, area);
    const clumped = run(TICK_RATE * 3, area);
    return { spread, clumped };
  } finally {
    simProfile.on = false;
    match.destroy();
  }
}

describe('clumped 96-bot match', () => {
  it('costs at most about a third more CPU a tick than spread out, with bounded sight-line work', () => {
    const ticks = TICK_RATE * 3;
    const ratios: number[] = [];
    let kills = 0;
    for (const seed of SEEDS) {
      const { spread, clumped } = measureSeed(seed);
      const ratio = clumped.cpu / spread.cpu;
      ratios.push(ratio);
      kills += clumped.kills;
      process.stderr.write(`clumped 48 v 48, seed ${seed}: CPU ${clumped.cpu.toFixed(2)} ms a tick vs ${spread.cpu.toFixed(2)} spread (x${ratio.toFixed(2)}), ${clumped.rays.toFixed(0)} sight rays a tick, ${clumped.steering} steering thoughts, ${clumped.kills} kills\n`);
      // Fighting bots steer between thoughts (the floor is "bots steer while they fight", not a count).
      expect(clumped.steering).toBeGreaterThan(ticks * 4);
      // Perception casts a few rays per look however many enemies are in view (was ~200 a tick).
      expect(clumped.rays).toBeLessThan(90);
    }
    const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    process.stderr.write(`clumped 48 v 48: x${mean.toFixed(2)} over seeds ${SEEDS.join(', ')} (${ratios.map((r) => `x${r.toFixed(2)}`).join(', ')})\n`);
    // It is a fight: plenty of kills over the three clumps (2026-12-12: 20, 11 and 24 in their 3 s; the single seed's
    // floor was more than 4 in 4 s).
    expect(kills).toBeGreaterThan(9);
    // The budget: within 1.35x of the spread-out match's CPU a tick, averaged over the seeds.
    expect(mean).toBeLessThan(1.35);
  }, 300_000);
});
