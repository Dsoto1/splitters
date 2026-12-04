import { describe, expect, it } from 'vitest';
import { scaledBudget, speedScale } from '../../perf/runnerSpeed.mjs';

// The MapMaker times gate's runner-speed baseline (tools/perf/runnerSpeed.mjs; docs/MAPMAKER_BUILD_TOOL.md section 9).
describe('runner speed scale', () => {
  it('a runner at its usual speed, or faster, keeps the budgets as given', () => {
    expect(speedScale([2400, 2380, 2450], 2400)).toBe(1);
    expect(speedScale([1600, 1550, 1650], 2400)).toBe(1);
    expect(scaledBudget(10000, speedScale([1600], 2400))).toBe(10000);
  });
  it('a slow runner grows the budgets by how much slower it measured (the median of the rounds)', () => {
    // (One slow round of six doesn't move it: the median.)
    expect(speedScale([2880, 2900, 2860, 2870, 5000, 2890], 2400)).toBeCloseTo(2890 / 2400, 5);
    expect(scaledBudget(10000, speedScale([3000, 3000, 3000], 2400))).toBe(12500);
    expect(scaledBudget(200, speedScale([3000, 3000, 3000], 2400))).toBe(250);
  });
  it('at most the cap: a runner twice as slow is not given twice the time', () => {
    expect(speedScale([6000, 6000, 6000], 2400)).toBe(1.5);
    expect(speedScale([6000], 2400, 1.25)).toBe(1.25);
  });
  it('no usual time (a dev box run), or no rounds measured: the budgets as given', () => {
    expect(speedScale([5000], 0)).toBe(1);
    expect(speedScale([], 2400)).toBe(1);
    expect(speedScale([NaN, -1], 2400)).toBe(1);
    expect(scaledBudget(0, 1.4)).toBe(0);
  });
});
