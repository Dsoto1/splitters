// CI's e2e shards: the flows a change needs, packed by measured duration (e2e/timings.json, refreshed from CI's
// own timings: tools/ci/timings.mjs) into as few shards as finish about together within TARGET_SHARD_S, longest
// first, each to the shard with the least work so far (LPT). At most MAX_SHARDS runners.
//
// CI-SCHED-a (owner, 2026-12-29; docs/PROCESS.md, "CI-SCHED-a"; tried for seven days from 2026-12-21): a FULL plan packs
// into up to FULL_MAX_SHARDS (20) and keeps a retry reserve: a shard holding a flow estimated at RETRY_RESERVE_FROM_S
// (400) or more is packed so that its planned time plus that flow's estimate (one retry) stays within RETRY_BUDGET_S,
// wherever any shard can take it. Partial plans are the standard planner's: at most MAX_SHARDS (16), no reserve.
import { readFileSync } from 'node:fs';

/** A flow with no measurement yet counts as this long (seconds). */
export const UNKNOWN_FLOW_S = 60;
/** At most this many e2e runners at once (the repo is public: Actions minutes are free, 20 jobs run at a time). */
export const MAX_SHARDS = 16;
/** A shard's work (seconds of flows, its runner's start-up included) the plan aims at: about 5 minutes. */
export const TARGET_SHARD_S = 300;
/** One map of the browser tour, played and opened in MapMaker, when `timings.perMap` has no measurement (seconds). */
export const PER_MAP_S = 60;
/** The e2e job's deadline for its flows (ci.yml: 45 minutes less 3, E2E_JOB_DEADLINE), seconds. */
export const E2E_DEADLINE_S = (45 - 3) * 60;
/** CI-SCHED-a: the most e2e runners the owner approved for a full plan. */
export const FULL_MAX_SHARDS = 20;
/** CI-SCHED-a: a flow estimated at this many seconds or more has room for one retry kept beside it. */
export const RETRY_RESERVE_FROM_S = 400;
/** CI-SCHED-a: a shard's planned time plus that retry: the deadline less the longest runner set-up seen (215 s), rounded. */
export const RETRY_BUDGET_S = 2300;

/** Which planner a plan uses, and a line saying so: { full, max, retryReserveFrom, retryBudgetS, line }. */
export function shardPlanMode({ full = false } = {}) {
  if (full) {
    return { full: true, max: FULL_MAX_SHARDS, retryReserveFrom: RETRY_RESERVE_FROM_S, retryBudgetS: RETRY_BUDGET_S, line: `full suite: up to ${FULL_MAX_SHARDS} shards, a retry reserved beside each flow estimated at ${RETRY_RESERVE_FROM_S} s or more (planned time plus retry within ${RETRY_BUDGET_S} s where a shard can)` };
  }
  return { full: false, max: MAX_SHARDS, retryReserveFrom: null, retryBudgetS: null, line: `partial plan: up to ${MAX_SHARDS} shards, no retry reserve` };
}

export function loadTimings(url = new URL('./timings.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(url, 'utf8'));
  } catch {
    return { startup: 15, flows: {} };
  }
}

/** Seconds a flow takes (its measurement, or the unknown default). */
export const durationOf = (timings, flow) => timings.flows?.[flow] ?? UNKNOWN_FLOW_S;

/** The timings with the 'maps' flow touring only `maps` (E2E_MAPS): about perMap a map, plus MapMaker's start. */
export function withNamedMaps(timings, maps) {
  if (!maps?.length) return timings;
  return { ...timings, flows: { ...timings.flows, maps: Math.round((timings.perMap ?? PER_MAP_S) * maps.length + 20) } };
}

/** How many shards a set of flows wants at least: enough for TARGET_SHARD_S each, at most MAX_SHARDS, at least 1. */
export function shardCount(flows, timings, max = MAX_SHARDS) {
  const total = flows.reduce((s, f) => s + durationOf(timings, f), 0);
  return Math.max(1, Math.min(max, flows.length, Math.ceil(total / TARGET_SHARD_S)));
}

/**
 * Longest-processing-time-first: flows sorted by duration (ties by name, so the plan is stable),
 * each to the shard with the least so far. Returns [{ flows, seconds }] in shard order; within a
 * shard, flows keep the runner's own order (the order of `order`, default the input order).
 */
export function assignShards(flows, timings, n, order = flows) {
  const shards = Array.from({ length: Math.max(1, n) }, () => ({ flows: [], seconds: timings.startup ?? 0 }));
  const sorted = [...new Set(flows)].sort((a, b) => durationOf(timings, b) - durationOf(timings, a) || a.localeCompare(b));
  for (const f of sorted) {
    let best = shards[0];
    for (const s of shards) if (s.seconds < best.seconds) best = s;
    best.flows.push(f);
    best.seconds += durationOf(timings, f);
  }
  const rank = new Map(order.map((f, i) => [f, i]));
  for (const s of shards) s.flows.sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
  return shards.filter((s) => s.flows.length);
}

/**
 * The plan: the fewest shards (from shardCount up to `max`) whose longest shard is within the target, or within the
 * longest single flow plus start-up when one flow is longer than that (more runners wouldn't finish sooner).
 * Returns assignShards' shards. `full` (the whole suite, nothing carried over) plans with planFullShards instead.
 */
export function planShards(flows, timings, { max, target = TARGET_SHARD_S, order = flows, full = false, reserveFrom = RETRY_RESERVE_FROM_S, budget = RETRY_BUDGET_S } = {}) {
  if (full) return planFullShards(flows, timings, { max: max ?? FULL_MAX_SHARDS, target, order, reserveFrom, budget });
  return planStandard(flows, timings, { max: max ?? MAX_SHARDS, target, order });
}

function planStandard(flows, timings, { max, target, order }) {
  const unique = [...new Set(flows)];
  if (!unique.length) return [];
  const longest = Math.max(...unique.map((f) => durationOf(timings, f))) + (timings.startup ?? 0);
  const goal = Math.max(target, longest);
  const most = Math.max(1, Math.min(max, unique.length));
  const total = unique.reduce((sum, f) => sum + durationOf(timings, f), 0);
  let shards = [];
  for (let n = Math.max(1, Math.min(most, Math.ceil(total / goal))); n <= most; n++) {
    shards = assignShards(unique, timings, n, order);
    if (Math.max(...shards.map((s) => s.seconds)) <= goal) break;
  }
  return shards;
}

/** A flow's retry reserve: its estimate when that is at least `reserveFrom` seconds, else 0. */
const reserveOf = (timings, f, reserveFrom) => {
  const d = durationOf(timings, f);
  return d >= reserveFrom ? d : 0;
};

/**
 * CI-SCHED-a packing: longest first, each flow to the shard with the least so far (assignShards), among the shards
 * where planned seconds plus the shard's reserve (the estimate of its longest flow of `reserveFrom` s or more: one
 * retry) stay within `budget`. When no shard can, it goes where that sum ends lowest. Ties: the first shard. With no
 * such flow, or every shard well within the budget, it is assignShards. Returns [{ flows, seconds, reserve }].
 */
export function assignReservedShards(flows, timings, n, order = flows, reserveFrom = Infinity, budget = Infinity) {
  const shards = Array.from({ length: Math.max(1, n) }, () => ({ flows: [], seconds: timings.startup ?? 0, reserve: 0 }));
  const sorted = [...new Set(flows)].sort((a, b) => durationOf(timings, b) - durationOf(timings, a) || a.localeCompare(b));
  for (const f of sorted) {
    const d = durationOf(timings, f);
    const r = reserveOf(timings, f, reserveFrom);
    const load = (s) => s.seconds + d + Math.max(s.reserve, r);
    let best = null;
    for (const s of shards) if (load(s) <= budget && (!best || s.seconds < best.seconds)) best = s;
    if (!best) for (const s of shards) if (!best || load(s) < load(best)) best = s;
    best.flows.push(f);
    best.seconds += d;
    best.reserve = Math.max(best.reserve, r);
  }
  const rank = new Map(order.map((f, i) => [f, i]));
  for (const s of shards) s.flows.sort((a, b) => (rank.get(a) ?? 1e9) - (rank.get(b) ?? 1e9));
  return shards.filter((s) => s.flows.length);
}

/**
 * planStandard with assignReservedShards: the same goal and the same test of the shards' longest planned time (so a full
 * suite, far over 16 x 5 minutes, takes every shard it may, and a short one fewer), each packed with the retry reserves.
 */
export function planFullShards(flows, timings, { max = FULL_MAX_SHARDS, target = TARGET_SHARD_S, order = flows, reserveFrom = Infinity, budget = Infinity } = {}) {
  const unique = [...new Set(flows)];
  if (!unique.length) return [];
  const longest = Math.max(...unique.map((f) => durationOf(timings, f))) + (timings.startup ?? 0);
  const goal = Math.max(target, longest);
  const most = Math.max(1, Math.min(max, unique.length));
  const total = unique.reduce((sum, f) => sum + durationOf(timings, f), 0);
  let shards = [];
  for (let n = Math.max(1, Math.min(most, Math.ceil(total / goal))); n <= most; n++) {
    shards = assignReservedShards(unique, timings, n, order, reserveFrom, budget);
    if (Math.max(...shards.map((s) => s.seconds)) <= goal) break;
  }
  return shards;
}
