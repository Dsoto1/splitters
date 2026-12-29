// CI-SCHED-a (owner, 2026-12-29; docs/PROCESS.md): full suites pack into up to 20 e2e shards, and a shard holding a flow
// estimated at 400 s or more keeps room for that flow's retry. Partial plans are exactly the standard planner's.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FLOWS, MAP_FLOWS } from '../../../e2e/flowMap.mjs';
import { durationOf, loadTimings, planShards, shardPlanMode, E2E_DEADLINE_S, FULL_MAX_SHARDS, MAX_SHARDS, RETRY_BUDGET_S, RETRY_RESERVE_FROM_S, TARGET_SHARD_S } from '../../../e2e/shards.mjs';

const NO_TOUR = FLOWS.filter((f) => !MAP_FLOWS.includes(f));
const timings = loadTimings();

// The planner on main before CI-SCHED-a (e2e/shards.mjs at 180c00e28), verbatim: a partial plan must still be this.
function legacyAssign(flows, t, n, order = flows) {
  const shards = Array.from({ length: Math.max(1, n) }, () => ({ flows: [], seconds: t.startup ?? 0 }));
  const sorted = [...new Set(flows)].sort((a, b) => durationOf(t, b) - durationOf(t, a) || a.localeCompare(b));
  for (const f of sorted) {
    let best = shards[0];
    for (const s of shards) if (s.seconds < best.seconds) best = s;
    best.flows.push(f);
    best.seconds += durationOf(t, f);
  }
  const rank = new Map(order.map((f, i) => [f, i]));
  for (const s of shards) s.flows.sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
  return shards.filter((s) => s.flows.length);
}
function legacyPlan(flows, t, { max = 16, target = 300, order = flows } = {}) {
  const unique = [...new Set(flows)];
  if (!unique.length) return [];
  const longest = Math.max(...unique.map((f) => durationOf(t, f))) + (t.startup ?? 0);
  const goal = Math.max(target, longest);
  const most = Math.max(1, Math.min(max, unique.length));
  const total = unique.reduce((sum, f) => sum + durationOf(t, f), 0);
  let shards = [];
  for (let n = Math.max(1, Math.min(most, Math.ceil(total / goal))); n <= most; n++) {
    shards = legacyAssign(unique, t, n, order);
    if (Math.max(...shards.map((s) => s.seconds)) <= goal) break;
  }
  return shards;
}

describe('CI-SCHED-a numbers', () => {
  it('are the ones the owner approved, inside the e2e job\'s deadline', () => {
    expect([FULL_MAX_SHARDS, MAX_SHARDS, RETRY_RESERVE_FROM_S, RETRY_BUDGET_S]).toEqual([20, 16, 400, 2300]);
    expect(RETRY_BUDGET_S).toBeLessThan(E2E_DEADLINE_S);
    const ci = readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8');
    expect(ci).toMatch(/E2E_JOB_DEADLINE/);
  });

  it('the plan says which kind it is', () => {
    expect(shardPlanMode({ full: true })).toMatchObject({ full: true, max: 20, retryReserveFrom: 400, retryBudgetS: 2300 });
    expect(shardPlanMode({ full: true }).line).toMatch(/full suite: up to 20 shards.*400 s.*2300 s/);
    expect(shardPlanMode({ full: false })).toMatchObject({ full: false, max: 16, retryReserveFrom: null });
    expect(shardPlanMode().line).toMatch(/partial plan: up to 16 shards, no retry reserve/);
  });
});

describe('CI-SCHED-a plans', () => {
  it('a full plan uses more than 16 and at most 20 shards, every flow once, on any date', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS, full: true });
    expect(shards.length).toBeGreaterThan(MAX_SHARDS);
    expect(shards.length).toBeLessThanOrEqual(20);
    expect(shards.flatMap((s) => s.flows).sort()).toEqual([...NO_TOUR].sort());
    for (const s of shards) expect(s.flows).toEqual(FLOWS.filter((f) => s.flows.includes(f)));
    expect(planShards(FLOWS, timings, { order: FLOWS, full: true })).toHaveLength(20);
  });

  it('a full plan takes fewer shards when fewer finish as soon', () => {
    const t = { startup: 0, flows: { long: 900, a: 300, b: 300, c: 300 } };
    // The long flow alone sets the end: two runners finish with it, more would not finish sooner.
    expect(planShards(Object.keys(t.flows), t, { full: true })).toHaveLength(2);
  });

  it('with no timing table (missing or unreadable) every flow is still planned once, within 20', () => {
    const none = loadTimings(new URL('./no-such-table.json', import.meta.url));
    const shards = planShards(NO_TOUR, none, { order: FLOWS, full: true });
    expect(shards.length).toBeLessThanOrEqual(20);
    expect(shards.flatMap((s) => s.flows).sort()).toEqual([...NO_TOUR].sort());
    expect(shards.every((s) => s.reserve === 0)).toBe(true);
  });

  it('partial plans are the standard planner\'s, byte for byte', () => {
    const subsets = [NO_TOUR.slice(0, 5), NO_TOUR.filter((f) => f.startsWith('split')), NO_TOUR.filter((_, i) => i % 2), ['sceneretention', 'characters5', 'vault'], NO_TOUR];
    for (const flows of subsets) {
      const want = JSON.stringify(legacyPlan(flows, timings, { order: FLOWS }));
      expect(JSON.stringify(planShards(flows, timings, { order: FLOWS, full: false }))).toBe(want);
      expect(JSON.stringify(planShards(flows, timings, { order: FLOWS }))).toBe(want); // the default is a partial plan
    }
  });

  it('reserves one retry on a shard holding a flow estimated at 400 s or more, within the budget', () => {
    const t = { startup: 0, flows: { big: 500, a: 300, b: 300, c: 300, d: 100, e: 100, f: 100, g: 100 } };
    const flows = Object.keys(t.flows);
    // Planned time alone: three shards of 600 s, big beside a 100 s flow (its retry would make 1,100 s).
    const plain = legacyAssign(flows, t, 3);
    expect(plain.map((s) => s.seconds)).toEqual([600, 600, 600]);
    expect(plain.find((s) => s.flows.includes('big')).flows).toHaveLength(2);
    // Budget 1,000 s: big's shard keeps 500 s for its retry, the rest go elsewhere.
    const shards = planShards(flows, t, { full: true, budget: 1000, target: 1, max: 3 });
    const big = shards.find((s) => s.flows.includes('big'));
    expect(big).toMatchObject({ flows: ['big'], seconds: 500, reserve: 500 });
    expect(big.seconds).toBeLessThanOrEqual(1000 - 500); // planned ≤ budget less the flow's estimate
    expect(shards.filter((s) => s !== big).map((s) => [s.seconds, s.reserve]).sort((p, q) => p[0] - q[0])).toEqual([[600, 0], [700, 0]]);
    // A flow under the threshold gets no reserve; a shard's reserve is its longest such flow (one retry).
    const t2 = { startup: 10, flows: { x: 399, y: 450, z: 420 } };
    const two = planShards(['x', 'y', 'z'], t2, { full: true, target: 1, max: 2 });
    for (const s of two) expect(s.reserve).toBe(Math.max(0, ...s.flows.map((f) => t2.flows[f]).filter((d) => d >= 400)));
    // No shard can keep the budget: the least over it, never a dropped flow.
    const tight = planShards(flows, t, { full: true, budget: 10, target: 1, max: 3 });
    expect(tight.flatMap((s) => s.flows).sort()).toEqual([...flows].sort());
  });

  it('with the real table: every shard with a long flow has room for its retry, and the longest shard is shorter', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS, full: true });
    const long = shards.filter((s) => s.reserve > 0);
    expect(long.length).toBeGreaterThan(0);
    for (const s of long) {
      expect(s.reserve).toBe(Math.max(...s.flows.map((f) => durationOf(timings, f)).filter((d) => d >= 400)));
      expect(s.seconds + s.reserve).toBeLessThanOrEqual(RETRY_BUDGET_S);
    }
    // Balanced on planned time: within the longest flow of the mean (the LPT bound), and under the 16-shard plan.
    const top = Math.max(...shards.map((s) => s.seconds));
    const mean = shards.reduce((a, s) => a + s.seconds, 0) / shards.length;
    expect(top - mean).toBeLessThanOrEqual(Math.max(...NO_TOUR.map((f) => durationOf(timings, f))));
    expect(top).toBeLessThan(Math.max(...legacyPlan(NO_TOUR, timings, { order: FLOWS }).map((s) => s.seconds)));
  });

  it('is deterministic: the same plan for any input order, every time', () => {
    const a = planShards(NO_TOUR, timings, { order: FLOWS, full: true });
    const b = planShards([...NO_TOUR].reverse(), timings, { order: FLOWS, full: true });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it('keeps the standard target and the one-flow floor', () => {
    expect(planShards(['vault'], timings, { full: true })).toHaveLength(1);
    expect(planShards([], timings, { full: true })).toEqual([]);
    expect(TARGET_SHARD_S).toBe(300);
  });
});
