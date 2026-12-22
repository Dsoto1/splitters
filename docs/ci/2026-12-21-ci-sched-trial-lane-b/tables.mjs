// The estimates each run's plan really used (the newest e2e-timings artifact of an earlier run, not the committed
// e2e/timings.json), rebuilt from job logs: the source run's timings job prints "flow: old → new s (measured n)" for
// every flow that passed; a flow missing there takes the committed table's value.
//   node tables.mjs <run/attempt> <source run's timings log> <committed table> <out>
import { readFileSync, writeFileSync } from 'node:fs';
const [key, src, committed, out] = process.argv.slice(2);
const base = JSON.parse(readFileSync(committed, 'utf8'));
const flows = {}; for (const l of readFileSync(src, 'utf8').split('\n')) { const m = /^(\w+): (\d+|-) → (\d+) s \(measured (\d+)\)/.exec(l); if (m && m[1] !== 'perMap') flows[m[1]] = +m[3]; }
const missing = Object.keys(base.flows).filter((f) => !(f in flows));
writeFileSync(out, JSON.stringify({ startup: base.startup ?? 0, flows: { ...base.flows, ...flows }, fromCommitted: missing }));
console.log(key, 'from the log', Object.keys(flows).length, 'committed instead', missing.join(','));
