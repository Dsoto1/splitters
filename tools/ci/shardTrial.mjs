// The CI-SCHED-a shard trial's window (docs/ci/shard-trial.json, read by e2e/shards.mjs; docs/ci/2026-12-21-shard-trial.md).
//
//   node tools/ci/shardTrial.mjs                  where the trial stands now (active, not started, ended)
//   node tools/ci/shardTrial.mjs --start [--at <UTC time>]
//                                                 open the seven-day window: from = now (or --at), until = from + 7 days
//
// The window is written out, never worked out at plan time: the planner uses the trial from `from` up to, not
// including, `until`, and the standard 16-shard plan outside it. A window longer than seven days doesn't read.
// The file is under docs/, so writing it runs no CI (the code equals the green check commit).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TRIAL_MAX_MS, trialStatus } from '../../e2e/shards.mjs';

export const TRIAL_FILE = new URL('../../docs/ci/shard-trial.json', import.meta.url);

/** The trial file with a window of seven days from `at` (ms), whole seconds, as UTC. */
export function startTrial(trial, at) {
  const iso = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', 'Z');
  return { ...trial, from: iso(at), until: iso(at + TRIAL_MAX_MS) };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const argv = process.argv.slice(2);
  let trial = JSON.parse(readFileSync(TRIAL_FILE, 'utf8'));
  if (argv.includes('--start')) {
    const i = argv.indexOf('--at');
    const at = i >= 0 ? Date.parse(argv[i + 1]) : Date.now();
    if (!Number.isFinite(at)) throw new Error(`--at: not a time: ${argv[i + 1]}`);
    trial = startTrial(trial, at);
    writeFileSync(TRIAL_FILE, `${JSON.stringify(trial, null, 2)}\n`);
  }
  const s = trialStatus(trial);
  console.log(`${s.name ?? 'trial'}: ${s.state} (${s.reason}); from ${s.from ?? '-'} until ${s.until ?? '-'}`);
}
