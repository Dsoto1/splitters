import { execFile } from 'node:child_process'; import { promisify } from 'node:util'; import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const run = promisify(execFile);
const jobs = JSON.parse(readFileSync(process.argv[2] || 'jobs.json', 'utf8'));
const outF = process.argv[3] || 'e2e.json';
const out = existsSync(outF) ? JSON.parse(readFileSync(outF, 'utf8')) : {};
const tasks = []; for (const k in jobs) for (const j of jobs[k]) if (/^e2e/.test(j.name) && j.st === 'completed' && !out[j.id]) tasks.push({ k, ...j });
let i = 0;
async function worker() { while (i < tasks.length) { const t = tasks[i++];
  try { const { stdout } = await run('gh', ['api', `repos/Dsoto1/splitters/actions/jobs/${t.id}/logs`], { maxBuffer: 1 << 29 });
    const L = stdout.split('\n').map((l) => l.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '').replace(/\x1b\[[0-9;]*m/g, '').replace(/\r$/, ''));
    const only = (L.find((l) => /^\s*E2E_ONLY: /.test(l)) || '').replace(/^\s*E2E_ONLY: /, '').trim();
    const dl = +((L.find((l) => /^\s*E2E_JOB_DEADLINE: /.test(l)) || '').replace(/^\s*E2E_JOB_DEADLINE: /, '').trim()) || null;
    const keep = L.filter((l) => /^FLOW \S+ |^FLAKY \S+:|retry not started|time is up|ran into the e2e job's end|^E2E_TIMINGS|The job running on runner|exceeded the maximum execution time|##\[error\]/.test(l)).map((l) => l.slice(0, 400));
    out[t.id] = { run: t.k, name: t.name, c: t.c, cr: t.cr, s: t.s, e: t.e, only: only ? only.split(',') : [], deadline: dl, lines: keep };
  } catch (e) { console.error(t.id, String(e.message).slice(0, 120)); } } }
await Promise.all(Array.from({ length: 8 }, worker));
writeFileSync(outF, JSON.stringify(out)); console.log('jobs', Object.keys(out).length);
