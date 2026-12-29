import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BODY_SIZES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import type { VantageBoard } from '../src/bots/vantage.ts';
import { Match, clumpArea, clumpInto, initNavigation, simProfile } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Blocks of ticks each match steps in turn, and how long each block is. */
const BLOCKS = 16;
const BLOCK_TICKS = 30;

/** This thread's CPU time (ms): the simulation's own work, not V8's compile and GC helper threads (Node 22). */
const threadCpu = (): number => {
  const u = (process as unknown as { threadCpuUsage(): { user: number; system: number } }).threadCpuUsage();
  return (u.user + u.system) / 1000;
};

type Side = { cpu: number; rays: number; steering: number; kills: number };

function riotJunction(seed: number): Match {
  const loaded = loadMap(readFileSync(new URL('../../../maps/riot_junction.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('map failed validation');
  const match = new Match(loaded.map, { ...rulesForMode(loaded.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [48, 48] }, seed);
  for (let i = 0; i < 96; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
  for (const c of match.combatants().slice(0, 4)) match.watchers.add(c.slot);
  return match;
}

/**
 * Every spot asked what each body size sees from it, before anything is measured. A match does that once for a kind of
 * post and a body size, when a bot first wants one, at most 150 sight lines a tick (VantageBoard.step). It nearly always
 * falls in the warm-up; which bot wants one when follows from the seeded looks, so a longer character list can move it
 * into the measured ticks (seed 45: 113 ticks of it, 96 rays a tick, 61 without). The burst itself is watched in postSearch.test.ts.
 */
function askPosts(match: Match): void {
  const board = (match as unknown as { director: { vantage: VantageBoard | null } | null }).director?.vantage;
  if (!board) throw new Error('no posts on this map');
  const all = (['sniper', 'camp'] as const).flatMap((kind) => Object.values(BODY_SIZES).map((b) => [kind, b.scale] as const));
  for (let i = 0; i < 2000 && all.filter(([kind, size]) => !board.ready(kind, size)).length; i++) board.step();
  for (const [kind, size] of all) expect(board.ready(kind, size), `${kind} posts for a body of ${size}`).toBe(true);
}

/**
 * One seed, paired: two copies of the same match, one left spread out and one clumped into a 40 m patch, stepped in
 * turn in short blocks (which goes first alternates), each block timed with this thread's CPU. Both sides see the same
 * machine, the same moment of the match and the same compiled code, so a busy box or a slow second costs both alike.
 * (Measured one after the other, spread first, the ratio of the same code moved ×1.10–1.41 between runs on one machine:
 * docs/perf/2026-12-19-clumpperf.md.)
 */
function measure(seed: number): { spread: Side; clumped: Side } {
  const spreadMatch = riotJunction(seed);
  const clumpedMatch = riotJunction(seed);
  const spread: Side = { cpu: 0, rays: 0, steering: 0, kills: 0 };
  const clumped: Side = { cpu: 0, rays: 0, steering: 0, kills: 0 };
  try {
    // Warm up (JIT, everyone spawned and on the move), then clump one copy and let it settle as long as before.
    for (let i = 0; i < TICK_RATE * 5; i++) {
      spreadMatch.step();
      clumpedMatch.step();
    }
    askPosts(spreadMatch);
    askPosts(clumpedMatch);
    const area = clumpArea(clumpedMatch, 20);
    clumpInto(clumpedMatch, area, undefined, 7);
    const stepClumped = (): number => {
      const events = clumpedMatch.step();
      let kills = 0;
      const back: number[] = [];
      for (const e of events) {
        if (e.e === 'kill') kills++;
        else if (e.e === 'spawn') back.push((e as { s: number }).s);
      }
      if (back.length) clumpInto(clumpedMatch, area, back, clumpedMatch.tick);
      return kills;
    };
    const stepSpread = (): number => spreadMatch.step().filter((e) => e.e === 'kill').length;
    for (let i = 0; i < TICK_RATE * 4; i++) {
      stepSpread();
      stepClumped();
    }
    const block = (side: Side, step: () => number): void => {
      simProfile.reset();
      simProfile.on = true;
      const t0 = threadCpu();
      for (let i = 0; i < BLOCK_TICKS; i++) side.kills += step();
      side.cpu += threadCpu() - t0;
      simProfile.on = false;
      side.rays += simProfile.n.get('los') ?? 0;
      side.steering += simProfile.n.get('botSteer') ?? 0;
    };
    for (let b = 0; b < BLOCKS; b++) {
      if (b % 2 === 0) {
        block(spread, stepSpread);
        block(clumped, stepClumped);
      } else {
        block(clumped, stepClumped);
        block(spread, stepSpread);
      }
    }
    const ticks = BLOCKS * BLOCK_TICKS;
    for (const s of [spread, clumped]) {
      s.cpu /= ticks;
      s.rays /= ticks;
      s.steering /= ticks;
    }
    process.stderr.write(`clumped 48 v 48, seed ${seed}: CPU ${clumped.cpu.toFixed(2)} ms a tick vs ${spread.cpu.toFixed(2)} spread (x${(clumped.cpu / spread.cpu).toFixed(2)}), ${clumped.rays.toFixed(0)} sight rays a tick, ${clumped.kills} kills in ${ticks} ticks\n`);
    return { spread, clumped };
  } finally {
    simProfile.on = false;
    spreadMatch.destroy();
    clumpedMatch.destroy();
  }
}

/**
 * 48 v 48 with every bot in one fight (docs/MAP_BUDGETS.md, "Clumped 48 v
 * 48"): sight lines, aim and hit tests grow with the square of the crowd, so a
 * clump must not cost much more per tick than the same match spread out.
 * (2026-12-11, owner: measured over several seeds and averaged.)
 * (2026-12-19: paired and interleaved, this thread's CPU: one after the other with the whole process's CPU, the same
 * code read ×1.10–1.41 alone on one machine, ×1.20 ± 0.05 on CI; paired it reads about ×1.0 ± 0.03, and a real rise in
 * the clumped path's cost shows; the budget moved with it, below: docs/perf/2026-12-19-clumpperf.md.)
 */
describe('clumped 96-bot match', () => {
  it('costs at most about an eighth more CPU a tick than spread out, with bounded sight-line work', () => {
    const seeds = [41, 42, 43, 44, 45];
    const runs = seeds.map(measure);
    const sum = (k: 'spread' | 'clumped'): number => runs.reduce((a, r) => a + r[k].cpu, 0);
    const ratio = sum('clumped') / sum('spread');
    const meanOfRatios = runs.reduce((a, r) => a + r.clumped.cpu / r.spread.cpu, 0) / runs.length;
    process.stderr.write(`clumped 48 v 48 over seeds ${seeds.join(', ')}: CPU x${ratio.toFixed(3)} (mean of per-seed ratios x${meanOfRatios.toFixed(3)})\n`);
    // It is a fight: plenty of kills, fighting bots steer between thoughts. (Riot Junction plays Military: since each
    // life's grenade is dealt from the set's deck, frags, mines and smoke, fewer go off as frags: 15 kills, was 28.)
    // (Slide and peek, 2026-11-21: bots lean out of cover and slide into it, and this seed's four seconds give 8 kills,
    // was 13; over seeds 41-47 the clump gives 10-20, was 10-27.) (Thematic loadouts, 2026-11-29: bots whose character
    // starts with a blade or a shield in hand close in before they kill: this seed gives 6, seeds 41-47 9-17.)
    // (Hands rebuilt, 2026-12-09: the regenerated hit boxes shift this seed's fight: 6 kills, was 13, and 1126 steering
    // thoughts in 240 ticks, was over 1200; same CPU and sight rays. The floor is "bots steer while they fight", not a count.)
    // Seed 42 is the fight these notes follow. (Paired, 2026-12-19: counted over the clumped copy's measured blocks,
    // 480 ticks; the floors are the same rates: more than 4 kills in 240 ticks, more than 4 steering thoughts a tick.)
    const seed42 = runs[seeds.indexOf(42)]!.clumped;
    const ticks = BLOCKS * BLOCK_TICKS;
    expect((seed42.kills * TICK_RATE * 4) / ticks).toBeGreaterThan(4);
    expect(seed42.steering).toBeGreaterThan(4);
    // Perception casts a few rays per look however many enemies are in view (was ~200 a tick).
    for (const { clumped } of runs) expect(clumped.rays).toBeLessThan(90);
    // The budget: the summed clumped CPU a tick over the summed spread-out CPU across the seeds, within 1.13x. (Until
    // 2026-12-19 1.35x, on the old measure, whose CI runs read 1.198x on average: 1.35 / 1.198 = 12.7 % over the clump's
    // cost as CI saw it. This measure reads the same code at about 1.0x, so the same headroom is 1.13x; 1.35x here
    // would have let through a third more clumped cost, where the old gate failed at a fifth. Lane B's lead, 2026-12-19;
    // docs/perf/2026-12-19-clumpperf.md.)
    expect(ratio).toBeLessThan(1.13);
  }, 600_000);
});
