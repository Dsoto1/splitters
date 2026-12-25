import { describe, expect, it } from 'vitest';
import { reachEdge } from '@tiletrigger/shared';
import { edgeStones, standIn } from '../src/game/view.ts';

/** PROTOTYPE (proto/inverter-cues): the ring stands in where the Inverter's light is left out (four lasting effects at once on Low). */
const run = (from: number, wanted: boolean, ms: number, calm = false) => {
  const at = [from];
  for (let t = 0; t < ms; t += 16) at.push(standIn(at.at(-1)!, wanted, 16, calm));
  return at;
};
const biggest = (l: number[]) => Math.max(...l.slice(1).map((x, i) => Math.abs(x - l[i]!)));

describe('the ring stands in for a light that is not drawn', () => {
  it('eases in over half a second and stays; eases out when the light is back', () => {
    expect(run(0, true, 250).at(-1)).toBeCloseTo(0.5, 1);
    expect(run(0, true, 520).at(-1)).toBe(1);
    expect(run(1, true, 5000).at(-1)).toBe(1);
    expect(run(1, false, 520).at(-1)).toBe(0);
  });
  it('is never a jump, and slower with Reduce flashing', () => {
    expect(biggest(run(0, true, 600))).toBeLessThan(0.04);
    expect(biggest(run(0, true, 1300, true))).toBeLessThan(0.02);
    expect(run(0, true, 600, true).at(-1)).toBeLessThan(0.6);
    expect(run(0, true, 1250, true).at(-1)).toBe(1);
  });
});

describe("the stones along the trigger's edge", () => {
  it('hang about as far apart on every trigger (16 at 1.4 m round)', () => {
    expect([edgeStones(1.4), edgeStones(2), edgeStones(2, 0.6)]).toEqual([16, 23, 27]);
    for (const [r, corner] of [[1.4, 1.4], [2, 2], [2, 0.6]] as const) {
      const n = edgeStones(r, corner), at = Array.from({ length: n + 1 }, (_, i) => reachEdge(i / n, r, corner));
      const gaps = at.slice(1).map(([x, z], i) => Math.hypot(x - at[i]![0], z - at[i]![1]));
      expect(Math.min(...gaps)).toBeGreaterThan(0.45);
      expect(Math.max(...gaps)).toBeLessThan(0.6);
    }
  });
});
