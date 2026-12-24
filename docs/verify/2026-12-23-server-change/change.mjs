// SERVER-SHRINK's last open point: a server started by hand changes maps; one page is in it from before, another joins after, both
// through the hub's game browser. Does the match keep the number of players it was asked for, and do both pages play on the new map?
//   node change.mjs <checkout> <page> <hub port> <control port> <new folder> [asked players]
// The page is a served build; the hub and the server come from the checkout.
import { spawn } from 'node:child_process';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [root, CLIENT, hubPort, controlPort, dir, asked = '20'] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const now = () => new Date().toISOString().slice(11, 19), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(), say = (...a) => console.log(now(), String(Math.round((Date.now() - T0) / 1000)).padStart(4) + 's', ...a);
const checks = [], check = (ok, what) => { checks.push([Boolean(ok), what]); say(ok ? 'right ' : 'WRONG ', what); return ok; };
const kids = [], on = {};
const run = (name, args, env) => {
  const p = spawn('pnpm', args, { cwd: root, detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, ...env } });
  kids.push(p);
  let rest = '';
  const take = (b) => { const lines = (rest + b).split('\n'); rest = lines.pop(); for (const l of lines) { appendFileSync(join(dir, `${name}.log`), `${now()} ${l}\n`); on[name]?.(l); } };
  p.stdout.on('data', take); p.stderr.on('data', take);
};
const out = { asked: Number(asked), checks, errors: [], status: [] };
const end = async (code) => {
  for (const p of kids) try { process.kill(-p.pid, 'SIGTERM'); } catch {}
  writeFileSync(join(dir, 'result.json'), JSON.stringify(out, null, 1));
  say(`${checks.length} checks, ${checks.filter(([ok]) => !ok).length} WRONG`);
  setTimeout(() => process.exit(code), 2500);
};
// What the server itself says, every 2 s: people, places, bots, map and mode.
let last = null;
on.host = (l) => {
  const m = /\[status\] (\d+)\/(\d+) players, (\d+) bots, (.+?) \((\w+)\)/.exec(l);
  if (!m) return;
  const s = { people: +m[1], places: +m[2], bots: +m[3], map: m[4], mode: m[5] };
  if (JSON.stringify(s) !== JSON.stringify(last)) { out.status.push([now(), s]); say('server:', JSON.stringify(s)); last = s; }
};
const until = async (fn, ms, every = 500) => { const t = Date.now(); for (;;) { const v = await fn(); if (v || Date.now() - t > ms) return v; await sleep(every); } };
setTimeout(() => { say('time is up'); void end(2); }, 9 * 60000);

run('hub', ['--filter', '@tiletrigger/server', 'hub'], { PORT: hubPort, HOST: '127.0.0.1', LAN_DISCOVERY: '0', TURN_SECRET: 'local', TURN_URLS: 'turn:127.0.0.1:3478' });
await until(() => fetch(`http://127.0.0.1:${hubPort}/lobby/health`).then((r) => r.ok, () => false), 60000);
run('host', ['--silent', '--filter', '@tiletrigger/host', 'start'], {
  HUB: `http://127.0.0.1:${hubPort}`, CONTROL_PORT: controlPort, HOST_STATE_DIR: join(dir, 'state'), STATUS_EVERY: '2', MAP: 'crossroads', MODE: 'core.tdm', BOT_FILL: asked, MAX_PLAYERS: asked,
  ROTATION: 'crossroads:tdm,ironworks:tdm', MAP_VOTE: '0', AFK_SECONDS: '0', SERVER_NAME: 'By hand', RULES: JSON.stringify({ modes: { tdm: { score: 500, time: 3 } } }),
});
const games = () => fetch(`http://127.0.0.1:${hubPort}/lobby/games`).then((r) => r.json()).then((d) => d.games ?? [], () => []);
check(await until(async () => (await games()).some((g) => g.name === 'By hand'), 60000, 1000), 'the server is on the hub\'s list');

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-component-update', '--disable-background-networking'],
});
const joins = async (name) => {
  const page = await (await browser.newContext({ viewport: { width: 800, height: 450 } })).newPage();
  page.on('pageerror', (e) => { out.errors.push([name, String(e).slice(0, 200)]); say('PAGE ERROR', name, String(e).slice(0, 200)); });
  await page.addInitScript((n) => { if (location.origin === 'null') return; localStorage.setItem('cs.name', n); localStorage.setItem('tiletrigger.graphics', 'low'); }, name);
  await page.goto(`${CLIENT}/?hub=127.0.0.1:${hubPort}`, { waitUntil: 'commit', timeout: 60000 });
  await page.waitForFunction(() => window.__front, null, { timeout: 90000 });
  await page.evaluate(() => document.getElementById('nav-online')?.click());
  const row = await page.waitForFunction(() => [...document.querySelectorAll('.gb-row:not(.gb-head)')].map((r) => r.textContent).find((t) => t.includes('By hand')) ?? null, null, { timeout: 60000 }).then((h) => h.jsonValue(), () => null);
  say(name, 'finds', JSON.stringify(row));
  await page.evaluate(() => [...document.querySelectorAll('.gb-row:not(.gb-head)')].find((r) => r.textContent.includes('By hand'))?.querySelector('button').click());
  const ok = await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && ['playing', 'countdown', 'intermission'].includes(window.__cs.phase()), null, { timeout: 180000 }).then(() => true, () => false);
  return { page, ok, row };
};
const view = (page) => page.evaluate(() => { const r = [...window.__cs.hud.roster.values()]; return { map: typeof window.__cs.map === 'string' ? window.__cs.map : window.__cs.map?.id ?? null, phase: window.__cs.phase(), all: r.length, bots: r.filter((p) => p.bot).length, alive: Boolean(window.__cs.local?.alive) }; }).catch((e) => String(e).slice(0, 120));

const first = await joins('Early');
const a = await until(async () => { const v = await view(first.page); return v.all >= Number(asked) ? v : null; }, 20000) ?? (await view(first.page));
check(first.ok && a.map === 'crossroads' && a.all === Number(asked), `a page joins from the game browser: ${asked} in the match, itself among them (${JSON.stringify(a)})`);
const other = await until(() => (last?.map && !/cross/i.test(last.map) ? last : null), 300000);
check(other, `the server goes on to the next map (${JSON.stringify(other)})`);
const b = await until(async () => { const v = await view(first.page); return v.map === 'ironworks' && v.all >= Number(asked) && v.phase === 'playing' ? v : null; }, 120000) ?? (await view(first.page));
check(b.map === 'ironworks' && b.all === Number(asked), `the page that was in it plays on the new map, still ${asked} in the match (${JSON.stringify(b)})`);
await first.page.screenshot({ path: join(dir, 'early.png') });
const second = await joins('Late');
const c = await until(async () => { const v = await view(second.page); return v.all >= Number(asked) && v.map === 'ironworks' ? v : null; }, 20000) ?? (await view(second.page));
check(second.ok && c.map === 'ironworks' && c.all === Number(asked) && c.bots === Number(asked) - 2, `another page joins after the change, from the game browser: ${asked} in the match, two of them people (${JSON.stringify(c)}; ${JSON.stringify(second.row)})`);
const shown = await second.page.waitForFunction(() => window.__cs.view.prewarmed && !document.getElementById('loading-screen')?.offsetHeight, null, { timeout: 150000 }).then(() => true, () => false);
check(shown, 'the late one\'s loading screen goes, the match is on screen');
const moved = await second.page.evaluate(async () => {
  const at = () => ({ ...window.__cs.local.state.pos }), a = at(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let far = 0;
  window.__autoInput = { forward: 1, right: 0, buttons: 0 };
  for (let k = 0; k < 24; k++) { await wait(500); if (k % 6 === 5) window.__cs.input.yaw += 1.6; const b = at(); far = Math.max(far, Math.hypot(b.x - a.x, b.z - a.z)); }
  window.__autoInput = null;
  return +far.toFixed(1);
});
check(moved > 1, `the late one walks: ${moved} m from where they stood, at the farthest`);
await second.page.screenshot({ path: join(dir, 'late.png') });
check(!out.errors.length, `no page errors (${out.errors.length})`);
await browser.close();
await end(checks.some(([ok]) => !ok) ? 1 : 0);
