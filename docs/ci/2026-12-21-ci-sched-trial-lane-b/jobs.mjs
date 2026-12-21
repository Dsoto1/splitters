import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { readFileSync, writeFileSync } from 'node:fs';
const run = promisify(execFile);
const gh = async (p) => JSON.parse((await run('gh', ['api', p], { maxBuffer: 1 << 28 })).stdout);
const runs = readFileSync(process.argv[2] || 'runs.tsv', 'utf8').trim().split('\n').map((l) => l.split('\t'));
const out = {};
for (const [id, att] of runs) for (let a = 1; a <= +att; a++) {
  const js = []; for (let p = 1; p < 4; p++) { const r = await gh(`repos/Dsoto1/splitters/actions/runs/${id}/attempts/${a}/jobs?per_page=100&page=${p}`); js.push(...r.jobs); if (r.jobs.length < 100) break; }
  out[`${id}/${a}`] = js.map((j) => ({ id: j.id, name: j.name, c: j.conclusion, st: j.status, cr: j.created_at, s: j.started_at, e: j.completed_at, runner: j.runner_name }));
}
writeFileSync(process.argv[3] || 'jobs.json', JSON.stringify(out)); console.log(Object.entries(out).map(([k, v]) => `${k}: ${v.length} jobs`).join('\n'));
