// The CI-SCHED-a trial, every check run of its window in one table (lane B's part of the closeout). Reads GitHub only.
//   node jobs.mjs runs.tsv jobs.json && node logs.mjs jobs.json e2e.json && node trial.mjs runs.tsv jobs.json e2e.json
// runs.tsv: <run id> TAB <attempts> TAB <branch, for the table>. A run's plan log is fetched once and kept beside it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [runsF = 'runs.tsv', jobsF = 'jobs.json', e2eF = 'e2e.json'] = process.argv.slice(2);
const names = Object.fromEntries(readFileSync(runsF, 'utf8').trim().split('\n').map((l) => l.split('\t')).map(([id, , b]) => [id, b ?? '']));
const jobs = JSON.parse(readFileSync(jobsF, 'utf8'));
const e2e = Object.values(JSON.parse(readFileSync(e2eF, 'utf8')));
const clean = (s) => s.split('\n').map((l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '').replace(/\x1b\[[0-9;]*m/g, '').replace(/\r$/, ''));
const log = (id, file) => {
  if (!existsSync(file)) writeFileSync(file, execFileSync('gh', ['api', `repos/Dsoto1/splitters/actions/jobs/${id}/logs`], { maxBuffer: 1 << 29 }));
  return clean(readFileSync(file, 'utf8'));
};
const sec = (a, b) => (Date.parse(b) - Date.parse(a)) / 1000;
// (An even count: the mean of the two in the middle.)
const mid = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const h = Math.floor(s.length / 2);
  return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2);
};
const laneB = (f) => /^(split|flashing|warmvariants)/.test(f);
const n = (x) => Math.round(x).toLocaleString('en-US');
const rows = [], misses = [], tight = [], none = () => ({ runs: 0, flows: 0, b: 0, second: 0, notStarted: 0, over: 0, notRun: 0, noRoom: 0, whole: [], min: [], longest: [] });
const sums = { trial: none(), standard: none() };
for (const key of Object.keys(jobs)) {
  const js = jobs[key], plan = js.find((j) => j.name === 'plan' && j.c === 'success');
  if (!plan) { rows.push(`| ${key} | ${names[key.split('/')[0]]} | no plan job in this attempt |`); continue; }
  const L = log(plan.id, `plan-${key.replace('/', '-')}.log`);
  const kind = L.find((l) => /^Shard plan: /.test(l)) ?? '';
  const shards = L.flatMap((l) => { const m = /^\s*shard (\d+)\/(\d+) \(~(\d+) min(?:, \+(\d+) min retry reserve)?\): (\S+)/.exec(l); return m ? [{ at: +m[1], of: +m[2], min: +m[3], reserve: +(m[4] ?? 0), flows: m[5].split(',') }] : []; });
  const of = shards.length ? shards.at(-1).of : 0, last = shards.slice(-of);
  const mine = e2e.filter((j) => j.run === key);
  let flows = 0, b = 0, second = 0, notStarted = 0, over = 0, notRun = 0, noRoom = 0; const wait = [], run = [], left = [];
  for (const j of mine) {
    wait.push(sec(j.cr, j.s)); run.push(sec(j.s, j.e));
    const margin = j.deadline ? j.deadline - Date.parse(j.e) / 1000 : null; if (margin !== null) left.push(margin);
    for (const l of j.lines) {
      const m = /^FLOW (\S+) (PASS|FLAKY|FAIL) in (\d+) s(?: \((\d+) attempts?\))?/.exec(l);
      if (m) {
        flows++; if (laneB(m[1])) b++;
        if (m[2] !== 'PASS' || +(m[4] ?? 1) > 1) { second++; misses.push(`| ${key} | ${m[1]} | ${m[2]} | ${m[4] ?? 1} | ${m[3]} | ${j.name} |`); }
        if (margin !== null && +m[3] > margin - 60) noRoom++;
      }
      // (run.mjs says each several times: the line that names the flow once.)
      if (/^RETRY \S+: retry not started/.test(l)) notStarted++;
      if (/^LIMIT \S+: ran into the e2e job's end/.test(l)) over++;
      if (/^FAIL \S+: not run, the e2e job's time is up/.test(l)) notRun++;
    }
  }
  const done = js.filter((j) => j.s && j.e && j.c !== 'skipped');
  const all = done.reduce((s, j) => s + Math.max(0, sec(j.s, j.e)), 0) / 60, first = Math.min(...done.map((j) => Date.parse(j.cr))), end = Math.max(...done.map((j) => Date.parse(j.e)));
  if (!mine.length) { rows.push(`| ${key} | ${names[key.split('/')[0]]} | no browser tests needed |${' |'.repeat(14)}`); continue; }
  const least = left.length ? Math.min(...left) : 0;
  // (The first attempts of full runs: a re-run repeats only what failed.)
  if (mine.length > 10 && key.endsWith('/1')) {
    const sum = sums[/trial/.test(kind) ? 'trial' : 'standard'];
    sum.runs++; sum.flows += flows; sum.b += b; sum.second += second; sum.notStarted += notStarted; sum.over += over; sum.notRun += notRun; sum.noRoom += noRoom;
    sum.whole.push((end - first) / 60000); sum.min.push(all); sum.longest.push(Math.max(...run) / 60);
  }
  rows.push(`| ${key} | ${names[key.split('/')[0]]} | ${/trial/.test(kind) ? 'trial' : 'standard'} | ${mine.length} | ${flows} | ${b} | ${second} | ${notStarted} | ${over} | ${notRun} | ${n(Math.min(...wait))} / ${n(mid(wait))} / ${n(Math.max(...wait))} | ${n(least)} / ${n(mid(left))} | ${noRoom} | ${n(all)} | ${n(run.reduce((s, x) => s + x, 0) / 60)} | ${n(Math.max(...run) / 60)} | ${n((end - first) / 60000)} |`);
  if (last.length && least && least < 400) tight.push(`| ${key} | ${mine.filter((j) => j.deadline && j.deadline - Date.parse(j.e) / 1000 < 400).map((j) => `${j.name}: ${n(j.deadline - Date.parse(j.e) / 1000)} s`).join('; ')} |`);
}
console.log('| Run/attempt | Branch | Plan | e2e jobs | Flows | of them lane B | Second attempt needed | Retries not started | Deadline overruns | Not run (time up) | Queue wait per e2e job, min / median / max s | Time left at a shard\'s end, min / median s | Flows without room for a retry | Runner minutes, whole run | of it e2e | Longest e2e job, min | First job created to last done, min |');
console.log(`|${'---|'.repeat(17)}`); console.log(rows.join('\n'));
console.log('\nFlows that needed more than one attempt:\n\n| Run | Flow | Result | Attempts | Seconds | Job |\n|---|---|---|---|---|---|'); console.log(misses.join('\n') || '| none | | | | | |');
if (tight.length) console.log(`\nShards that ended with less than 400 s:\n\n| Run | Shards |\n|---|---|\n${tight.join('\n')}`);
const three = (a) => `${n(Math.min(...a))} / ${n(mid(a))} / ${n(Math.max(...a))}`;
for (const [k, sum] of Object.entries(sums)) if (sum.runs) console.log(`\nFull runs, first attempts, ${k === 'trial' ? 'up to 20 shards (the trial)' : '16 shards'}: ${sum.runs}; flows ${n(sum.flows)} (lane B's ${n(sum.b)}); second attempt needed, or failed ${sum.second}; retries not started ${sum.notStarted}; deadline overruns ${sum.over}; not run ${sum.notRun}; without room for a retry after the shard's last flow ${sum.noRoom}. Min / median / max: whole run ${three(sum.whole)} min, runner minutes ${three(sum.min)}, longest e2e job ${three(sum.longest)} min.`);
