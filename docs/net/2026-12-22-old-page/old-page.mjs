// A friend whose page is older than the host's: what they read, how often they try, and whether a reload gets them in.
// Evidence only (README beside it), software rendering, real pages and a real data link on this machine.
//   from a checkout (its node_modules and its local hub):
//   OP_DIST=<client build, absolute path> OP_LABEL=branch OP_OUT=<directory> node <this file>
// The older page is the same build with one piece missing from its list: its scripts are served with the name of Ravenscroft
// Hall's wing chair changed, so the chair in the host's map is a piece this page has never heard of. A reload after "the
// update" gets the scripts as they are.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { appendFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const { chromium } = createRequire(`${process.cwd()}/packages/client/`)('playwright');
const E = process.env, DIST = E.OP_DIST, LABEL = E.OP_LABEL ?? 'branch', OUT = E.OP_OUT ?? '.';
const PIECE = 'prop.ge_wingback_chair', UNKNOWN = 'prop.ge_wingback_zzzzz';
const PORT = Number(E.OP_PORT ?? 4961), HUB = PORT + 1, CLIENT = `http://127.0.0.1:${PORT}`;
mkdirSync(OUT, { recursive: true });
const began = Date.now(), at = () => Number(((Date.now() - began) / 1000).toFixed(1));
const say = (o) => { const l = JSON.stringify({ build: LABEL, at: at(), ...o }); console.log(l); appendFileSync(`${OUT}/record.jsonl`, l + '\n'); };
const kids = [];
const run = (cmd, args, env) => { const k = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: 'ignore', detached: true }); kids.push(k); };
process.on('exit', () => { for (const k of kids.splice(0)) try { process.kill(-k.pid); } catch { /* gone already */ } });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
if (await fetch(CLIENT).then(() => true, () => false)) throw new Error(`something already serves ${CLIENT}`);
run('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1']);
run('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { PORT: String(HUB), HOST: '127.0.0.1' });
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${HUB}/`).then(() => true, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const inPlay = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
/** On the friend's page: each hello it sends (one a try to get in), and every line it is shown, in order. */
const watch = (name) => {
  localStorage.setItem('cs.name', name);
  const w = (window.__op = { hellos: [], lines: [] });
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (d) { if (typeof d === 'string' && d.includes('"t":"hello"')) w.hellos.push(Math.round(performance.now())); return send.call(this, d); };
  const read = () => {
    const shown = (e) => (e && e.getClientRects().length ? e.textContent.trim() : '');
    const l = [shown(document.getElementById('menu-status')), shown(document.querySelector('#reconnect span'))].filter(Boolean).join(' | ');
    if (l && w.lines.at(-1)?.text !== l) w.lines.push({ ms: Math.round(performance.now()), text: l });
  };
  setInterval(read, 50);
};
const page = async (name, old) => {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  const o = { name, old, renamed: new Set(), said: [], errors: [] };
  await ctx.route(/\.js(\?|$)/, async (r) => {
    if (!o.old) return r.continue();
    const res = await r.fetch(); let b = await res.text();
    if (b.includes(PIECE)) { b = b.replaceAll(PIECE, UNKNOWN); o.renamed.add(new URL(r.request().url()).pathname.split('/').at(-1)); }
    return r.fulfill({ response: res, body: b });
  });
  await ctx.addInitScript(watch, name);
  o.page = await ctx.newPage();
  o.page.on('pageerror', (e) => o.errors.push(e.message.slice(0, 160)));
  o.page.on('console', (m) => /invalid map/.test(m.text()) && o.said.push(m.text().slice(0, 160)));
  return o;
};
const host = await page('Host', false);
const sim = (fn, arg) => host.page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const hub = `&hub=127.0.0.1:${HUB}`;
await host.page.goto(`${CLIENT}/?offline=arena${hub}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await host.page.waitForFunction(inPlay, null, { timeout: 180000 });
const noEnd = () => sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; }).catch(() => {});
await noEnd();
const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
for (let i = 0; i < 3; i++) { await host.page.evaluate(() => document.getElementById('host-game').click()); if (await host.page.waitForFunction(hasCode, null, { timeout: 40000 }).then(() => true, () => false)) break; }
const code = await host.page.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
say({ what: 'the host is up on Phase 0 Arena, with a join code', ok: /^[A-Z0-9]{6}$/.test(code) });
const url = `${CLIENT}/?join=${code}${hub}`;

/** When the host's match gains or loses a player of that name. */
const seats = { names: new Map() };
let asking = true;
const asks = (async () => {
  while (asking) {
    const now = await sim((m) => m.combatants().filter((c) => c.kind === 'human').map((c) => c.name)).catch(() => null);
    if (now) for (const [n, s] of seats.names) { const here = now.includes(n); if (here !== s.here) { s.here = here; s.log.push([at(), here ? 'in' : 'out']); } }
    await sleep(150);
  }
})();
const follow = (n) => seats.names.set(n, { here: false, log: [] });
const seatLog = (n) => seats.names.get(n).log.map(([t, w]) => `${w} ${t}`).join(', ');
const op = (o) => o.page.evaluate(() => ({ hellos: window.__op.hellos.length, lines: window.__op.lines, now: Math.round(performance.now()), menu: !document.getElementById('menu').hidden, playing: !!(window.__cs?.local?.inventory?.size > 0), map: window.__cs?.map ?? null }));
/** Until the page stands in the menu with a last word and tries no more (or `ms`). */
const lastWord = async (o, ms) => {
  const t0 = Date.now();
  await o.page.waitForFunction(() => { const s = document.getElementById('menu-status'); return !!s && s.getClientRects().length > 0 && /Disconnected|Couldn't|Reload|reload/.test(s.textContent) && !document.getElementById('reconnect'); }, null, { timeout: ms, polling: 50 }).catch(() => {});
  return Number(((Date.now() - t0) / 1000).toFixed(1));
};
const picture = async (o, name) => {
  for (const [w, h] of [[1280, 720], [390, 844]]) { await o.page.setViewportSize({ width: w, height: h }); await sleep(600); await o.page.screenshot({ path: `${OUT}/${LABEL}-${name}-${w}x${h}.png` }); }
  await o.page.setViewportSize({ width: 480, height: 270 });
};
/** The update is there for this page now: a reload. Then in by itself, or by typing the code. */
const recover = async (o, how) => {
  o.old = false; const t0 = Date.now();
  await o.page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  if (how === 'code') {
    await o.page.waitForFunction(() => !document.getElementById('menu')?.hidden && document.getElementById('menu-status'), null, { timeout: 90000 }).catch(() => {});
    await typeCode(o);
  }
  const ok = await o.page.waitForFunction(() => window.__cs?.map === 'ravenscroft_hall' && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown', null, { timeout: 150000 }).then(() => true, () => false);
  await sleep(5000);
  const s = await op(o);
  say({ what: `${o.name}: after a reload (${how === 'code' ? 'the code typed again' : 'nothing else pressed'}), in play on the host's map`, ok: ok && s.playing && seats.names.get(o.name).here, seconds: Number(((Date.now() - t0) / 1000).toFixed(1)), hellos: s.hellos, lines: s.lines.map((l) => l.text), rejoinButton: o.again?.replace(/\(.*\)/, '(code)') ?? null, hostSaw: seatLog(o.name), errors: o.errors });
};
/** In the menu, Online: the code typed into "Join a friend's game". */
const typeCode = async (o) => {
  await o.page.waitForFunction(() => !!document.getElementById('nav-online') || !!document.getElementById('join-code'), null, { timeout: 90000 });
  await o.page.evaluate(() => { if (!document.getElementById('join-code')?.getClientRects().length) document.getElementById('nav-online').click(); });
  await o.page.waitForFunction(() => document.getElementById('join-code')?.getClientRects().length > 0, null, { timeout: 30000 });
  // (The menu also offers the last friend's game as one button; noted, not used.)
  o.again = await o.page.evaluate(() => document.getElementById('join-again')?.textContent ?? null);
  await o.page.evaluate((c) => { document.getElementById('join-code').value = c; document.getElementById('join-by-code').click(); }, code);
};

// 1. In play with the host on a map both know; the host goes to a map with the piece this page doesn't know.
const a = await page('Follower', true); follow('Follower');
await a.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
const joined = await a.page.waitForFunction(inPlay, null, { timeout: 150000 }).then(() => true, () => false);
say({ what: 'Follower (older page) plays with the host on Phase 0 Arena', ok: joined, renamed: [...a.renamed], lines: (await op(a)).lines.map((l) => l.text) });
const before = (await op(a)).hellos;
if (await host.page.evaluate(() => document.getElementById('pause').hidden)) await host.page.keyboard.press('Escape');
await host.page.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: 20000 }).catch(() => {});
// (That Esc may have let the mouse go: the page ignores an Esc right after one. The panel draws its cards once it is open.)
await host.page.waitForFunction(() => performance.now() - (window.__unlockAt ?? -1e9) > 300, null, { timeout: 10000 }).catch(() => {});
await host.page.evaluate(() => { document.getElementById('host-controls').open = true; });
await host.page.waitForSelector('#hc-map', { state: 'attached', timeout: 30000 });
await host.page.evaluate(() => document.getElementById('hc-map').click());
await host.page.waitForSelector('#host-maps .map-card[data-id="ravenscroft_hall"]', { state: 'attached', timeout: 60000 });
await host.page.evaluate(() => { document.querySelector('#host-maps .map-card[data-id="ravenscroft_hall"]').click(); document.getElementById('hm-go').click(); });
const wentAt = at(); say({ what: 'the host picks Ravenscroft Hall' });
const took = await lastWord(a, 200000);
const s1 = await op(a); await picture(a, 'follower');
await sleep(20000);
const s2 = await op(a);
say({ what: 'Follower: the page\'s last word', seconds: took, lines: s2.lines.map((l) => l.text), tries: s1.hellos - before, triesIn20sMore: s2.hellos - s1.hellos, console: [...new Set(a.said)], hostSaw: seatLog('Follower'), changeAt: wentAt, errors: a.errors });
await noEnd();

// 2. A first join, straight onto that map: by the link, and by typing the code.
for (const how of ['link', 'code']) {
  const name = how === 'link' ? 'Linker' : 'Typist', b = await page(name, true); follow(name);
  if (how === 'link') await b.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  else { await b.page.goto(`${CLIENT}/?${hub.slice(1)}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await b.page.waitForFunction(() => document.getElementById('menu') && !document.getElementById('menu').hidden, null, { timeout: 90000 }).catch(() => {}); await typeCode(b).catch((e) => say({ what: 'the code box', error: e.message.slice(0, 120) })); }
  const sec = await lastWord(b, 200000), x = await op(b); if (how === 'link') await picture(b, 'first-join');
  await sleep(20000);
  const y = await op(b);
  say({ what: `${name}: first join by ${how}, the page's last word`, seconds: sec, lines: y.lines.map((l) => l.text), tries: x.hellos, triesIn20sMore: y.hellos - x.hellos, console: [...new Set(b.said)], hostSaw: seatLog(name), errors: b.errors });
  await recover(b, how);
  await b.page.context().close();
}
await recover(a, 'link');
asking = false; await asks;
await browser.close();
process.exit(0);
