// CI-SCHED-a (owner, 2026-12-21): for seven days, full suites pack into up to 20 e2e shards and a shard holding a flow
// estimated at 400 s or more keeps room for that flow's retry. Partial plans, and every plan once the trial's `until`
// has passed, are exactly the standard planner's (docs/ci/2026-12-21-shard-trial.md).
import { describe, expect, it } from 'vitest';
import { FLOWS, MAP_FLOWS } from '../../../e2e/flowMap.mjs';
import { durationOf, loadTimings, loadTrial, planShards, shardPlanMode, trialStatus, MAX_SHARDS, TARGET_SHARD_S, TRIAL_MAX_SHARDS } from '../../../e2e/shards.mjs';

const NO_TOUR = FLOWS.filter((f) => !MAP_FLOWS.includes(f));
const timings = loadTimings();
const TRIAL = { name: 'CI-SCHED-a', from: '2026-12-22T00:00:00Z', until: '2026-12-29T00:00:00Z', maxShards: 20, retryReserveFrom: 400, retryBudgetS: 2300 };
const DURING = Date.parse('2026-12-24T12:00:00Z');
const AFTER = Date.parse('2026-12-29T00:00:00Z'); // `until` itself: the trial has ended
const BEFORE = Date.parse('2026-12-21T23:59:59Z');

// The planner on main before the trial (e2e/shards.mjs at 180c00e28), verbatim: after expiry the plan must be this.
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

describe('CI-SCHED-a trial window', () => {
  it('is active from `from` up to, not including, `until`', () => {
    expect(trialStatus(TRIAL, DURING)).toMatchObject({ active: true, state: 'active', until: TRIAL.until, maxShards: 20, retryReserveFrom: 400, retryBudgetS: 2300 });
    expect(trialStatus(TRIAL, Date.parse(TRIAL.from))).toMatchObject({ active: true });
    expect(trialStatus(TRIAL, AFTER)).toMatchObject({ active: false, state: 'ended' });
    expect(trialStatus(TRIAL, BEFORE)).toMatchObject({ active: false, state: 'not started' });
  });

  it('reads only a written, bounded window: otherwise the standard plan', () => {
    expect(trialStatus(null, DURING)).toMatchObject({ active: false, state: 'none' });
    expect(trialStatus({ ...TRIAL, from: null, until: null }, DURING)).toMatchObject({ active: false, state: 'not started' });
    const bad = [
      { ...TRIAL, until: '2026-12-29T00:00:01Z' }, // longer than seven days
      { ...TRIAL, until: TRIAL.from }, // empty
      { ...TRIAL, until: '2026-12-29' }, // a bare date
      { ...TRIAL, from: '2026-12-22T00:00:00+01:00' }, // not UTC
      { ...TRIAL, maxShards: 21 }, // more than approved
      { ...TRIAL, maxShards: 16 },
      { ...TRIAL, retryReserveFrom: 0 },
      { ...TRIAL, retryBudgetS: 2521 }, // past the e2e job's deadline
      { ...TRIAL, retryBudgetS: undefined },
    ];
    for (const c of bad) expect(trialStatus(c, DURING), JSON.stringify(c)).toMatchObject({ active: false, state: 'invalid' });
    expect(TRIAL_MAX_SHARDS).toBe(20);
  });

  it('the committed trial file reads (started or not)', () => {
    const s = trialStatus(loadTrial(), DURING);
    expect(['active', 'not started', 'ended']).toContain(s.state);
  });

  it('says in the plan which mode it used and when the trial ends', () => {
    expect(shardPlanMode({ full: true, now: DURING, trial: TRIAL })).toMatchObject({ trial: true, max: 20, retryReserveFrom: 400, retryBudgetS: 2300 });
    expect(shardPlanMode({ full: true, now: DURING, trial: TRIAL }).line).toMatch(/CI-SCHED-a trial.*up to 20 shards.*400 s.*2300 s.*until 2026-12-29T00:00:00Z/);
    expect(shardPlanMode({ full: false, now: DURING, trial: TRIAL })).toMatchObject({ trial: false, max: MAX_SHARDS });
    expect(shardPlanMode({ full: false, now: DURING, trial: TRIAL }).line).toMatch(/standard.*16.*partial plan/);
    expect(shardPlanMode({ full: true, now: AFTER, trial: TRIAL }).line).toMatch(/standard.*16.*ended 2026-12-29T00:00:00Z/);
  });
});

describe('CI-SCHED-a plans', () => {
  it('a full plan uses more than 16 and at most 20 shards during the trial, every flow once', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    expect(shards.length).toBeGreaterThan(MAX_SHARDS);
    expect(shards.length).toBeLessThanOrEqual(20);
    expect(shards.flatMap((s) => s.flows).sort()).toEqual([...NO_TOUR].sort());
    for (const s of shards) expect(s.flows).toEqual(FLOWS.filter((f) => s.flows.includes(f)));
    const nightly = planShards(FLOWS, timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    expect(nightly).toHaveLength(20);
  });

  it('after `until` (and before `from`, or with no valid trial) a full plan is byte-identical to the standard planner', () => {
    const want = JSON.stringify(legacyPlan(NO_TOUR, timings, { order: FLOWS }));
    expect(JSON.stringify(planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: AFTER, trial: TRIAL }))).toBe(want);
    expect(JSON.stringify(planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: BEFORE, trial: TRIAL }))).toBe(want);
    expect(JSON.stringify(planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: { ...TRIAL, maxShards: 30 } }))).toBe(want);
    expect(JSON.stringify(planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: null }))).toBe(want);
    expect(JSON.stringify(planShards(FLOWS, timings, { order: FLOWS, full: true, now: AFTER, trial: TRIAL }))).toBe(JSON.stringify(legacyPlan(FLOWS, timings, { order: FLOWS })));
  });

  it('partial plans are unchanged during the trial', () => {
    const subsets = [NO_TOUR.slice(0, 5), NO_TOUR.filter((f) => f.startsWith('split')), NO_TOUR.filter((_, i) => i % 2), ['sceneretention', 'characters5', 'vault'], NO_TOUR];
    for (const flows of subsets) {
      const want = JSON.stringify(legacyPlan(flows, timings, { order: FLOWS }));
      expect(JSON.stringify(planShards(flows, timings, { order: FLOWS, full: false, now: DURING, trial: TRIAL }))).toBe(want);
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
    const shards = planShards(flows, t, { full: true, now: DURING, trial: { ...TRIAL, retryBudgetS: 1000 }, target: 1, max: 3 });
    const big = shards.find((s) => s.flows.includes('big'));
    expect(big).toMatchObject({ flows: ['big'], seconds: 500, reserve: 500 });
    expect(big.seconds).toBeLessThanOrEqual(1000 - 500); // planned ≤ budget less the flow's estimate
    expect(shards.filter((s) => s !== big).map((s) => [s.seconds, s.reserve]).sort((p, q) => p[0] - q[0])).toEqual([[600, 0], [700, 0]]);
    // A flow under the threshold gets no reserve; a shard's reserve is its longest such flow (one retry).
    const t2 = { startup: 10, flows: { x: 399, y: 450, z: 420 } };
    const two = planShards(['x', 'y', 'z'], t2, { full: true, now: DURING, trial: TRIAL, target: 1, max: 2 });
    for (const s of two) expect(s.reserve).toBe(Math.max(0, ...s.flows.map((f) => t2.flows[f]).filter((d) => d >= 400)));
    // No shard can keep the budget: the least over it, never a dropped flow.
    const tight = planShards(flows, t, { full: true, now: DURING, trial: { ...TRIAL, retryBudgetS: 10 }, target: 1, max: 3 });
    expect(tight.flatMap((s) => s.flows).sort()).toEqual([...flows].sort());
  });

  it('with the real table: every shard with a long flow has room for its retry, and the longest shard is shorter', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    const long = shards.filter((s) => s.reserve > 0);
    expect(long.length).toBeGreaterThan(0);
    for (const s of long) {
      expect(s.reserve).toBe(Math.max(...s.flows.map((f) => durationOf(timings, f)).filter((d) => d >= 400)));
      expect(s.seconds + s.reserve).toBeLessThanOrEqual(TRIAL.retryBudgetS);
    }
    // Balanced on planned time: within the longest flow of the mean (the LPT bound), and under the 16-shard plan.
    const top = Math.max(...shards.map((s) => s.seconds));
    const mean = shards.reduce((a, s) => a + s.seconds, 0) / shards.length;
    expect(top - mean).toBeLessThanOrEqual(Math.max(...NO_TOUR.map((f) => durationOf(timings, f))));
    expect(top).toBeLessThan(Math.max(...legacyPlan(NO_TOUR, timings, { order: FLOWS }).map((s) => s.seconds)));
  });

  it('is deterministic: the same plan for any input order, every time', () => {
    const a = planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    const b = planShards([...NO_TOUR].reverse(), timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(JSON.stringify(planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING + 3600e3, trial: TRIAL }))).toBe(JSON.stringify(a));
  });

  it('keeps the standard target and the one-flow floor', () => {
    expect(planShards(['vault'], timings, { full: true, now: DURING, trial: TRIAL })).toHaveLength(1);
    expect(planShards([], timings, { full: true, now: DURING, trial: TRIAL })).toEqual([]);
    expect(TARGET_SHARD_S).toBe(300);
  });
});

describe('tools/ci/shardTrial.mjs', () => {
  it('--start opens a seven-day window that reads as active, then ended', async () => {
    const { startTrial } = await import('../shardTrial.mjs');
    const t = startTrial({ ...TRIAL, from: null, until: null }, Date.parse('2026-12-22T09:15:30.250Z'));
    expect(t).toMatchObject({ from: '2026-12-22T09:15:30Z', until: '2026-12-29T09:15:30Z' });
    expect(trialStatus(t, Date.parse('2026-12-29T09:15:29Z')).active).toBe(true);
    expect(trialStatus(t, Date.parse('2026-12-29T09:15:30Z')).state).toBe('ended');
  });
});
