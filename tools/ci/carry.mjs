// A push on top of a commit whose check run was red or cancelled: which e2e flows needn't run again (CI's plan job,
// tools/ci/select.mjs --carry-base; docs/PROCESS.md, "A push after a red run"). A flow is carried over when it
// passed in that earlier run (first try: a flaky pass runs again) and nothing changed since that commit maps to it
// (e2e/flowMap.mjs, the same map that decides what any change runs). Tested in tools/ci/test/carry.test.mjs.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The flows that passed in an earlier run, from a folder holding its artifacts: each shard's `timings-<i>.json`
 * (e2e/run.mjs writes passing flows only) and its own `carried.json` ({ base, carried }: what it had carried over).
 * Anything else in the folder, a missing folder and unreadable files count for nothing.
 */
export function passedIn(dir) {
  const passed = new Set();
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {}
  for (const n of names) {
    try {
      const j = JSON.parse(readFileSync(join(dir, n), 'utf8'));
      if (/^timings-\d+\.json$/.test(n)) for (const [f, s] of Object.entries(j.flows ?? {})) if (Number.isFinite(s) && s > 0) passed.add(f);
      if (n === 'carried.json' && Array.isArray(j.carried)) for (const f of j.carried) if (typeof f === 'string') passed.add(f);
    } catch {}
  }
  return passed;
}

/**
 * The flows of `sel` (what this commit needs against its usual base: selectForPaths) that are carried over, given
 * `since` (selectForPaths of what changed since the earlier commit) and `passed` (passedIn). None when the change
 * since runs everything. A 'maps' flow touring named maps (sel.maps) always runs: it isn't a tour part's result.
 */
export function carriedFlows(sel, since, passed) {
  if (since.full) return [];
  const touched = new Set(since.flows);
  return sel.flows.filter((f) => passed.has(f) && !touched.has(f) && !(sel.maps.length && f === 'maps'));
}
