// CI-SCHED-a (owner, 2026-12-21): for seven days, full suites pack into up to 20 e2e shards and a shard holding a flow
// estimated at 400 s or more keeps room for that flow's retry. Partial plans, and every plan once the trial's `until`
// has passed, are exactly the standard planner's (docs/ci/2026-12-21-shard-trial.md).
import { describe, expect, it } from 'vitest';
import { FLOWS, MAP_FLOWS } from '../../../e2e/flowMap.mjs';
import { durationOf, loadTimings, loadTrial, planShards, shardPlanMode, trialStatus, MAX_SHARDS, TARGET_SHARD_S, TRIAL_MAX_SHARDS } from '../../../e2e/shards.mjs';

const NO_TOUR = FLOWS.filter((f) => !MAP_FLOWS.includes(f));
const timings = loadTimings();
const TRIAL = { name: 'CI-SCHED-a', from: '2026-12-22T00:00:00Z', until: '2026-12-29T00:00:00Z', maxShards: 20, retryReserveFrom: 400 };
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

const effective = (s) => s.seconds + (s.reserve ?? 0);

describe('CI-SCHED-a trial window', () => {
  it('is active from `from` up to, not including, `until`', () => {
    expect(trialStatus(TRIAL, DURING)).toMatchObject({ active: true, state: 'active', until: TRIAL.until, maxShards: 20, retryReserveFrom: 400 });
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
    ];
    for (const c of bad) expect(trialStatus(c, DURING), JSON.stringify(c)).toMatchObject({ active: false, state: 'invalid' });
    expect(TRIAL_MAX_SHARDS).toBe(20);
  });

  it('the committed trial file reads (started or not)', () => {
    const s = trialStatus(loadTrial(), DURING);
    expect(['active', 'not started', 'ended']).toContain(s.state);
  });

  it('says in the plan which mode it used and when the trial ends', () => {
    expect(shardPlanMode({ full: true, now: DURING, trial: TRIAL })).toMatchObject({ trial: true, max: 20, retryReserveFrom: 400 });
    expect(shardPlanMode({ full: true, now: DURING, trial: TRIAL }).line).toMatch(/CI-SCHED-a trial.*up to 20 shards.*400 s.*until 2026-12-29T00:00:00Z/);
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

  it('reserves one retry on a shard holding a flow estimated at 400 s or more', () => {
    // 3 shards. Without the reserve the packing balances planned time alone (longest 600 s, big with a short flow).
    const t = { startup: 0, flows: { big: 500, a: 300, b: 300, c: 300, d: 100, e: 100, f: 100, g: 100 } };
    const flows = Object.keys(t.flows);
    const opts = { full: true, now: DURING, trial: { ...TRIAL, maxShards: 20 } };
    const plain = legacyAssign(flows, t, 3);
    expect(Math.max(...plain.map((s) => s.seconds))).toBe(600);
    const shards = planShards(flows, t, { ...opts, target: 1, max: 3 });
    const big = shards.find((s) => s.flows.includes('big'));
    expect(big.reserve).toBe(500);
    expect(big.flows).toEqual(['big']); // planned 500, its retry 500: 1,000, the most any shard needs here
    for (const s of shards) if (!s.flows.includes('big')) expect(s.reserve).toBe(0);
    // A flow under the threshold gets no reserve; one reserve per shard (its longest such flow).
    const t2 = { startup: 10, flows: { x: 399, y: 450, z: 420 } };
    const two = planShards(['x', 'y', 'z'], t2, { ...opts, target: 1, max: 2 });
    for (const s of two) expect(s.reserve).toBe(Math.max(0, ...s.flows.map((f) => t2.flows[f]).filter((d) => d >= 400)));
  });

  it('with the real table: a shard with a long flow is planned at most the longest shard less its reserve', () => {
    const shards = planShards(NO_TOUR, timings, { order: FLOWS, full: true, now: DURING, trial: TRIAL });
    const top = Math.max(...shards.map(effective));
    const long = shards.filter((s) => s.reserve > 0);
    expect(long.length).toBeGreaterThan(0);
    for (const s of long) {
      expect(s.reserve).toBe(Math.max(...s.flows.map((f) => durationOf(timings, f)).filter((d) => d >= 400)));
      expect(s.seconds).toBeLessThanOrEqual(top - s.reserve);
    }
    // Balanced on planned time plus reserve: within the longest flow of the mean (the LPT bound).
    const mean = shards.reduce((a, s) => a + effective(s), 0) / shards.length;
    const longest = Math.max(...NO_TOUR.map((f) => durationOf(timings, f)));
    expect(top - mean).toBeLessThanOrEqual(longest);
    // And lighter than the standard plan's longest shard.
    expect(Math.max(...shards.map((s) => s.seconds))).toBeLessThan(Math.max(...legacyPlan(NO_TOUR, timings, { order: FLOWS }).map((s) => s.seconds)));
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
