// VEIL-DRAWS: behind the loading screen every frame was drawn as fast as it went, and on a slow machine the pictures still
// coming in waited for them.
import { describe, expect, it } from 'vitest';
import { VEIL_GAP_MS, VEIL_SHARE, VEIL_SLOW_MS, VeilDraws } from '../src/game/veilDraws.ts';

/** `ms` of a page whose drawn frames take `cost` (ms until the browser gives the next one), 16 ms else; how much of it was drawing. */
function run(cost: number, up: boolean, waiting: number, ms = 20000) {
  const v = new VeilDraws();
  let now = 0, drawing = 0, drawn = 0, gap = 0, last = 0;
  while (now < ms) {
    const due = v.due(now, up, waiting);
    if (due) {
      v.draws(now);
      drawn++;
      gap = Math.max(gap, now - last);
      last = now;
    }
    drawing += due ? cost : 0;
    now += due ? cost : 16;
  }
  return { share: drawing / now, drawn, gap };
}

describe('drawing behind the loading screen', () => {
  it('gets its share of the time while files are on their way', () => {
    expect(run(300, true, 5).share).toBeGreaterThan(VEIL_SHARE - 0.05);
    expect(run(300, true, 5).share).toBeLessThan(VEIL_SHARE + 0.05);
  });
  it('is never put off longer than the gap', () => {
    expect(run(2000, true, 5, 60000).gap).toBeLessThanOrEqual(2000 + VEIL_GAP_MS + 16);
  });
  it('is held back nowhere else: no files on their way, or the loading screen gone', () => {
    expect(run(300, true, 0).share).toBe(1);
    expect(run(300, false, 5).share).toBe(1);
  });
  it('puts nothing off where frames are quick, however many files are on their way', () => {
    expect(run(16, true, 50).share).toBe(1);
    expect(run(VEIL_SLOW_MS - 1, true, 50).share).toBe(1);
    expect(run(VEIL_SLOW_MS, true, 50).share).toBeLessThan(0.3);
  });
  it('goes on at once when the loading screen goes or the last file is in', () => {
    const v = new VeilDraws();
    v.due(0, true, 3);
    v.draws(0);
    expect(v.due(400, true, 3)).toBe(false);
    expect(v.due(416, true, 0)).toBe(true);
    expect(v.due(416, false, 3)).toBe(true);
  });
});
