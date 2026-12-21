// For each finished shard: which of its flows, had they failed at the very end, would have had no room for a retry
// (run.mjs's rule: the attempt's time must be at most the time left less 60 s). node retryroom.mjs <e2e.json> <run/attempt>...
import { readFileSync } from 'node:fs';
const [f, ...keys] = process.argv.slice(2); const all = Object.values(JSON.parse(readFileSync(f, 'utf8')));
for (const key of keys) {
  const js = all.filter((j) => j.run === key && j.deadline); let no = 0, flows = 0; const shards = new Set(); const mar = [];
  for (const j of js) { const m = j.deadline - Date.parse(j.e) / 1000; mar.push(m); for (const l of j.lines) { const x = /^FLOW (\S+) (?:PASS|FLAKY|FAIL) in (\d+) s/.exec(l); if (!x) continue; flows++; if (+x[2] > m - 60) { no++; shards.add(j.name); } } }
  mar.sort((a, b) => a - b); console.log(`| ${key} | ${js.length} | ${Math.round(mar[0])} / ${Math.round(mar[mar.length >> 1])} | ${no} of ${flows} | ${shards.size} |`);
}
