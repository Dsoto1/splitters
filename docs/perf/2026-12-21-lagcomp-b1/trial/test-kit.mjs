#!/usr/bin/env node
/**
 * The finished kit, tried as its owner will: the zip unpacked into an empty folder, started with a bare environment,
 * and played in a browser that isn't driven as far as the page can tell. Kept outside the kit.
 *
 *   work/no-network.sh node test-kit.mjs --zip b1-evening.zip --shots <dir> [--node18 <a Node 18>] [--size 640x360] [--only b1-60-2] [--from b1-30-2] [--full 1]
 *
 * (`no-network.sh`: with no network at all but this machine's own 127.0.0.1.)
 *
 * The eight settings once each from the start page's own buttons (both builds, both seat orders, 30 and 60; each build once
 * at Medium, else Low), four of them for "A: accuracy" and four for "B: hits after cover", with a scripted hand (hand.mjs;
 * in B it shoots only at the truck) and, for each build and seat once, real mouse clicks. The first run is played to its
 * end, the others are ended with Backspace. What else has to be shown hangs on a run whose page is open anyway: a second
 * run after a reload, taken out again; one that can't be saved at first; what the start page turns away; the policy; aim
 * assist off, and on for comparison; the three ways back. Then a run left in the middle both ways, and what README.txt
 * promises of the start script. With `--node18` the kit is started with that Node and with this one by turns. `--full 1`:
 * the game without the drill as well (another gun, a death, a return, in both builds). `--only`: these runs alone
 * (build-fps-player, with commas) and the plain start and stop. `--from`: this run and everything after it.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { counted, drift, drillUp, mouse, shootTo, shots } from './hand.mjs';
import { readNetlog } from './netlog.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(`${process.env.REPO ?? '/home/user/wt-sceneret'}/package.json`)('playwright');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const ZIP = path.resolve(args.zip);
const SHOTS = path.resolve(args.shots);
const ONLY = args.only ? args.only.split(',').map((x) => x.split('-')).map(([b, fps, who]) => [b, Number(fps), Number(who)]) : null;
const FROM = args.from ?? null;
const [W, H] = (args.size ?? '640x360').split('x').map(Number);
const SHA = { today: '3dcd041de7', b1: 'b29237fb81' };
const LABEL = { today: 'Today', b1: 'B1' };
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(path.join(HERE, 'tmp'), { recursive: true });

const t0 = Date.now();
let bad = 0;
const at = () => `[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`;
const line = (word, what, more) => console.log(`${at()} ${word} ${what}${more ? ` (${more})` : ''}`);
const check = (ok, what, more = '') => {
  if (!ok) bad++;
  line(ok ? 'PASS' : 'FAIL', what, more);
  return ok;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------ an empty folder with a space in its name, the zip unpacked in it, a bare environment
const room = fs.mkdtempSync(path.join(HERE, 'tmp', 'B1 evening '));
execFileSync('unzip', ['-q', ZIP, '-d', room]);
const tops = fs.readdirSync(room);
check(tops.length === 1, 'the zip holds one folder', tops.join(', '));
const KIT = path.join(room, tops[0]);
console.log(`       ${KIT}: ${fs.readdirSync(KIT).join(', ')}`);
const ABSENT = JSON.parse(fs.readFileSync(path.join(KIT, 'kit.json'), 'utf8')).absent ?? [];
if (ABSENT.length) console.log(`       in neither full build, though the game asks: ${ABSENT.join(' ')}`);
const BARE = { PATH: `${path.dirname(process.execPath)}:/usr/bin:/bin` };
const running = new Set();
/** The Node the kit is started with: the one in PATH, or by turns that and the oldest one README.txt allows. */
const NODES = ['node', ...(args.node18 ? [path.resolve(args.node18)] : [])];
const versions = NODES.map((n) => execFileSync(n, ['--version'], { env: BARE }).toString().trim());
let nodeNow = 0;
/** Started again, with the other Node if there are two. */
const again = () => ((nodeNow = (nodeNow + 1) % NODES.length), start());
function start(...more) {
  const p = spawn(NODES[nodeNow], ['start.mjs', ...more], { cwd: KIT, env: BARE, stdio: ['ignore', 'pipe', 'pipe'] });
  running.add(p);
  p.said = '';
  p.stdout.on('data', (d) => (p.said += d));
  p.stderr.on('data', (d) => (p.said += d));
  p.over = new Promise((r) => p.on('exit', (code, signal) => (running.delete(p), r({ code, signal }))));
  p.up = new Promise((r) => {
    const look = () => (/Ctrl\+C here/.test(p.said) ? r(true) : p.exitCode !== null ? r(false) : setTimeout(look, 50));
    look();
  });
  return p;
}
const answers = (port, host = '127.0.0.1') => new Promise((r) => { const s = net.connect(port, host); s.on('connect', () => (s.destroy(), r(true))); s.on('error', () => r(false)); });
const open3 = async (from = 5200) => (await Promise.all([0, 1, 2].map((i) => answers(from + i)))).map(Number).join('');
process.on('exit', () => { for (const p of running) p.kill('SIGKILL'); });

check((await open3()) === '000', 'ports 5200 to 5202 are free before');
let kit = start();
check(await kit.up, 'node start.mjs starts with nothing but PATH in the environment', `Node ${versions[nodeNow]}, in ${path.basename(room)}/${tops[0]}`);
console.log(kit.said.trim().split('\n').map((l) => `       | ${l}`).join('\n'));
check((await open3()) === '111', 'all three ports answer');
const others = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
const outside = await new Promise((r) => { const s = net.connect({ port: 443, host: '1.1.1.1', timeout: 5000 }); s.on('connect', () => (s.destroy(), r('reached'))); s.on('timeout', () => (s.destroy(), r('no answer'))); s.on('error', (e) => r(e.code)); });
if (others.length) check(!(await Promise.all(others.map((h) => answers(5200, h)))).some(Boolean), "it doesn't answer on this machine's other addresses", others.join(', '));
else check(outside === 'ENETUNREACH', 'the network is off for this whole run: there is 127.0.0.1 and nothing else', `another address: ${outside}`);

const netlog = path.join(room, 'netlog.json');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  ignoreDefaultArgs: ['--enable-automation'],
  args: ['--disable-blink-features=AutomationControlled', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--log-net-log=${netlog}`],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const asked = new Set();
const errors = [];
/**
 * What the walk itself does to a page that makes it complain: complaints of that kind, while it does, are its own doing.
 * `causing(why, kind)` begins it and gives back what ends it. (A page as slow as these may say so a little later: a second.)
 */
const doings = [];
const causing = (why, kind) => { const d = { why, kind, from: Date.now(), to: Infinity, had: [] }; doings.push(d); return () => { d.to = Date.now() + 1000; }; };
/** With the kit stopped: its three addresses refuse, and a part of the game asked for just then can't be loaded. */
const STOPPED = ['while the walk had the kit stopped', /net::ERR_CONNECTION_REFUSED http:\/\/127\.0\.0\.1:520[0-2]\/|^Failed to fetch dynamically imported module: http:\/\/127\.0\.0\.1:520[12]\/|^Unable to preload CSS for \/assets\//];
const dialogs = [];
const questions = []; // (What the start page itself asked, word for word.)
let onDialog = (d) => d.accept();
const hear = (p, who) => {
  p.on('pageerror', (e) => errors.push({ at: Date.now(), who, text: e.message }));
  // (Not the files the full builds haven't got either: kit.json lists them.)
  p.on('console', (m) => m.type() === 'error' && !ABSENT.some((f) => m.location().url.endsWith(f)) && errors.push({ at: Date.now(), who, text: `${m.text()} ${m.location().url}` }));
  p.on('dialog', (d) => { dialogs.push(d.type()); if (d.type() === 'confirm') questions.push(d.message()); void onDialog(d); });
};
context.on('request', (r) => asked.add(r.url()));
const page = await context.newPage();
hear(page, 'start page');

const HOME = 'http://127.0.0.1:5200';
/** The tab whose start page is in use: the one it was opened in, or a run's own once its card's link led back. */
let home = page;
const picked = (tab = home) => tab.$$eval('.set input:checked', (i) => Object.fromEntries(i.map((x) => [x.name, x.value])));
/** Both tables: "A-today-30-1" → the texts of that row's numbers. */
const table = (tab = home) => tab.evaluate(() => Object.fromEntries([...document.querySelectorAll('.sheets tbody tr')].map((tr) => [tr.id, [...tr.querySelectorAll('td')].map((td) => td.textContent)])));
/** The rows as a person finds them: under which table's name, frame rate, player and build each stands. */
const found = (tab = home) => tab.evaluate(() => [...document.querySelectorAll('.sheets table')].flatMap((t) => [...t.tBodies].flatMap((b) => {
  const [fps, who] = [...b.rows[0].cells].map((c) => c.textContent);
  return [...b.rows].map((tr) => `${tr.id} = ${t.caption.textContent}, ${fps}, ${who}, ${tr.querySelector('th.build').textContent}`);
})));
/** Each build's own lists of portraits and weapon icons, as its code has them: "<file>?v=<the picture's own number>". */
const listed = Object.fromEntries(Object.keys(SHA).map((name) => [name, new Set([name, 'common'].flatMap((d) => {
  const dir = path.join(KIT, d, 'assets');
  return fs.readdirSync(dir).filter((f) => f.endsWith('.js')).flatMap((f) => fs.readFileSync(path.join(dir, f), 'utf8').match(/[\w.-]+\.webp\?v=[0-9a-f]{10}/g) ?? []);
}))]));
/** Every file asked for with ?v= must carry the build's own number; a portrait (or weapon icon) the one that build's list names. */
function numbers(name, urls) {
  const all = [...new Set(urls)].map((u) => new URL(u)).filter((u) => u.searchParams.has('v'));
  const own = all.filter((u) => /^\/(portraits|weapon-icons)\//.test(u.pathname));
  const wrong = all.filter((u) => (own.includes(u) ? !listed[name].has(`${u.pathname.split('/').pop()}?v=${u.searchParams.get('v')}`) : u.searchParams.get('v') !== SHA[name]));
  return { ok: !wrong.length && all.length > own.length, said: `${all.length - own.length} files with ${SHA[name]}; by the build's own list: ${own.map((u) => u.pathname.slice(1) + u.search).join(' ') || 'none'}${wrong.length ? `; WRONG: ${wrong.slice(0, 5).map((u) => u.pathname + u.search).join(' ')}` : ''}` };
}
const inWords = (d) => `turned by at most ${d.most?.toFixed(3)} degrees in ${d.tried} tries; the seats' own settings: ${d.set.join(', ')}${d.rule ? `, the match's rule: ${d.rule}` : ''}`;
const TITLE = { A: 'A: accuracy', B: 'B: hits after cover' };
/** What the page says to do for the one chosen, and the card in the run. */
const TODO = { A: 'A: accuracy. Shoot at the body as you see it, not ahead of it, all along the run.', B: 'B: hits after cover. Shoot only as the runner reaches the white truck, right up to the moment it disappears.' };
const CARD = { A: 'A: accuracy. Shoot all along the run.', B: TODO.B };
/** What to expect of B, in the same words on the start page and in README.txt. */
const EXPECT = 'because each pass leaves time for only one or two shots. Expect only a few hits after cover in a run: about 6 of 60 shots in our own trial. That is too few to compare Today with B1 by that number. Look at "Same shots", and at how it felt.';
const plain = (s) => s.replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
const rowOf = (block, name, fps, shooter) => `${block}-${name}-${fps}-${shooter}`;
/** What that table's row must say of these results. */
const row = (block, results) => {
  const sum = (k) => results.reduce((s, r) => s + r[k], 0);
  const [a, b] = [Math.min, Math.max].map((f) => f(...results.map((r) => r.fpsMeasured)).toFixed(1));
  const own = block === 'A' ? [`${sum('onBody') ? `${Math.round((100 * sum('onBodyHit')) / sum('onBody'))}%` : '–'} ${sum('onBodyHit')} of ${sum('onBody')}`, sum('pairedToday'), sum('pairedB1')] : [`${sum('afterCover')} of ${sum('firedAfterCover')}`, sum('pairedAfterCoverToday'), sum('pairedAfterCoverB1')];
  return [...own, sum('fired'), a === b ? a : `${a}–${b}`].map(String);
};
const kept = {};
/** The result shows in its row, and the other rows say what they said before. */
const inTable = async (block, name, fps, shooter, what) => {
  await home.bringToFront();
  const cell = rowOf(block, name, fps, shooter);
  const want = JSON.stringify(Object.fromEntries(Object.keys(await table()).map((k) => [k, kept[k]?.length ? row(k[0], kept[k]) : ['–', '–', '–', '–', '–']])));
  const until = Date.now() + 10000;
  let got;
  do got = JSON.stringify(await table());
  while (got !== want && Date.now() < until && (await sleep(300), true));
  check(got === want, `${what}, in "${TITLE[block]}" and nowhere else`, got === want ? JSON.parse(got)[cell].join(' | ') : `${got}, not ${want}`);
};
/** Sets the choices with the mouse on the start page in use, those that aren't set already, presses a build's button and waits for its match. */
async function openRun(block, name, fps, shooter, gfx = 'low') {
  await home.bringToFront();
  const had = await picked();
  const changed = [];
  for (const [what, value] of Object.entries({ compare: block, shooter: String(shooter), fps: String(fps), gfx })) {
    if (had[what] === value) continue;
    await home.click(`.set label:has(input[name="${what}"][value="${value}"])`);
    changed.push(what);
  }
  const todo = await home.textContent('#todo');
  const from = Date.now();
  // (A tab that a run has had before is used again, whatever is in it.)
  let tab = context.pages().find((p) => p !== page);
  if (tab) await Promise.all([tab.waitForURL(`http://127.0.0.1:${name === 'today' ? 5201 : 5202}/**`, { waitUntil: 'commit' }), home.click(`#go-${name}`)]);
  else {
    [tab] = await Promise.all([context.waitForEvent('page'), home.click(`#go-${name}`)]);
    hear(tab, `the tab opened for ${name} ${fps} ${shooter}`);
  }
  if (home === tab) home = page; // (The start page in it has made way for the run.)
  check(context.pages().length === 2 && todo === TODO[block], 'one tab for the runs, beside the start page, which said what to do in this one', `${context.pages().length} tabs; "${todo}"; ${changed.length ? `set with the mouse: ${changed.join(', ')}` : 'every choice left as it was for the other build'}`);
  await tab.setViewportSize({ width: W, height: H });
  await inPlay(tab);
  return { tab, took: (Date.now() - from) / 1000 };
}
const inPlay = (tab) => tab.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 400000, polling: 500 });
const card = (tab) => tab.evaluate(() => document.getElementById('drill-card')?.firstChild.textContent ?? '');
/** The end of a run by a person: the scripted hand's stand-in for the captured mouse is taken away, then Backspace. */
const finish = async (tab) => {
  await tab.evaluate(() => window.__cs.input.setTouchEngaged(false));
  await tab.keyboard.press('Backspace');
  return ended(tab);
};
const ended = async (tab) => {
  await tab.waitForFunction(() => window.__drill.done && window.__drill.sent !== undefined, null, { timeout: 60000 });
  return tab.evaluate(() => ({ ...window.__drill.result, sent: window.__drill.sent }));
};
/** The card's own link, pressed with the mouse: the start page comes up in the run's tab. */
async function linkBack(tab) {
  dialogs.length = 0;
  await tab.getByText('Back to the start page', { exact: true }).click({ timeout: 60000 });
  const there = await tab.waitForURL(`${HOME}/`, { timeout: 30000 }).then(() => true, () => false);
  if (there) {
    await tab.setViewportSize({ width: 1280, height: 720 });
    await tab.waitForSelector('.sheets tbody tr');
    home = tab;
  }
  return there;
}
/** Closes a run's tab as a person does: the page may ask first. */
async function close(tab) {
  dialogs.length = 0;
  const gone = new Promise((r) => tab.once('close', () => r(true)));
  await tab.close({ runBeforeUnload: true });
  home = page;
  return Promise.race([gone, sleep(10000).then(() => false)]);
}

/** One part of the walk: one that breaks off is a failure with its pictures, and the rest goes on from the first start page. */
async function part(what, f) {
  try {
    await f();
  } catch (e) {
    check(false, `${what}: broke off at ${e.stack.split('\n').slice(0, 4).join(' ').slice(0, 500)}`);
    for (const [i, p] of context.pages().entries()) await p.screenshot({ path: path.join(SHOTS, `broke-off-${bad}-${i}.png`), timeout: 60000 }).catch(() => {});
    for (const p of context.pages()) if (p !== page) await p.close().catch(() => {});
    home = page;
    fs.rmSync(path.join(KIT, 'results.json.new'), { recursive: true, force: true });
    if (!running.has(kit)) await (kit = start()).up;
  }
}

try {
  // ------------------------------------------------------------ the start page
  await page.goto(`${HOME}/`);
  await page.waitForSelector('.sheets tbody tr');
  await page.screenshot({ path: path.join(SHOTS, 'start-light.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.screenshot({ path: path.join(SHOTS, 'start-dark.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'light' });
  // (1440 by 760: what a laptop's browser window leaves of a 1440 by 900 screen.)
  for (const [w, h] of [[1440, 760], [1280, 720], [1024, 700], [420, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    if (w >= 1280) {
      const low = await page.evaluate(() => Math.max(...['go-today', 'go-b1'].map((id) => Math.ceil(document.getElementById(id).getBoundingClientRect().bottom))));
      check(low <= h, `the choices and the two buttons are whole on the first screen of a laptop, ${w} by ${h}`, `the buttons end at ${low}`);
      await page.screenshot({ path: path.join(SHOTS, `start-laptop-${w}.png`) });
    }
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(over <= 0, `the start page fits a window ${w} wide`, `${over} px over`);
    if (w === 420) await page.screenshot({ path: path.join(SHOTS, 'start-narrow.png'), fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  const few = page.locator('main > p', { hasText: 'Expect only a few hits after cover' });
  check((await few.count()) === 1 && (await few.isVisible()) && plain(await few.innerText()).endsWith(EXPECT), 'the start page says what to expect of B, right after how long it takes', EXPECT.slice(EXPECT.indexOf('Expect')));
  const inB = fs.readFileSync(path.join(KIT, 'README.txt'), 'utf8').split(/\n\s*\n/).map(plain).filter((p) => p.startsWith('B, HITS AFTER COVER.'));
  check(inB.length === 1 && inB[0].endsWith(EXPECT), 'README.txt says the same at the end of its paragraph on B');
  const first = await picked();
  check(JSON.stringify(first) === JSON.stringify({ compare: 'A', shooter: '1', fps: '60', gfx: 'medium' }) && (await page.textContent('#todo')) === TODO.A, 'the first choices: A, Player 1, 60, Medium, and one sentence on what to do in A', JSON.stringify(first));
  const places = ['A', 'B'].flatMap((block) => [30, 60].flatMap((fps) => [1, 2].flatMap((who) => ['today', 'b1'].map((name) => `${rowOf(block, name, fps, who)} = ${TITLE[block]}, ${fps}, Player ${who}, ${LABEL[name]}`))));
  check(JSON.stringify(await found()) === JSON.stringify(places), 'two tables, A and B, each with eight rows: 30 and 60, Player 1 and 2, Today beside B1', `${places.length} rows`);

  // ------------------------------------------------------------ the eight runs, each with the checks that need its page anyway
  const FEW = 8;
  const all = [
    { block: 'A', name: 'today', fps: 30, shooter: 1, gfx: 'low', clicks: true, whole: true, after: secondRun, back: 'link' },
    { block: 'A', name: 'b1', fps: 30, shooter: 1, gfx: 'low', clicks: true, after: comparison, back: 'close' },
    { block: 'B', name: 'today', fps: 30, shooter: 2, gfx: 'low', clicks: true, back: 'link' },
    { block: 'B', name: 'b1', fps: 30, shooter: 2, gfx: 'low', clicks: true, many: 14, save: cannotSave, after: turnedAway, back: 'leave open' },
    { block: 'B', name: 'today', fps: 60, shooter: 1, gfx: 'low', after: comparison, back: 'link' },
    { block: 'B', name: 'b1', fps: 60, shooter: 1, gfx: 'medium', many: 5, large: true, back: 'close' },
    { block: 'A', name: 'today', fps: 60, shooter: 2, gfx: 'medium', many: 5, large: true, back: 'link' },
    { block: 'A', name: 'b1', fps: 60, shooter: 2, gfx: 'low', back: 'close' },
  ].filter((x) => !ONLY || ONLY.some(([b, fps, who]) => b === x.name && fps === x.fps && who === x.shooter));
  const begin = FROM ? all.findIndex((x) => `${x.name}-${x.fps}-${x.shooter}` === FROM) : 0;
  if (begin < 0) throw new Error(`--from ${FROM}: no such run`);
  const plan = all.slice(begin);
  for (const { block, name, fps, shooter, gfx, clicks, whole, many = FEW, large, save = finish, after, back } of plan) {
    const what = `${block}, ${LABEL[name]}, ${fps}, Player ${shooter}`;
    await part(what, async () => {
      const leftOpen = context.pages().length === 2 && home === page;
      const { tab, took } = await openRun(block, name, fps, shooter, gfx);
      if (leftOpen) check(context.pages().length === 2 && tab.url().startsWith(name === 'today' ? 'http://127.0.0.1:5201/' : 'http://127.0.0.1:5202/') && !dialogs.length, `${what}: with a finished run still open, the other button uses its tab`, `${context.pages().length} tabs`);
      await drillUp(tab);
      await tab.waitForSelector('#trial-todo', { timeout: 10000 }).catch(() => {});
      const f = await tab.evaluate(() => ({
        driven: navigator.webdriver, trial: window.__trialBuild, cap: localStorage.getItem('tiletrigger.frameCap'), gfx: localStorage.getItem('tiletrigger.graphics'),
        players: window.__cs.roster().map((p) => `${p.name} ${p.look}${p.bot ? ' BOT' : ''}`), urls: performance.getEntriesByType('resource').map((r) => r.name),
        lines: [...document.getElementById('drill-card').children].map((x) => x.textContent),
      }));
      const v = numbers(name, f.urls);
      check(f.lines.length === 3 && /Click, then shoot at the runner:\nat the body, not ahead of it\./.test(f.lines[0]) && f.lines[1] === CARD[block] && f.lines[2] === 'Back to the start page', `${what}: the card says what to do in ${block}, between the drill's own lines and the link`, f.lines[1]);
      check(f.trial.name === name && f.trial.sha === SHA[name] && f.trial.home === `${HOME}/${block}` && v.ok && f.cap === String(fps) && f.gfx === gfx && !f.driven, `${what}: in play from the button with its choices, every file with ?v= from ${SHA[name]}, a portrait with the number this build lists for it`, `${took.toFixed(0)} s, served by Node ${versions[nodeNow]}, cap ${f.cap}, ${f.gfx}, ${v.said}`);
      check(f.players.length === 2 && f.players.every((p) => / core\.dale$/.test(p)), `${what}: two people, no bot, the default character`, f.players.join(', '));
      const d = await drift(tab, shooter);
      check(d.set.length === 2 && d.set.every((x) => x === 'off') && d.tried >= 5 && d.most < 0.001, `${what}: aim assist reads "off" in both seats, and left alone 2 degrees beside the runner the view stays where it is`, inWords(d));
      const m = clicks && (await mouse(tab, shooter));
      if (m) check(m.taken && Math.abs(m.turned[0]) > 0.01 && Math.abs(m.turned[1]) > 0.001 && m.runnerPitch === 0 && m.fired === m.clicks, `${what}: a click takes the mouse, a move turns the shooter's view and not the other's, ${m.clicks} clicks fire ${m.clicks} shots`, JSON.stringify(m));
      if (m) check(m.zoomed && m.aimed === 1 && m.firedAimed === 1 && m.aimedStill === 1 && !m.letGo[0] && m.letGo[1] === 0, `${what}: the right button, held, aims in the picture and in the match, a shot fired so counts, and letting go ends it`, `zoomed ${m.zoomed}, up to the sights ${m.aimed}, ${m.firedAimed} shot, still ${m.aimedStill}, then ${m.letGo}`);
      if (whole) {
        const played = await shots(tab, shooter, 1000, 900000);
        await tab.evaluate(() => window.__cs.input.setTouchEngaged(false));
        check(played.low < 62.1 && played.high > 68.6, `${what}: the other player runs to cover and back by itself`, `x from ${played.low.toFixed(1)} to ${played.high.toFixed(1)}`);
      } else await shootTo(tab, shooter, many, fps, block === 'B' ? 1 : 4); // (B as its owner is told to: only at the truck.)
      // (One of each build in a larger window, for a look at its picture.)
      if (large) await tab.setViewportSize({ width: 1280, height: 720 });
      await tab.screenshot({ path: path.join(SHOTS, `run-${name}-${fps}-player${shooter}.png`), timeout: 180000 });
      if (large) await tab.setViewportSize({ width: W, height: H });
      const r = whole ? await ended(tab) : await save(tab);
      const said = await card(tab);
      check(r.sent === true && /\nSaved\.$/.test(said) && (whole ? r.fired >= 60 && r.fired < 66 : r.fired >= many) && r.build === name && r.sha === SHA[name] && r.fps === fps && r.shooter === shooter, whole ? `${what}: over after 60 shots without a key, and the card says "Saved."` : `${what}: Backspace ends it early and the card says "Saved."`, `${r.fired} shots, ${r.hit} hit, ${r.fpsMeasured} frames a second`);
      check(r.unlike === 0 && r.lost === 0 && r.stampOff === 0, `${what}: unlike, lost and stampOff 0`, `${r.unlike}, ${r.lost}, ${r.stampOff}`);
      if (whole || many > 12) check(r.fired > 12, `${what}: the pistol (12 rounds) reloaded by itself`, `${r.fired} shots`);
      check(r[name === 'b1' ? 'pairedB1' : 'pairedToday'] === r.onBodyHit && r[name === 'b1' ? 'pairedAfterCoverB1' : 'pairedAfterCoverToday'] === r.afterCover, `${what}: the hits the match counted are the hits this build's own stamp gives`, `on the body ${r.onBodyHit} of ${r.onBody}; as Today ${r.pairedToday}, as B1 ${r.pairedB1}; after cover ${r.afterCover} of ${r.firedAfterCover}`);
      await tab.screenshot({ path: path.join(SHOTS, `run-${name}-${fps}-player${shooter}-end.png`), timeout: 180000 });
      (kept[rowOf(block, name, fps, shooter)] ??= []).push(r);
      if (after) await after(tab, block, name, fps, shooter, r);
      // Back by the card's link, by closing the tab, or not at all: the start page is still in the first tab.
      dialogs.length = 0;
      if (back === 'link') check((await linkBack(tab)) && !dialogs.length, `${what}: the card's link leads back to the start page, without a question`, dialogs.join(', '));
      else if (back === 'close') check((await close(tab)) && !dialogs.length, `${what}: its tab closes without a question, and the first start page is still open`, dialogs.join(', '));
      else home = page;
      await home.bringToFront();
      await sleep(300);
      const now = await picked();
      check(now.compare === block && now.shooter === String(shooter) && now.fps === String(fps) && now.gfx === gfx, `${what}: the choices are still set, ${block} too`, JSON.stringify(now));
      await inTable(block, name, fps, shooter, `${what}: the table has it`);
    });
  }
  const every = Object.values(kept).flat();
  // (Asked only with a whole run among them: a few shots in slow software drawing may all miss.)
  if (plan.some((x) => x.whole)) check(every.reduce((s, r) => s + r.hit, 0) > 0 && every.reduce((s, r) => s + r.onBody, 0) > 0, 'over all runs some shots were on the body and some hit', `${every.reduce((s, r) => s + r.fired, 0)} shots, ${every.reduce((s, r) => s + r.onBody, 0)} on the body, ${every.reduce((s, r) => s + r.hit, 0)} hit`);
  if (home !== page) await close(home);
  await page.bringToFront();
  if (!ONLY) {
    const now = Object.entries(await table()).filter(([, r]) => r[3] !== '–');
    check(now.length === plan.length && now.every(([k, r]) => (k[0] === 'A' ? /^(–|\d+%) \d+ of \d+$/ : /^\d+ of \d+$/).test(r[0])), `${plan.length} rows filled, ${plan.filter((x) => x.block === 'A').length} for A and ${plan.filter((x) => x.block === 'B').length} for B, each with its number`, now.map(([k, r]) => `${k} ${r[0]}`).join('; '));
  }
  for (const scheme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: path.join(SHOTS, `start-eight-${scheme}.png`), fullPage: true });
  }

  /** After a finished run: the tab reloaded, a second run, and that one taken out again with "Take out the last run". */
  async function secondRun(tab, block, name, fps, shooter) {
    const cell = rowOf(block, name, fps, shooter), mine = kept[cell];
    dialogs.length = 0;
    await tab.reload();
    check(!dialogs.length, 'a reload after a saved run asks nothing', dialogs.join(', '));
    await inPlay(tab);
    await drillUp(tab);
    await shootTo(tab, shooter, 2, fps);
    const r = await finish(tab);
    check(r.sent === true && r.unlike === 0 && r.lost === 0 && r.stampOff === 0, 'a second run in the same tab is saved', `${r.fired} shots`);
    mine.push(r);
    await inTable(block, name, fps, shooter, 'and added to the first');

    await home.bringToFront();
    const text = () => fs.readFileSync(path.join(KIT, 'results.json'), 'utf8');
    const named = (x) => `${block}, ${LABEL[name]}, ${fps} frames a second, Player ${shooter} shooting, ${x.fired} shots`;
    const [had, rows] = [text(), await table()];
    questions.length = 0;
    onDialog = (d) => d.dismiss();
    await home.click('#take-out');
    check(questions.length === 1 && questions[0].startsWith(`Take out the last run? It is ${named(mine.at(-1))}, saved at `) && text() === had && JSON.stringify(await table()) === JSON.stringify(rows), '"Take out the last run" names the run, A or B with it, and asks; a no changes nothing', questions.join(' | '));
    onDialog = (d) => d.accept();
    const from = Date.now();
    await home.click('#take-out');
    const out = mine.pop();
    const want = { ...rows, [cell]: row(block, mine) };
    const right = await home.waitForFunction((want) => document.getElementById('said').textContent === want, `Taken out: ${named(out)}.`, { timeout: 8000 }).then(() => true, () => false);
    const took = Date.now() - from;
    check(right && JSON.stringify(await table()) === JSON.stringify(want), 'a yes: that run is gone from its row at once, and the other rows are as they were', `${rows[cell].slice(0, 3).join(', ')} became ${(await table())[cell].slice(0, 3).join(', ')} within ${took} ms`);
    const [a, b] = [had, text()].map((t) => JSON.parse(t).runs.map((x) => JSON.stringify(x)));
    check(a.length === b.length + 1 && b.every((x, i) => x === a[i]) && JSON.parse(a.at(-1)).fired === out.fired, 'results.json has lost that run and no other', `${a.length} runs before, ${b.length} now`);
    const left = text();
    const back = causing(...STOPPED);
    kit.kill('SIGINT');
    await kit.over;
    check(kit.said.includes(`Taken out: ${named(out)}.`), 'the Terminal window says so too', kit.said.split('\n').find((l) => /Taken out/.test(l))?.trim());
    check(await (kit = again()).up, 'started again', `Node ${versions[nodeNow]}`);
    back();
    await home.reload();
    await home.waitForSelector('.sheets tbody tr');
    check(text() === left && JSON.stringify(await table()) === JSON.stringify(want), 'after a restart it is still gone, from the table and from results.json');
    questions.length = 0;
    onDialog = (d) => d.dismiss();
    await home.waitForSelector('#take-out:not([disabled])', { timeout: 8000 });
    await home.click('#take-out');
    onDialog = (d) => d.accept();
    check(questions.length === 1 && questions[0].includes(named(mine.at(-1))) && text() === left, 'pressed again, it asks about the run before that one', questions.join(' | '));
    await home.locator('#take-out').scrollIntoViewIfNeeded();
    await home.screenshot({ path: path.join(SHOTS, 'taken-out.png') });
  }

  /** The run over and its page still open: with aim assist switched on by hand both views must turn, or the measure of the runs would say nothing. */
  async function comparison(tab, block, name) {
    await tab.evaluate(() => {
      const two = window.__couch.seats[0];
      for (const { input } of [window.__cs, two.seat]) input.mouse = { ...input.mouse, aimAssist: 'standard' };
      // (The runner back into the open, in plain sight of the other.)
      return window.__sim.eval(((m, me, slot) => { m.slots[slot].move = { ...m.slots[slot].move, pos: { x: 61.5, y: 0.2, z: -21 }, velY: 0, grounded: false }; }).toString(), two.slot ?? two.seat.slot);
    });
    await tab.waitForTimeout(1500);
    const on = [await drift(tab, 1), await drift(tab, 2)];
    check(on.every((d) => d.tried >= 5 && d.most > 0.05 && d.set.join() === 'standard,standard'), `${LABEL[name]}, for comparison: with aim assist switched on by hand after the run both views turn by themselves, so the measure would show it`, on.map((d, i) => `seat ${i + 1} ${inWords(d)}`).join('; '));
  }

  /** The end of a run that can't be saved at first: the kit stopped, then its file in the way, then all well. */
  async function cannotSave(tab) {
    const back = causing(...STOPPED);
    kit.kill('SIGINT');
    await kit.over;
    let r = await finish(tab);
    let said = await card(tab);
    check(r.sent === false && /\nNot saved: is the start program still running\? Press Backspace to try again\.$/.test(said), 'with the kit stopped the card says "Not saved"', said.split('\n').at(-1));
    await tab.screenshot({ path: path.join(SHOTS, 'not-saved.png'), timeout: 180000 });
    check(await (kit = again()).up, 'started again', `Node ${versions[nodeNow]}`);
    back();
    fs.mkdirSync(path.join(KIT, 'results.json.new'));
    const written = causing('while the walk kept results.json from being written', /status of 500 .*http:\/\/127\.0\.0\.1:5200\/[AB]\/result$/);
    r = await finish(tab);
    said = await card(tab);
    check(r.sent === false && /Not saved: results\.json could not be written \(EISDIR\)\.\s+Press Backspace/.test(said), "started again, but results.json can't be written: the card says why", said.split('\n').slice(-2).join(' '));
    fs.rmdirSync(path.join(KIT, 'results.json.new'));
    written();
    r = await finish(tab);
    check(r.sent === true && /\nSaved\.$/.test(await card(tab)), 'that put right, Backspace saves the run after all', `${r.fired} shots`);
    return r;
  }

  /** What the start page turns away, and the policy that keeps every page to the three addresses. */
  async function turnedAway(tab, block, name, fps, shooter, { sent, ...good }) {
    const tried1 = causing('when the walk sent a result that must be turned away', /status of 400 .*http:\/\/127\.0\.0\.1:5200\/[AB]\/result$/);
    const turned = await tab.evaluate((r) => fetch(`${window.__trialBuild.home}/result`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(r) }).then(async (a) => `${a.status} ${(await a.text()).trim()}`, () => 'no answer'), { ...good, build: 'today' });
    check(turned === '400 build must be "b1" from http://127.0.0.1:5202.', "a result in the other build's name isn't kept, and the page can read why", turned);
    tried1();
    const tried2 = causing('when the walk tried an address outside', /https?:\/\/example\.com|wss:\/\/example\.com/);
    const tried = await tab.evaluate(async () => {
      const seen = [];
      addEventListener('securitypolicyviolation', (e) => seen.push(e.blockedURI));
      const tryIt = (f) => f.then(() => 'REACHED', () => 'blocked');
      const fetched = await tryIt(fetch('https://example.com/'));
      const image = await tryIt(new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = 'https://example.com/a.png'; }));
      const socket = await tryIt(new Promise((ok, no) => { try { const w = new WebSocket('wss://example.com/'); w.onopen = ok; w.onerror = no; } catch (e) { no(e); } }));
      const worker = await new Promise((ok) => { const w = new Worker(URL.createObjectURL(new Blob(["fetch('https://example.com/').then(() => postMessage('REACHED'), () => postMessage('blocked'))"]))); w.onmessage = (e) => ok(e.data); });
      await new Promise((r) => setTimeout(r, 200));
      return { fetched, image, socket, worker, policy: seen.length };
    });
    check([tried.fetched, tried.image, tried.socket, tried.worker].every((x) => x === 'blocked') && tried.policy >= 3, 'the policy stops a page or a worker from reaching another address', JSON.stringify(tried));
    tried2();
  }

  if (!ONLY) {
  // ------------------------------------------------------------ a run left in the middle: its tab closed, then the card's link
  await part('a run left in the middle', async () => {
    const before = JSON.stringify(await table());
    const onDisk = () => JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs.length;
    const had = onDisk();
    for (const [name, shooter] of [['today', 2], ['b1', 1]]) {
      const { tab } = await openRun('A', name, 30, shooter, 'low');
      await drillUp(tab);
      const m = await mouse(tab, shooter, { clicks: 1, aim: false });
      if (shooter === 2) {
        const gone = await close(tab);
        check(m.fired > 0 && gone && dialogs.join() === 'beforeunload', 'a tab closed in the middle of a run: the browser asks first', `${m.fired} shots fired, asked: ${dialogs.join(', ') || 'nothing'}`);
      } else {
        await tab.keyboard.press('Escape');
        let freed = await tab.waitForFunction(() => !document.pointerLockElement, null, { timeout: 5000 }).then(() => 'by Esc', () => null);
        if (!freed) {
          // (A driven key doesn't reach the browser's own handling of Esc: let go as the browser does it.)
          await tab.evaluate(() => document.exitPointerLock());
          freed = "as the browser's Esc does it";
        }
        await tab.waitForTimeout(1500);
        await tab.screenshot({ path: path.join(SHOTS, 'middle-esc.png'), timeout: 180000 });
        const there = await linkBack(tab);
        check(m.fired > 0 && there && !dialogs.length, "the card's link in the middle of a run leads back without a question", `${m.fired} shots fired, the mouse freed ${freed}`);
        await close(tab);
      }
      await sleep(3500);
      await page.bringToFront();
      check(JSON.stringify(await table()) === before && onDisk() === had, 'and that run is not counted', `${onDisk()} runs in results.json, as before`);
    }
  });
  }

  // ------------------------------------------------------------ the game itself, without the drill (--full 1): another gun, a death, a return
  if (args.full) for (const name of ['today', 'b1']) await part(`${LABEL[name]} without the drill`, async () => {
    const tab = await context.newPage();
    hear(tab, `${name} without the drill`);
    await tab.setViewportSize({ width: W, height: H });
    const link = new URL(await page.getAttribute(`#go-${name}`, 'href'));
    link.searchParams.delete('drill');
    await tab.goto(link.href);
    await inPlay(tab);
    const sim = (fn, arg) => tab.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
    const frames = (n) => tab.evaluate((n) => new Promise((r) => { let i = 0; const g = () => (++i > n ? r() : requestAnimationFrame(g)); g(); }), n);
    const slots = await tab.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
    await tab.evaluate(() => window.__cs.input.setTouchEngaged(true));
    const spot = [74, 0.05, -30], target = [61.5, 0.05, -21];
    const place = () => sim((m, me, [slots, ps]) => { ps.forEach((p, i) => { const c = m.slots[slots[i]]; if (c.alive) c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, grounded: false }; }); }, [slots, [spot, target]]);
    // The same measure without the drill: the game's own assist must show in seat 2, which it takes for a controller's.
    await place();
    await frames(6);
    const alone = [await drift(tab, 1), await drift(tab, 2)];
    check(alone[0].tried >= 5 && alone[0].most < 0.001 && alone[1].tried >= 5 && alone[1].most > 0.05, `${LABEL[name]} without the drill, for comparison: the game's own aim assist turns seat 2's view and not seat 1's, so the measure would show it`, alone.map((d, i) => `seat ${i + 1} ${inWords(d)}`).join('; '));
    const weapon = () => sim((m, me, s) => { const c = m.slots[s], w = c.weapons.get(c.current); return [w.def.id, w.mag]; }, slots[0]);
    const [before] = await weapon();
    await tab.evaluate(() => window.__give('core.rifle'));
    await sleep(800);
    const [holds, full] = await weapon();
    await sim((m, me, s) => { m.slots[s].health = 1; m.slots[s].armor = 0; }, slots[1]);
    const yaw = Math.atan2(target[0] - spot[0], target[2] - spot[2]);
    const alive = () => sim((m, me, s) => m.slots[s].alive, slots[1]);
    let until = Date.now() + 40000;
    while ((await alive()) && Date.now() < until) {
      await place();
      await tab.evaluate((yaw) => { Object.assign(window.__cs.input, { yaw, pitch: 0 }); window.__autoInput = { forward: 0, right: 0, buttons: 2 }; }, yaw);
      await frames(2);
    }
    await tab.evaluate(() => { window.__autoInput = { forward: 0, right: 0, buttons: 0 }; });
    const died = !(await alive());
    const [, left] = await weapon();
    await tab.screenshot({ path: path.join(SHOTS, `${name}-death.png`) });
    until = Date.now() + 40000;
    while (!(await alive()) && Date.now() < until) await sleep(300);
    check(holds !== before && died && left < full && (await alive()), `${LABEL[name]} without the drill: another gun, Player 2 shot dead and back`, `${before} to ${holds}, ${full - left} rounds`);
    await sleep(2500);
    await tab.close();
  });

  const log = path.join(KIT, 'missing.log');
  check(!fs.existsSync(log), 'no file was asked for that the kit has not got (no missing.log)', fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim() : '');
  const file = JSON.parse(fs.readFileSync(path.join(KIT, 'results.json'), 'utf8')).runs;
  check(file.length === Object.values(kept).flat().length && file.every((r) => r.rounds?.length === r.fired && kept[rowOf(r.block, r.build, r.fps, r.shooter)]?.length), 'results.json has every run with every shot, and A or B with each', `${file.length} runs, ${file.reduce((s, r) => s + r.rounds.length, 0)} shots, ${(fs.statSync(path.join(KIT, 'results.json')).size / 1024).toFixed(0)} KB`);
  fs.copyFileSync(path.join(KIT, 'results.json'), path.join(SHOTS, 'results.json'));

  // ------------------------------------------------------------ stop, start again
  await page.bringToFront();
  const rows = JSON.stringify(await table());
  const want = JSON.stringify(await picked());
  const back = causing(...STOPPED);
  kit.kill('SIGINT');
  const end = await kit.over;
  check(end.code === 0 && (await open3()) === '000', 'Ctrl+C ends it and all three ports are free', kit.said.trim().split('\n').at(-1));
  const stopped = await page.waitForFunction(() => /has stopped/.test(document.getElementById('said').textContent), null, { timeout: 10000 }).then(() => true, () => false);
  check(stopped, 'the start page says the kit has stopped');
  kit = again();
  check(await kit.up, 'a second start works', `Node ${versions[nodeNow]}`);
  back();
  // (A build's page from it too, for a walk so short that this Node has served none yet.)
  const served = await Promise.all([`${HOME}/`, 'http://127.0.0.1:5201/?compare=A&drill=1', 'http://127.0.0.1:5202/?compare=B&drill=1', 'http://127.0.0.1:5201/drill.js'].map(async (u) => { const r = await fetch(u); return `${r.status} ${(await r.text()).length > 1000}`; }));
  check(served.every((x) => x === '200 true'), 'and gives the start page, both builds and the drill', served.join(', '));
  await page.reload();
  await page.waitForSelector('.sheets tbody tr');
  check(JSON.stringify(await table()) === rows, 'the results are still there after it');
  check(JSON.stringify(await picked()) === want, 'and so are the choices', want);
  const twice = start();
  const t = await twice.over;
  check(t.code === 1 && /^Port 5200 is already in use/.test(twice.said.trim()) && twice.said.trim().split('\n').length === 1, 'started twice, the second says so in one sentence and stops', twice.said.trim());
  const swapped = start('--port', '5300', '--today', path.join(KIT, 'b1'), '--b1', path.join(KIT, 'today'));
  check((await swapped.over).code === 1 && /should hold revision 3dcd041de7 \(Today\) but holds b29237fb81 \(B1\)/.test(swapped.said) && (await open3(5300)) === '000', 'the two builds swapped: nothing starts', swapped.said.trim());
  if (args.today && args.b1) {
    const own = start('--port', '5300', '--today', path.resolve(args.today), '--b1', path.resolve(args.b1));
    const both = (await own.up) && (await Promise.all([5301, 5302].map(async (p) => (await fetch(`http://127.0.0.1:${p}/`)).ok))).every(Boolean);
    check(both, 'with --today and --b1 it serves two builds made by hand');
    own.kill('SIGINT');
    await own.over;
  }
  const beside = start('--port', '5300');
  check((await beside.up) && (await open3(5300)) === '111', 'with --port 5300 it runs beside the first');
  const [cell, [run]] = Object.entries(kept)[0];
  const theirs = await (await fetch(`http://127.0.0.1:5301/?compare=${cell[0]}`)).text();
  check(theirs.includes(`"home":"http://127.0.0.1:5300/${cell[0]}"`), 'and its builds send their results there');
  const posted = await fetch(`http://127.0.0.1:5300/${cell[0]}/result`, { method: 'POST', headers: { origin: `http://127.0.0.1:${run.build === 'today' ? 5301 : 5302}`, 'content-type': 'text/plain' }, body: JSON.stringify(run) });
  beside.kill('SIGINT');
  await beside.over;
  kept[cell].push(run);
  check(posted.ok, 'a result sent there is kept');
  await inTable(cell[0], run.build, run.fps, run.shooter, 'and the first copy, still running, shows it too');
  dialogs.length = 0;
  questions.length = 0;
  await page.click('#clear');
  await page.waitForFunction(() => document.getElementById('said').textContent === 'Results cleared.', null, { timeout: 8000 });
  check(Object.values(await table()).every((r) => r.every((c) => c === '–')) && dialogs.join() === 'confirm' && /^Clear all results\?/.test(questions[0]), 'Clear results asks first, then empties both tables', questions[0]);
  check(await page.locator('#take-out').isDisabled(), 'and with no run left there is none to take out: that button is off');
  causing(...STOPPED);
  kit.kill('SIGINT');
  await kit.over;
  // ------------------------------------------------------------ what the pages complained of, all of it
  const real = errors.filter((e) => { const d = doings.find((d) => e.at >= d.from && e.at <= d.to && d.kind.test(e.text)); d?.had.push(e.text); return !d; });
  check(!real.length, 'no page complained of anything but what the walk did to it', real.length ? `${real.length}: ${real.map((e) => `${e.who}: ${e.text}`).join(' ; ')}` : `${errors.length} complaints, all its own doing`);
  for (const d of doings) if (d.had.length) console.log(`       ${d.why}, ${((Math.min(d.to, Date.now()) - d.from) / 1000).toFixed(1)} s: ${[...new Set(d.had)].map((t) => { const n = d.had.filter((x) => x === t).length; return `${n > 1 ? `${n} times ` : ''}${t.replace(/^Failed to load resource: /, '')}`; }).join(' ; ')}`);
} catch (e) {
  check(false, `stopped at: ${e.stack.split('\n').slice(0, 3).join(' ')}`);
  for (const [i, p] of context.pages().entries()) await p.screenshot({ path: path.join(SHOTS, `stopped-at-${i}.png`) }).catch(() => {});
} finally {
  await browser.close();
  for (const p of running) p.kill('SIGINT');
}
const log = readNetlog(netlog);
const away = [...log.byPages].filter((u) => new URL(u).hostname !== '127.0.0.1');
check(log.requests > 1000 && away.length === 0, "the browser's own network log: no page or worker asked for any address but 127.0.0.1", `${log.requests} requests, ${log.byPages.size} addresses, ${asked.size} of them seen by the pages${away.length ? `; ${away.join(' ')}` : ''}; the browser's own at its start: ${[...log.own].map((u) => new URL(u).hostname).join(', ') || 'none'}`);
for (const [name, port] of [['today', 5201], ['b1', 5202]]) {
  const v = numbers(name, [...log.byPages].filter((u) => new URL(u).port === String(port)));
  check(v.ok, `${LABEL[name]}, over the whole walk by the network log: every file with ?v= carries its own number, a portrait the one it lists`, v.said);
}
fs.rmSync(room, { recursive: true, force: true });
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
