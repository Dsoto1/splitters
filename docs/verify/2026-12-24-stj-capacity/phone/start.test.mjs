// What start.mjs does without a phone: the order of the copies, a phone that loses its page, a copy that never loads, a tablet, a computer
// that stops in the middle. A made-up game of two files stands in.   node --test start.test.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
function kit() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-kit-'));
  made.push(dir);
  fs.cpSync(path.join(HERE, 'kit'), dir, { recursive: true });
  fs.mkdirSync(path.join(dir, 'files/game/assets'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'files/maps'));
  fs.writeFileSync(path.join(dir, 'files/game/index.html'), '<!doctype html><!-- <script> in a comment --><title>x</title><script type="module" src="/assets/a.js"></script>');
  fs.writeFileSync(path.join(dir, 'files/game/assets/a.js'), '1');
  for (const id of ['old', 'new']) fs.writeFileSync(path.join(dir, `files/maps/${id}.js`), `// ${id}`);
  const place = (name) => ({ name, eye: [0, 1, 0], target: [1, 1, 0] });
  fs.writeFileSync(path.join(dir, 'files/kit.json'), JSON.stringify({ commit: 'abc', made: 'now', map: 'm', chunk: 'assets/m-12345678.js', places: [place('one'), place('two')], rows: [{ id: 'old', label: 'Old', file: 'maps/old.js' }, { id: 'new', label: 'New', file: 'maps/new.js', query: 'perfoff=x' }] }));
  return dir;
}
async function start(dir) {
  const child = spawn(process.execPath, [path.join(dir, 'start.mjs'), '--port', '5600'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let said = '';
  child.stdout.on('data', (d) => (said += d));
  for (let i = 0; i < 100 && !/http:\/\/\S+/.test(said); i++) await new Promise((ok) => setTimeout(ok, 50));
  const at = `http://127.0.0.1:${/http:\/\/[\d.]+:(\d+)/.exec(said)[1]}`;
  const post = async (name, body, headers = {}) => { const r = await fetch(`${at}/-/${name}`, { method: 'POST', headers, body: JSON.stringify(body) }); return r.ok ? r.json() : r.status; };
  return { at, post, get: (p) => fetch(at + p), said: () => said, stop: () => new Promise((ok) => { child.on('exit', ok); child.kill('SIGINT'); }), results: () => JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8')) };
}
const phone = { agent: 'a phone' };
const MS = { old: 10, new: 12 };
/** The phone's side of one step: opens the page, loads, measures from where the step says, up to `most` places. */
async function play(s, step, { level = 'low', most = 9, end = true } = {}) {
  const html = await (await s.get(step.address)).text();
  const facts = JSON.parse(/window\.PHONE = (.*?);<\/script>/.exec(html)[1]);
  assert.ok(html.indexOf('window.PHONE') < html.indexOf('src="/assets/a.js"') && html.indexOf('window.PHONE') > html.indexOf('in a comment'));
  assert.equal(await (await s.get('/assets/m-12345678.js')).text(), `// ${facts.copy}`);
  await s.post('loaded', { step: step.i, copy: facts.copy, load: { shown: 5, playing: 6 }, game: { level, drawn: [100, 50] } });
  for (let k = facts.from; k < Math.min(facts.places.length, facts.from + most); k++) await s.post('place', { step: step.i, copy: facts.copy, place: { k, ms: MS[facts.copy] + k, js: 2, draws: 100, tris: 1e6 } });
  return end ? s.post('next', { step: step.i, ended: 'done' }) : facts;
}

test('each copy once, then again the other way round; the table; one file', async () => {
  const dir = kit();
  const s = await start(dir);
  let { step } = await s.post('run', { phone });
  const seen = [];
  let last;
  while (step) { seen.push(`${step.label} ${step.round} ${step.address.includes('&perfoff=x')}`); last = await play(s, step); step = last.step; }
  assert.deepEqual(seen, ['Old 1 false', 'New 1 true', 'New 2 true', 'Old 2 false']);
  const [t] = last.table;
  assert.equal(t.rows[0].ms, 10.5);
  assert.equal(t.rows[1].ms, 12.5);
  assert.equal(t.rows[1].worst.place, 'two');
  assert.deepEqual(t.rows[0].load, [5, 5]);
  await s.stop();
  const r = s.results().runs;
  assert.equal(r.length, 1);
  assert.ok(r[0].ended && r[0].steps.every((x) => x.state === 'done'));
  assert.match(s.said(), /New\s+12\.5\s+\+19 %/);
  assert.equal(JSON.stringify(s.results()).includes(os.tmpdir()), false);
});

test('a page that comes back goes on where it was; after three lost starts the copy is left out, its other round gets one', async () => {
  const s = await start(kit());
  let { step } = await s.post('run', { phone });
  await play(s, step, { most: 1, end: false });
  ({ step } = await s.post('run', { phone, again: true }));
  assert.deepEqual([step.i, step.from], [0, 1]);
  ({ step } = await play(s, step));
  assert.equal(step.i, 1);
  for (const i of [1, 1, 2]) { await s.get(step.address); ({ step } = await s.post('run', { phone, again: true })); assert.equal(step.i, i); }
  await s.get(step.address);
  let table;
  ({ step } = await s.post('next', { step: 2, ended: 'failed', why: 'no' }));
  assert.equal(step.i, 3);
  ({ step, table } = await play(s, step));
  assert.equal(step, null);
  assert.equal(table[0].places, 2);
  assert.equal(table[0].rows[0].ms, 10.5);
  assert.equal(table[0].rows[1].ms, undefined);
  assert.equal(table[0].rows[1].lost, 4);
  assert.match(s.said(), /New\s+not measured/);
  // Loaded again after the end: the table, not a new run.
  assert.equal((await s.post('run', { phone, again: true })).table[0].places, 2);
  await s.stop();
  assert.equal(s.results().runs.length, 1);
});

test('a tablet starts on Medium: Low follows in rounds of its own', async () => {
  const s = await start(kit());
  let { step, table } = await s.post('run', { phone });
  let n = 0;
  while (step) { ({ step, table } = await play(s, step, { level: 'medium' })); n++; }
  assert.equal(n, 8);
  assert.deepEqual(table.map((t) => t.level), ['Medium', 'Low']);
  await s.stop();
});

test('stopped in the middle and started again: the same run goes on', async () => {
  const dir = kit();
  let s = await start(dir);
  const { step } = await s.post('run', { phone });
  await play(s, step);
  await s.stop();
  s = await start(dir);
  const again = await s.post('run', { phone, again: true });
  assert.equal(again.step.i, 1);
  await s.stop();
  assert.equal(s.results().runs.length, 1);
});

test('nothing outside its folders, nothing from another site', async () => {
  const s = await start(kit());
  assert.equal((await s.get('/%2e%2e/%2e%2e/start.mjs')).status, 404);
  assert.equal((await s.get('/..%2f..%2fstart.mjs')).status, 404);
  assert.equal(await s.post('run', { phone }, { Origin: 'http://elsewhere.example' }), 403);
  assert.equal(await s.post('place', { step: 0 }), 409);
  const r = await s.get('/');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(await r.text(), /window\.KIT = \{"rows":\["Old","New"\],"places":2/);
  await s.stop();
});
