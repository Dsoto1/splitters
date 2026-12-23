import { describe, expect, it } from 'vitest';
import { HILL_EVERY_MS, HILL_KEPT_MS, HILL_MOVED_MS, HillCalls } from '../src/game/hillCalls.ts';

/** MODE-SCREEN 6 (docs/reviews/mode-02.md, H1): King of the Hill's calls. -1: nobody holds it, -2: contested. */
describe("King of the Hill's calls", () => {
  /** Runs `spans` ([holder, ms]) at 60 frames a second on hill `index`; what was called, and when (ms). */
  const play = (calls: HillCalls, from: number, spans: [number, number][], index = 4) => {
    const out: { at: number; call: string }[] = [];
    let t = from;
    for (const [holder, ms] of spans) {
      for (const end = t + ms; t < end; t += 1000 / 60) {
        const c = calls.update(index, holder, t);
        if (c) out.push({ at: t - from, call: `${c.kind} ${c.team}` });
      }
    }
    return out;
  };

  it('a steady capture is called once, within 2 s and not before it is kept', () => {
    const out = play(new HillCalls(), 0, [[-1, 500], [1, 30000]]);
    expect(out.map((c) => c.call)).toEqual(['hold 1']);
    expect(out[0]!.at - 500).toBeGreaterThanOrEqual(HILL_KEPT_MS);
    expect(out[0]!.at - 500).toBeLessThan(2000);
  });

  it('ten changes in 5 s give at most one call', () => {
    for (const ms of [500, 400]) expect(play(new HillCalls(), 0, Array.from({ length: 10 }, (_, i) => [i % 2, ms] as [number, number])).length).toBeLessThanOrEqual(1);
    const mixed = play(new HillCalls(), 0, [[0, 1600], [1, 1600], [0, 1600]]);
    expect(mixed).toHaveLength(1);
  });

  it('calls are at least 5 s apart; the side named last is not named again', () => {
    const out = play(new HillCalls(), 0, [[0, 2000], [1, 9000], [-1, 3000], [1, 9000], [0, 4000]]);
    expect(out.map((c) => c.call)).toEqual(['hold 0', 'hold 1', 'hold 0']);
    for (let i = 1; i < out.length; i++) expect(out[i]!.at - out[i - 1]!.at).toBeGreaterThanOrEqual(HILL_EVERY_MS);
  });

  it('contested is told once a hold, and names the side that held it', () => {
    const out = play(new HillCalls(), 0, [[0, 8000], [-2, 3000], [0, 8000], [-2, 3000], [1, 8000], [-2, 3000]]);
    expect(out.map((c) => c.call)).toEqual(['hold 0', 'contested 0', 'hold 1', 'contested 1']);
    // Nobody held it: nobody is told.
    expect(play(new HillCalls(), 0, [[-1, 3000], [-2, 9000]])).toEqual([]);
    // It was left before the others came: nothing was contested from anyone.
    expect(play(new HillCalls(), 0, [[0, 8000], [-1, 2000], [-2, 3000]]).map((c) => c.call)).toEqual(['hold 0']);
  });

  it('a hill that moved starts afresh and keeps its own line up for 2 s', () => {
    const calls = new HillCalls();
    expect(play(calls, 0, [[0, 8000]]).map((c) => c.call)).toEqual(['hold 0']);
    const out = play(calls, 8000, [[0, 9000]], 5);
    expect(out.map((c) => c.call)).toEqual(['hold 0']);
    expect(out[0]!.at).toBeGreaterThanOrEqual(HILL_MOVED_MS);
    expect(play(new HillCalls(), 0, [[0, 100]], 4)).toEqual([]);
  });
});
