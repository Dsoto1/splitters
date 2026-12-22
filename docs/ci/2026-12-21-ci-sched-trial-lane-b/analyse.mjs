// Lane B's flows in a CI run: planned (the table the run's plan used: tables.mjs) vs observed, attempts, retries not
// started, deadline overruns; per e2e job: queue wait (created -> started), run time, deadline margin.
import { readFileSync } from 'node:fs';
const [jobsF, e2eF, ...keys] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(jobsF, 'utf8')); const e2e = JSON.parse(readFileSync(e2eF, 'utf8'));
const LANE_B = /^(split|flashing|warmvariants)/;
const shaOf = { '50911611033': '34cdd76ad', '50831083978': '17ccd22545', '50846408335': '1f95d252cb', '50863028423': 'c4f91aa84d', '50872318856': 'f96af5d8ad', '50879276956': '1e81761ed3' };
const t = (x) => (x ? Date.parse(x) / 1000 : null);
const fmt = (s) => (s === null || s === undefined || Number.isNaN(s) ? '–' : `${Math.round(s)}`);
for (const key of keys) {
  const [run] = key.split('/');
  const tim = JSON.parse(readFileSync(`plan-table-${key.replace('/', '-')}.json`, 'utf8')); // tables.mjs: the table CI's plan used
  const plan = (f) => tim.flows?.[f] ?? 60;
  const [, att] = key.split('/');
  const prev = +att > 1 ? jobs[`${run}/${+att - 1}`] ?? [] : [];
  const carried = (j) => prev.some((p) => p.name === j.name && p.s === j.s);
  const js = Object.values(e2e).filter((j) => j.run === key && !carried(j)).sort((a, b) => +a.name.match(/\((\d+)/)[1] - +b.name.match(/\((\d+)/)[1]);
  console.log(`\n### Run ${key} (commit ${shaOf[run]})${prev.length ? ' — re-run jobs only (the others carried from the attempt before)' : ''}\n`);
  console.log('| Flow | Shard | Planned s | Observed s | Obs/plan | Status | Attempts | Note |\n|---|---|---|---|---|---|---|---|');
  const sum = { flows: 0, firstMiss: 0, retryNot: 0, overrun: 0, notRun: 0, missing: 0 };
  for (const j of js) {
    const shard = j.name.match(/\(([^)]+)\)/)[1];
    for (const f of j.only.filter((x) => LANE_B.test(x))) {
      sum.flows++;
      const line = j.lines.find((l) => l.startsWith(`FLOW ${f} `));
      const m = line && /^FLOW \S+ (PASS|FLAKY|FAIL) in (\d+) s(?: \((\d+) attempts\))?/.exec(line);
      const notes = j.lines.filter((l) => l.includes(` ${f}:`) || l.includes(`${f}:`)).filter((l) => /retry not started|time is up|ran into the e2e job's end|^FLAKY/.test(l));
      const retryNot = notes.some((l) => /retry not started/.test(l)); const notRun = notes.some((l) => /time is up/.test(l)); const overrun = notes.some((l) => /ran into the e2e job's end/.test(l));
      if (!m) sum.missing++;
      const att = m ? +(m[3] ?? 1) : 0; const st = m ? (notRun ? 'NOT RUN' : m[1]) : notRun ? 'NOT RUN' : j.c === 'cancelled' ? 'CANCELLED' : 'NO RESULT';
      if (m && !notRun && (st !== 'PASS' || att > 1)) sum.firstMiss++;
      const stopped = !m && j.lines.some((l) => /another job of this run failed/.test(l)); if (stopped) sum.stopped = (sum.stopped ?? 0) + 1;
      if (retryNot) sum.retryNot++; if (overrun) sum.overrun++; if (notRun) sum.notRun++;
      const note = [retryNot && 'retry not started', overrun && 'deadline overrun', notRun && 'not run (time up)', stopped && 'job stopped: another shard failed (stop-on-failure)', !m && !notRun && !stopped && `job ${j.c}`].filter(Boolean).join('; ');
      console.log(`| ${f} | ${shard} | ${plan(f)} | ${m && !notRun ? m[2] : '–'} | ${m && !notRun ? (m[2] / plan(f)).toFixed(2) : '–'} | ${st} | ${att || '–'} | ${note} |`);
    }
  }
  console.log(`\nLane B flows: ${sum.flows}; first attempt missed: ${sum.firstMiss}; retries not started: ${sum.retryNot}; deadline overruns: ${sum.overrun}; not run (time up): ${sum.notRun}; stopped by another shard's failure: ${sum.stopped ?? 0}; no result otherwise: ${sum.missing - (sum.stopped ?? 0)}.\n`);
  console.log('| e2e job | Lane B flows | Planned s (all flows) | Queue wait s | Run s | Deadline margin s | Result |\n|---|---|---|---|---|---|---|');
  for (const j of js) {
    const planned = j.only.reduce((a, f) => a + plan(f), 0) + (tim.startup ?? 0);
    const margin = j.deadline ? j.deadline - t(j.e) : null;
    console.log(`| ${j.name} | ${j.only.filter((x) => LANE_B.test(x)).length} | ${planned} | ${fmt(t(j.s) - t(j.cr))} | ${fmt(t(j.e) - t(j.s))} | ${fmt(margin)} | ${j.c} |`);
  }
  const other = (jobs[key] || []).filter((j) => /^bots|^build$|^plan$/.test(j.name) && j.c !== 'skipped' && !carried(j));
  if (other.length) { console.log('\n| Other job | Queue wait s | Run s | Result |\n|---|---|---|---|'); for (const j of other) console.log(`| ${j.name} | ${fmt(t(j.s) - t(j.cr))} | ${fmt(t(j.e) - t(j.s))} | ${j.c ?? j.st} |`); }
}
