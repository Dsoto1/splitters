import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { VantageBoard } from '../src/bots/vantage.ts';
import { BODY_SIZES, BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Sight lines the search may cast in one tick (LOOKS, bots/vantage.ts). */
const A_TICK = 150;
/** On top of it, where a sniper's spot is turned: how well it covers the lanes that way (laneCover, sniper.ts `most`), cast at once. A turned spot takes over 150 steps, so at most one a tick. */
const TURNED = 24;
/** Riot Junction's searches took 12 to 126 ticks, by kind and size (2026-12-29); half as much again is room for a changed map, not for a search that runs on. */
const TICKS = 190;

/**
 * The first bot of a body size to want a kind of post starts a search of every such spot, once a match: a burst of sight
 * lines that must stay thin. clumpPerf.test.ts has them all done before it measures, so the burst is watched here.
 */
describe('the search for posts, when a bot first wants a kind for its size', () => {
  it('casts at most its share a tick, ends soon, and is never made again', () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/riot_junction.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error('map failed validation');
    const match = new Match(loaded.map, { ...rulesForMode(loaded.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 45);
    try {
      // Bots of the standard size only: nobody but the test asks for a small body's posts.
      for (let i = 0; i < 12; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, false, { look: 'core.dale' });
      match.step();
      const board = (match as unknown as { director: { vantage: VantageBoard | null } }).director.vantage!;
      // The search's own sight lines, a tick at a time: those cast inside the board's step.
      const physics = (match as unknown as { physics: { lineOfSight(...a: unknown[]): boolean } }).physics;
      const [sight, step] = [physics.lineOfSight.bind(physics), board.step.bind(board)];
      let searching = false;
      let rays = 0;
      physics.lineOfSight = (...a) => (searching && rays++, sight(...a));
      board.step = () => {
        searching = true;
        step();
        searching = false;
      };
      const tick = (): number => {
        rays = 0;
        match.step();
        return rays;
      };
      // Whatever the bots asked for first, done.
      for (let i = 0; i < TICK_RATE * 10; i++) tick();
      const small = BODY_SIZES.small.scale;
      for (const kind of ['sniper', 'camp'] as const) {
        expect(tick(), 'nothing left to search').toBe(0);
        expect(board.ready(kind, small), `${kind}: not searched yet`).toBe(false);
        const spent: number[] = [];
        while (!board.ready(kind, small) && spent.length <= TICKS) spent.push(tick());
        expect(Math.max(...spent), `${kind}: most in one tick`).toBeLessThanOrEqual(A_TICK + (kind === 'sniper' ? TURNED : 0));
        expect(spent.reduce((a, n) => a + n, 0), `${kind}: it did look`).toBeGreaterThan(A_TICK);
        expect(spent.length, `${kind}: ticks`).toBeLessThanOrEqual(TICKS);
        expect(board.ready(kind, small), `${kind}: asked again`).toBe(true);
        for (let i = 0; i < 30; i++) expect(tick(), `${kind}: asked again costs nothing`).toBe(0);
        process.stderr.write(`post search, ${kind}: ${spent.length} ticks, ${Math.max(...spent)} rays at most\n`);
      }
    } finally {
      match.destroy();
    }
  }, 120_000);
});
