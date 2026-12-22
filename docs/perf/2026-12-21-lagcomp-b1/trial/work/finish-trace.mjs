// A trace stopped before its last steps, finished by hand: finish-trace.mjs <partial trace.json> <its tmp folder> <out.json> [port] [draft]
// Takes the runs it had saved, the browser's network log so far and missing.log; `draft` marks what must not be packed for good.
import fs from 'node:fs';
import path from 'node:path';
import { readNetlog, sorted } from '../netlog.mjs';
const [from, tmp, out, port = '5400', draft] = process.argv.slice(2);
const PORT = Number(port);
const t = JSON.parse(fs.readFileSync(from, 'utf8'));
const log0 = readNetlog(path.join(tmp, 'netlog.json'));
const net = sorted(log0, PORT);
const log = path.join(tmp, 'missing.log');
const missing = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : [];
delete t.unfinished;
Object.assign(t, { missing, netlog: net, stopped: 'before its last steps; finished with work/finish-trace.mjs', ...(draft ? { draft: true } : {}) });
fs.writeFileSync(out, JSON.stringify(t, null, 1));
console.log(`${t.runs.length} runs: ${t.runs.map((r) => `${r.build} ${r.gfx}${r.drill ? ` drill ${r.drill}` : ' everything'}`).join(', ')}`);
console.log(`network log: ${log0.requests} requests; paths: today ${net.today.length}, b1 ${net.b1.length}, start page ${net.start.length}; anywhere else ${net.elsewhere.length} ${net.elsewhere.join(' ')}; by the browser itself: ${net.browserOwn.join(' ')}`);
console.log(`missing from the full builds: ${[...new Set(missing.map((l) => l.split(' ')[2]))].join(' ') || 'nothing'}`);
