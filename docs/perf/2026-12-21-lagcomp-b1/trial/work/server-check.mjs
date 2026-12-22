// The start script's answers, without a browser: node server-check.mjs <kit folder>. Two copies run from one folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const KIT = path.resolve(process.argv[2]);
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== '' ? ` (${more})` : ''}`); };
const start = (...more) => new Promise((ok) => { const p = spawn('node', ['start.mjs', ...more], { cwd: KIT, env: { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin` } }); p.said = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { p.said += d; if (/Ctrl\+C here/.test(p.said)) ok(p); }); p.over = new Promise((r) => p.on('exit', (c) => (ok(p), r(c)))); });
const good = { build: 'today', sha: '3dcd041de7', shooter: 1, runner: 'self', fps: 60, fpsMeasured: 59.4, fired: 60, hit: 35, onBody: 40, onBodyHit: 31, firedAfterCover: 9, afterCover: 2, pairedToday: 31, pairedB1: 36, pairedAfterCoverToday: 2, pairedAfterCoverB1: 5, unlike: 0, stampOff: 0, lost: 0, rounds: Array.from({ length: 60 }, (_, i) => ({ tick: i })) };
const send = (body, { home = 5600, from = 1, block = 'A', origin = `http://127.0.0.1:${home + from}` } = {}) => fetch(`http://127.0.0.1:${home}${block && `/${block}`}/result`, { method: 'POST', headers: { 'content-type': 'text/plain', ...(origin ? { origin } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) }).then(async (r) => ({ code: r.status, cors: r.headers.get('access-control-allow-origin'), text: await r.text() }));
const cell = async (home, build = 'today', fps = 60, shooter = 1, block = 'A') => (await (await fetch(`http://127.0.0.1:${home}/results`)).json()).cells.find((c) => c.block === block && c.build === build && c.fps === fps && c.shooter === shooter);
const a = await start('--port', '5600');
const b = await start('--port', '5700');
try {
  let r = await send(good);
  check(r.code === 200 && r.cors === 'http://127.0.0.1:5601' && JSON.parse(r.text).ok, 'a good result, text/plain, is kept and the page may read the answer');
  r = await send({ ...good, build: 'b1', sha: 'b29237fb81' }, { home: 5700, from: 2 });
  check(r.code === 200, 'one through the second copy of the kit');
  r = await send(good);
  const [one, two] = [await cell(5600), await cell(5700)];
  const both = JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs.length;
  check(both === 3 && one.runs === 2 && one.fired === 120 && JSON.stringify(one) === JSON.stringify(two) && (await cell(5600, 'b1')).runs === 1, 'two copies running from one folder keep each other\'s results', `${both} runs in the file`);
  {
    // A and B apart: the same run sent for B, and one sent for neither.
    const was = JSON.stringify(await cell(5600));
    const b2 = await send(good, { block: 'B' }), none = await send(good, { block: '' });
    const now = await (await fetch('http://127.0.0.1:5600/results')).json();
    const inB = await cell(5600, 'today', 60, 1, 'B');
    check(b2.code === 200 && inB.runs === 1 && inB.fired === 60 && JSON.stringify(await cell(5600)) === was, 'a run for B counts in B and leaves A as it was');
    check(none.code === 200 && now.noBlock === 1 && now.cells.length === 16 && now.cells.reduce((s, c) => s + c.runs, 0) === 4 && now.last.what === 'Today, 60 frames a second, Player 1 shooting, 60 shots', 'one sent for neither is kept and named, and is in no table', now.last.what);
    const kept = JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs.map((x) => x.block ?? '-').join('');
    check(kept === 'AAAB-', 'the letter stays with each run in results.json', kept);
    const elsewhere = await Promise.all(['/A/', '/B/', '/A/results', '/C/', '/A'].map((p) => fetch(`http://127.0.0.1:5600${p}`, { redirect: 'manual' }).then((x) => `${x.status}${x.headers.get('location') ? ` to ${x.headers.get('location')}` : ''}`)));
    check(elsewhere.join() === '302 to http://127.0.0.1:5600/,302 to http://127.0.0.1:5600/,302 to http://127.0.0.1:5600/,404,404', 'the card\'s link (/A/ or /B/) leads to the start page', elsewhere.join(', '));
    const odd = await send(good, { block: 'C' });
    check(odd.code === 405 && JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs.length === 5, 'another letter is no address for a result', `${odd.code} ${odd.text.trim()}`);
    // (Those two out again: what follows counts A's.)
    fs.writeFileSync(path.join(KIT, 'results.json'), JSON.stringify({ runs: JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs.slice(0, 3) }));
  }
  const refused = async (what, body, want, opt) => { const x = await send(body, opt); check(x.code === 400 && x.cors === `http://127.0.0.1:${(opt?.home ?? 5600) + (opt?.from ?? 1)}` && x.text.trim() === want, `${what}: refused with the reason, readable by the page`, x.text.trim()); };
  await refused('the other build\'s name', { ...good, build: 'b1' }, 'build must be "today" from http://127.0.0.1:5601.');
  await refused('another revision', { ...good, sha: 'b29237fb81' }, 'sha must be 3dcd041de7.');
  await refused('no stampOff', { ...good, stampOff: undefined }, 'stampOff must be a whole number, 0 or more.');
  await refused('more hits than shots', { ...good, hit: 61 }, 'hit is more than fired.');
  await refused('not JSON', 'hello', 'it is not JSON, or too long.');
  await refused('9 MB', JSON.stringify({ ...good, more: 'x'.repeat(9 << 20) }), 'it is not JSON, or too long.');
  r = await send(good, { origin: 'http://127.0.0.1:5600' });
  const s = await send(good, { origin: null }), t = await send(good, { origin: 'https://example.com' });
  check([r, s, t].every((x) => x.code === 403 && !x.cors), 'from any other page or program: 403, and no page may read it', r.text.trim());
  r = await send({ ...good, runner: 'hand' });
  const all = await (await fetch('http://127.0.0.1:5600/results')).json();
  check(r.code === 200 && all.byHand === 1 && (await cell(5600)).runs === 2, 'a run with a second person is kept, not in the table');
  {
    // "Take out the last run": the newest one only, by its own time, from the start page only.
    const text = () => fs.readFileSync(path.join(KIT, 'results.json'), 'utf8');
    const takeOut = (at, { home = 5600, origin = `http://127.0.0.1:${home}` } = {}) => fetch(`http://127.0.0.1:${home}/take-out`, { method: 'POST', headers: { 'content-type': 'text/plain', ...(origin ? { origin } : {}) }, body: at }).then(async (x) => ({ code: x.status, text: (await x.text()).trim() }));
    const last = async (home = 5600) => (await (await fetch(`http://127.0.0.1:${home}/results`)).json()).last;
    const had = text(), l = await last();
    check(l.what === 'A, Today, 60 frames a second, Player 1 shooting, 60 shots, a second person running', 'the last run is named', l.what);
    const no = [await takeOut(l.at, { origin: 'http://127.0.0.1:5601' }), await takeOut(l.at, { origin: null }), await takeOut(JSON.parse(had).runs[0].at + 'x'), await takeOut('x'.repeat(200))];
    check(no.map((x) => x.code).join() === '403,403,409,409' && text() === had, 'another page, no page, another time, too long: nothing is taken out', no.map((x) => x.text).join(' | '));
    const yes = await takeOut(l.at, { home: 5700 });
    const [a, b] = [had, text()].map((t) => JSON.parse(t).runs.map((x) => JSON.stringify(x)));
    check(yes.code === 200 && a.length === b.length + 1 && b.every((x, i) => x === a[i]) && (await last()).at === JSON.parse(b.at(-1)).at && (await takeOut(l.at)).code === 409, 'the newest run goes, the others stay as they were, both copies agree, and a second try for the same run takes nothing');
    r = await send({ ...good, runner: 'hand' });
  }
  fs.mkdirSync(path.join(KIT, 'results.json.new'));
  r = await send(good);
  check(r.code === 500 && r.cors && /^results\.json could not be written \(EISDIR\)\.$/.test(r.text.trim()) && (await cell(5600)).runs === 2, 'results.json can\'t be written: the reason, and nothing half kept', r.text.trim());
  fs.rmdirSync(path.join(KIT, 'results.json.new'));
  r = await send({ ...good, rounds: Array.from({ length: 5000 }, (_, i) => ({ tick: i, sent: i, today: i, b1: i - 1, hitToday: '-', hitB1: 't', struck: '-', asSent: '-', onBody: false, side: 0.123, up: 1.234, gone: 0, moving: true, stamp: i })) });
  check(r.code === 200 && (await cell(5600)).runs === 3, 'a run of 5,000 shots is kept');
  r = await fetch('http://127.0.0.1:5600/clear', { method: 'POST', headers: { origin: 'http://127.0.0.1:5601' } });
  check(r.status === 403, 'a build\'s page can\'t clear the results');
  r = await fetch('http://127.0.0.1:5600/clear', { method: 'POST', headers: { origin: 'http://127.0.0.1:5600' } });
  check(r.status === 200 && (await cell(5700)).runs === 0, 'the start page clears them, for both copies');
  const page = await (await fetch('http://127.0.0.1:5601/?drill=1')).text(), forB = await (await fetch('http://127.0.0.1:5602/?drill=1&compare=B')).text();
  check(/window\.__trialBuild = \{"name":"b1","sha":"b29237fb81","home":"http:\/\/127\.0\.0\.1:5600\/B"\}/.test(forB) && forB.includes('"B: hits after cover. Shoot only as the runner reaches the white truck, right up to the moment it disappears."'), 'opened for B: the page sends its result to /B, and has the card\'s line');
  const at = (x) => page.indexOf(x);
  check(/window\.__trialBuild = \{"name":"today","sha":"3dcd041de7","home":"http:\/\/127\.0\.0\.1:5600"\}/.test(page) && at('window.__trialBuild') < at('<script src="/drill.js">') && at('<script src="/drill.js">') < at('type="module"'), 'the build\'s name, then the drill, then the game\'s own script');
  const home = await (await fetch('http://127.0.0.1:5600/')).text();
  const code = /<script>([\s\S]*)<\/script>/.exec(home)[1];
  new Function(code);
  check(true, 'the start page\'s script parses');
} finally {
  a.kill('SIGINT'); b.kill('SIGINT');
  check((await a.over) === 0 && (await b.over) === 0, 'both stop with Ctrl+C', a.said.trim().split('\n').at(-1).slice(0, 48));
}
fs.writeFileSync(path.join(KIT, 'results.json'), '{ broken');
const c = await start('--port', '5600');
check((await c.over) === 1 && /^results\.json can't be read/.test(c.said), 'a broken results.json: one sentence, and nothing starts', c.said.trim());
fs.rmSync(path.join(KIT, 'results.json'));
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
