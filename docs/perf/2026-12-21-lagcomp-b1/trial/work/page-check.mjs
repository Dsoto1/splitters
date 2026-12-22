// The start page's own logic, quickly: the real start.mjs and drill.js with a stand-in for the game, so no match starts.
//   node work/page-check.mjs   (after a pack: it takes kit.json and the icon from kit/)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(`${process.env.REPO ?? '/home/user/wt-sceneret'}/package.json`)('playwright');
const HERE = path.resolve(import.meta.dirname, '..');
const KIT = path.join(HERE, 'tmp', 'page kit');
const PORT = 5800, HOME = `http://127.0.0.1:${PORT}`, LABEL = { today: 'Today', b1: 'B1' };
const TITLE = { A: 'A: accuracy', B: 'B: hits after cover' };
const TODO = { A: 'A: accuracy. Shoot at the body as you see it, not ahead of it, all along the run.', B: 'B: hits after cover. Shoot only as the runner reaches the white truck, right up to the moment it disappears.' };
const CARD = { A: 'A: accuracy. Shoot all along the run.', B: TODO.B };
let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== '' ? ` (${more})` : ''}`); };

fs.rmSync(KIT, { recursive: true, force: true });
// (The stand-in: a page that asks for nothing, and the revision in its code, where start.mjs looks for it.)
for (const [b, sha] of [['today', '3dcd041de7'], ['b1', 'b29237fb81']]) {
  fs.mkdirSync(path.join(KIT, b, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(KIT, b, 'index.html'), '<!doctype html><html><head><!-- a comment with <script> in it --><title>x</title><script>window.first=1</script></head><body></body></html>\n');
  fs.writeFileSync(path.join(KIT, b, 'assets', `index-${b}.js`), `const v="${sha}";\n`);
}
fs.mkdirSync(path.join(KIT, 'common'));
fs.copyFileSync(path.join(HERE, 'src', 'start.mjs'), path.join(KIT, 'start.mjs'));
fs.copyFileSync(path.join(HERE, 'drill.js'), path.join(KIT, 'drill.js'));
// (The packed kit's own facts: its match, its revisions; and the game's icon, which a browser asks for by itself.)
fs.copyFileSync(path.join(HERE, 'kit', 'kit.json'), path.join(KIT, 'kit.json'));
fs.copyFileSync(path.join(HERE, 'kit', 'common', 'favicon.ico'), path.join(KIT, 'common', 'favicon.ico'));
const kit = JSON.parse(fs.readFileSync(path.join(KIT, 'kit.json'), 'utf8'));
const SHA = { today: kit.today.slice(0, 10), b1: kit.b1.slice(0, 10) };
const start = () => new Promise((ok, no) => {
  const p = spawn('node', ['start.mjs', '--port', String(PORT)], { cwd: KIT });
  p.said = '';
  p.over = new Promise((r) => p.on('exit', r));
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { p.said += d; if (/Ctrl\+C here/.test(p.said)) ok(p); });
  p.over.then(() => no(new Error(`the kit ended: ${p.said}`)));
});
let kitUp = await start();
/** A result as the drill sends it, its numbers its own so that a mix-up shows. */
const result = (build, fps, shooter, k = 1) => ({ build, sha: SHA[build], shooter, runner: 'self', fps, fpsMeasured: fps - 0.1 * k, fired: 60, hit: 20 + k, onBody: 30 + k, onBodyHit: 10 + k, firedAfterCover: 20 + k, afterCover: k, pairedToday: 10 + k, pairedB1: 40 + k, pairedAfterCoverToday: k, pairedAfterCoverB1: 60 - k, unlike: 0, lost: 0, stampOff: 0, rounds: [] });
const row = (block, r) => (block === 'A' ? [`${Math.round((100 * r.onBodyHit) / r.onBody)}% ${r.onBodyHit} of ${r.onBody}`, r.pairedToday, r.pairedB1] : [`${r.afterCover} of ${r.firedAfterCover}`, r.pairedAfterCoverToday, r.pairedAfterCoverB1]).concat(r.fired, r.fpsMeasured.toFixed(1)).map(String).join(' | ');
const NONE = '– | – | – | – | –';
const post = (block, build, r) => fetch(`${HOME}${block ? `/${block}` : ''}/result`, { method: 'POST', headers: { 'content-type': 'text/plain', origin: `http://127.0.0.1:${PORT + (build === 'today' ? 1 : 2)}` }, body: JSON.stringify(r) }).then((x) => x.status);
const onDisk = () => fs.readFileSync(path.join(KIT, 'results.json'), 'utf8');

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
const context = await browser.newContext({ viewport: { width: 1440, height: 760 } });
const errors = [], questions = [], away = [];
/** Stopped and started again. The start page asks for its numbers every 3 seconds, so it may be refused in between, and only then. */
const restart = async (meanwhile = () => {}) => {
  const from = Date.now();
  kitUp.kill('SIGINT');
  await kitUp.over;
  meanwhile();
  kitUp = await start();
  away.push([from, Date.now() + 500]);
};
const inBetween = (e) => /ERR_CONNECTION_REFUSED/.test(e.text) && e.text.endsWith(` ${HOME}/results`) && away.some(([a, b]) => e.at >= a && e.at <= b);
let yes = true;
const hear = (p) => { p.on('pageerror', (e) => errors.push({ at: Date.now(), text: e.message })); p.on('console', (m) => m.type() === 'error' && errors.push({ at: Date.now(), text: `${m.text()} ${m.location().url}` })); p.on('dialog', (d) => { questions.push(d.message()); return yes ? d.accept() : d.dismiss(); }); };
const page = await context.newPage();
hear(page);
const picked = (p = page) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.set input:checked')].map((i) => [i.name, i.value])));
const pick = (name, value, p = page) => p.click(`.set label:has(input[name="${name}"][value="${value}"])`);
/** Both tables as they stand: "A-today-30-1" → its cells as text. */
const tables = async (p = page) => {
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.waitForTimeout(150);
  return p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.sheets tbody tr')].map((tr) => [tr.id, [...tr.querySelectorAll('td')].map((td) => td.textContent).join(' | ')])));
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
try {
  await page.goto(`${HOME}/`);
  await page.waitForSelector('#A-today-30-1');
  // ---- the choice
  const first = await picked();
  check(first.compare === 'A' && same(Object.keys(first), ['compare', 'shooter', 'fps', 'gfx']) && (await page.textContent('#todo')) === TODO.A, 'A is the first choice and chosen at the start, with its one sentence', JSON.stringify(first));
  const empty = await tables();
  const names = ['A', 'B'].flatMap((x) => [30, 60].flatMap((f) => [1, 2].flatMap((s) => ['today', 'b1'].map((b) => `${x}-${b}-${f}-${s}`))));
  check(same(Object.keys(empty), names) && Object.values(empty).every((t) => t === NONE), 'two tables of eight rows each, Today beside B1, and nothing in them');
  // (As a person finds a row: the table's name, the frame rate and player of its pair of rows, its build.)
  const found = await page.evaluate(() => [...document.querySelectorAll('.sheets table')].flatMap((t) => [...t.tBodies].flatMap((b) => {
    const [fps, who] = [...b.rows[0].cells].map((c) => c.textContent);
    return [...b.rows].map((tr) => `${tr.id} = ${t.caption.textContent}, ${fps}, ${who}, ${tr.querySelector('th.build').textContent}`);
  })));
  check(same(found, names.map((n) => { const [x, b, f, s] = n.split('-'); return `${n} = ${TITLE[x]}, ${f}, Player ${s}, ${LABEL[b]}`; })), 'every row stands under its own table\'s name, frame rate, player and build', found[13]);
  const links = () => page.evaluate(() => ['today', 'b1'].map((b) => new URL(document.getElementById(`go-${b}`).href)).map((u) => `${u.port} ${u.searchParams.get('compare')} ${u.searchParams.get('shooter')} ${u.searchParams.get('fps')} ${u.searchParams.get('gfx')}`));
  check(same(await links(), [`${PORT + 1} A 1 60 medium`, `${PORT + 2} A 1 60 medium`]), 'both buttons carry it');
  await pick('compare', 'B');
  check((await page.textContent('#todo')) === TODO.B && same(await links(), [`${PORT + 1} B 1 60 medium`, `${PORT + 2} B 1 60 medium`]), 'B chosen: its sentence, and both buttons carry B');
  await page.reload();
  const second = await context.newPage();
  hear(second);
  await second.goto(`${HOME}/`);
  check((await picked()).compare === 'B' && (await picked(second)).compare === 'B' && (await second.textContent('#todo')) === TODO.B, 'it is kept after a reload and in a second start page');
  await pick('compare', 'A', second);
  await page.waitForTimeout(200);
  check((await picked()).compare === 'A' && (await page.textContent('#todo')) === TODO.A, 'chosen in one, it is chosen in the other, sentence and all');
  await second.close();

  // ---- a run from the buttons: the card, the result, the way back, the other build
  const want = Object.fromEntries(names.map((n) => [n, NONE]));
  let k = 0, tab = null;
  for (const [block, build, fps, shooter] of [['A', 'today', 60, 1], ['A', 'b1', 60, 1], ['B', 'today', 30, 2], ['B', 'b1', 30, 2]]) {
    const what = `${block}, ${LABEL[build]}`;
    const from = tab ?? page; // (The run's tab, once it has come back to the start page, is as good a start page as the first.)
    const had = await picked(from);
    if (had.compare !== block) for (const [n, v] of [['compare', block], ['fps', fps], ['shooter', shooter]]) await pick(n, v, from);
    else check(tab && had.fps === String(fps) && had.shooter === String(shooter) || !tab, `${what}: the choices are still as they were for the other build`, JSON.stringify(had));
    const opened = tab ? null : context.waitForEvent('page');
    await from.click(`#go-${build}`);
    if (!tab) hear((tab = await opened));
    await tab.waitForSelector('#drill-card #trial-todo');
    const seen = await tab.evaluate(() => ({ url: location.href, trial: window.__trialBuild, parts: [...document.getElementById('drill-card').children].map((x) => `${x.tagName} ${x.textContent}`) }));
    check(new URL(seen.url).port === String(PORT + (build === 'today' ? 1 : 2)) && same(seen.trial, { name: build, sha: SHA[build], home: `${HOME}/${block}` }), `${what}: the build's page knows its name and that the run is for ${block}`, seen.trial.home);
    check(seen.parts.length === 3 && /Getting ready…$/.test(seen.parts[0]) && seen.parts[1] === `DIV ${CARD[block]}` && seen.parts[2] === 'A Back to the start page', `${what}: the drill's card says what to do, between its own text and its link`, seen.parts[1]);
    k++;
    const r = result(build, fps, shooter, k);
    const said = await tab.evaluate((r) => fetch(`${window.__trialBuild.home}/result`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(r) }).then((x) => x.status, (e) => e.message), r);
    want[`${block}-${build}-${fps}-${shooter}`] = row(block, r);
    check(said === 200 && same(await tables(), want) && JSON.parse(onDisk()).runs.at(-1).block === block, `${what}: its result is kept with the letter ${block} and shows in ${block}'s table, in its row and nowhere else`, want[`${block}-${build}-${fps}-${shooter}`]);
    await tab.click('#drill-card a');
    await tab.waitForSelector('#go-today');
    const now = await picked(tab);
    check(tab.url() === `${HOME}/` && now.compare === block && now.fps === String(fps) && now.shooter === String(shooter) && same(await tables(tab), want), `${what}: the card's link leads to the start page, choices and tables as they were`, tab.url());
  }
  check(context.pages().length === 2, 'all in one tab beside the first start page', `${context.pages().length} tabs`);
  await tab.close();

  // ---- every setting for both, each in its own row
  await restart(() => fs.rmSync(path.join(KIT, 'results.json')));
  for (const n of names) want[n] = NONE;
  let all = true;
  const runs = [];
  for (const [i, n] of names.entries()) {
    const [block, build, fps, shooter] = [n[0], ...n.slice(2).split('-')];
    const r = result(build, Number(fps), Number(shooter), i + 1);
    runs.push([n, r]);
    all &&= (await post(block, build, r)) === 200;
    want[n] = row(block, r);
  }
  check(all && same(await tables(), want), 'sixteen different results, for A and B at every setting: each in its own row');
  // ---- take out the last run: it names the letter
  const words = (n, r) => `${n[0]}, ${LABEL[r.build]}, ${r.fps} frames a second, Player ${r.shooter} shooting, ${r.fired} shots`;
  const [lastName, lastRun] = runs.at(-1), had = onDisk();
  questions.length = 0;
  yes = false;
  await page.click('#take-out');
  check(questions.length === 1 && questions[0].startsWith(`Take out the last run? It is ${words(lastName, lastRun)}, saved at `) && onDisk() === had && same(await tables(), want), '"Take out the last run" names it with its letter, and a no changes nothing', questions[0]);
  yes = true;
  await page.click('#take-out');
  await page.waitForFunction((t) => document.getElementById('said').textContent === t, `Taken out: ${words(lastName, lastRun)}.`, { timeout: 5000 });
  want[lastName] = NONE;
  check(same(await tables(), want) && JSON.parse(onDisk()).runs.length === 15 && kitUp.said.includes(`Taken out: ${words(lastName, lastRun)}.`), 'a yes: gone from B\'s table, A\'s as it was, and said on the page and in Terminal');
  // Another run for the same setting but the other letter must not count towards it.
  const again = result('b1', 60, 2, 9);
  await post('A', 'b1', again);
  const [, before] = runs.find(([n]) => n === 'A-b1-60-2');
  const sum = Object.fromEntries(Object.entries(before).map(([key, v]) => [key, typeof v === 'number' && !['fps', 'shooter'].includes(key) ? v + again[key] : v]));
  sum.fpsMeasured = 0;
  want['A-b1-60-2'] = row('A', sum).replace(/ \| [^|]+$/, ` | ${[before.fpsMeasured, again.fpsMeasured].sort((a, b) => a - b).map((x) => x.toFixed(1)).join('–')}`);
  check(same(await tables(), want), 'a second run for A is added to the first of A, and B\'s empty row stays empty', want['A-b1-60-2']);
  await restart();
  await page.reload();
  await page.waitForSelector('#A-today-30-1');
  check(same(await tables(), want), 'stopped and started again: both tables as they were');

  // ---- results from before the choice, and one with a second person running
  const old = { at: '2026-12-22T19:00:00.000Z', ...result('today', 60, 1, 5) }, hand = { at: '2026-12-22T19:01:00.000Z', ...result('b1', 60, 1, 6), runner: 'hand', block: 'A' };
  fs.writeFileSync(path.join(KIT, 'results.json'), JSON.stringify({ runs: [old, hand, { ...old, unlike: 1, block: 'B' }, old] }));
  for (const n of names) want[n] = NONE;
  want['B-today-60-1'] = row('B', old);
  const now = await tables();
  questions.length = 0;
  yes = false;
  await page.click('#take-out');
  yes = true;
  check(same(now, want) && (await page.textContent('#apart')) === 'Kept in results.json, not in the tables: 1 run with a second person running, 2 runs opened without A or B.' && questions[0].startsWith('Take out the last run? It is Today, 60 frames a second, Player 1 shooting, 60 shots, saved at '), 'results without a letter don\'t disturb the page: kept, counted in one line, in neither table', await page.textContent('#apart'));
  check(/rely on these numbers: B, Today at 60 frames a second with Player 1 shooting \(1 shots judged differently/.test(await page.textContent('#warn')), 'the drill\'s own checks: the warning names the letter too', await page.textContent('#warn'));
  // An address with no letter, or another one: no line on the card, and the result goes to neither.
  for (const more of ['', '&compare=C', '&compare=toString']) {
    const t = await context.newPage();
    hear(t);
    await t.goto(`http://127.0.0.1:${PORT + 1}/?${kit.match}&shooter=1&fps=60&gfx=low${more}`);
    await t.waitForSelector('#drill-card');
    await t.waitForTimeout(600);
    const got = await t.evaluate(() => [window.__trialBuild.home, document.getElementById('drill-card').children.length]);
    check(same(got, [HOME, 2]), `opened by hand with "${more}": the drill's card as it is, the result for neither`, got.join(', '));
    await t.close();
  }
  const real = errors.filter((e) => !inBetween(e));
  check(!real.length, 'no error in any page\'s console', real.map((e) => e.text).join(' | '));
} finally {
  await browser.close();
  kitUp.kill('SIGINT');
  await kitUp.over;
  fs.rmSync(KIT, { recursive: true, force: true });
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
