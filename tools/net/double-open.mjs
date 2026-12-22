// HOSTED-JOINS, real game pages: every data link says "open" twice; does the friend stay in? Evidence only, never merged.
//
//   DO_DIST=<client build> DO_LABEL=today|laneA DO_WRAP=none|host|friend|both DO_JOINS=10 DO_AT_ONCE=2 node tools/net/double-open.mjs
//   DO_MODE=join (default) | tab (a second tab of the same browser joins while the first plays) | reload | offline | cut
//
// A hosted match on one page (its own local hub on 127.0.0.1), friends on others, each its own browser context, by the
// game's join link. The wrapper: `onopen` of RTCDataChannel calls its handler again DO_GAP ms later (3). `cut` drops UDP
// between the pages for DO_CUT s (iptables, on this machine only, taken off again).
import { spawn, execSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const E = process.env;
const [DIST, LABEL, WRAP, MODE] = [E.DO_DIST, E.DO_LABEL ?? 'today', E.DO_WRAP ?? 'none', E.DO_MODE ?? 'join'];
const JOINS = Number(E.DO_JOINS ?? 10), AT_ONCE = Number(E.DO_AT_ONCE ?? 2), PLAY = Number(E.DO_PLAY ?? 20), CUT = Number(E.DO_CUT ?? 6), GAP = Number(E.DO_GAP ?? 3);
const PORT = Number(E.DO_PORT ?? 4931), HUB = PORT + 1, CLIENT = `http://127.0.0.1:${PORT}`;
const kids = [];
const run = (cmd, args, env) => { const k = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: 'ignore', detached: true }); kids.push(k); return k; };
let cutOn = false;
const setCut = (v) => { rule(v ? 'A' : 'D'); cutOn = v; };
const rule = (op) => execSync(`iptables -${op} INPUT -p udp -i lo -j DROP`);
const tidy = () => { if (cutOn) { cutOn = false; try { rule('D'); } catch {} } for (const k of kids.splice(0)) try { process.kill(-k.pid); } catch {} };
process.on('exit', tidy); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
if (await fetch(CLIENT).then(() => true, () => false)) throw new Error(`something already serves ${CLIENT}`);
run('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort', '--host', '127.0.0.1']);
run('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { PORT: String(HUB), HOST: '127.0.0.1' });
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${HUB}/`).then(() => true, () => false)); i++) await sleep(250);

const init = ({ wrap, gap }) => {
  localStorage.setItem('cs.name', window.name || 'Friend');
  const w = (window.__do = { opens: 0, again: 0, hellos: 0, pings: [] });
  const send = RTCDataChannel.prototype.send;
  RTCDataChannel.prototype.send = function (d) {
    if (typeof d === 'string') { if (d.includes('"t":"hello"')) w.hellos++; else if (d.includes('"t":"ping"')) w.pings.push(performance.now()); }
    return send.call(this, d);
  };
  const p = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, 'onopen');
  Object.defineProperty(RTCDataChannel.prototype, 'onopen', { configurable: true, get: p.get, set(fn) {
    p.set.call(this, fn && ((e) => { w.opens++; fn.call(this, e); if (wrap) setTimeout(() => { w.again++; fn.call(this, e); }, gap); }));
  } });
};
const browser = await chromium.launch({ executablePath: E.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const newPage = async (ctx, wrap, name) => { const page = await ctx.newPage(); await page.addInitScript(`window.name=${JSON.stringify(name)}`); await page.addInitScript(init, { wrap, gap: GAP }); page.on('pageerror', (e) => console.log(`  page error (${name}): ${e.message.slice(0, 160)}`)); return page; };
const ctx = (o = {}) => browser.newContext({ viewport: { width: 320, height: 180 }, ...o });
const hub = `&hub=127.0.0.1:${HUB}`;
const inPlay = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
const host = await newPage(await ctx(), WRAP === 'host' || WRAP === 'both', 'Host');
await host.goto(`${CLIENT}/?offline=arena${hub}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await host.waitForFunction(inPlay, null, { timeout: 180000 });
const sim = (fn, arg) => host.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
for (let i = 0; i < 3; i++) { await host.evaluate(() => document.getElementById('host-game').click()); if (await host.waitForFunction(hasCode, null, { timeout: 40000 }).then(() => true, () => false)) break; }
const code = await host.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
const url = `${CLIENT}/?join=${code}${hub}`;
/** The friend's page: in play, or the menu's last word. */
const outcome = (page, ms = 150000) => page.waitForFunction(() => {
  if (window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown') return { ok: true, why: '' };
  const s = document.getElementById('menu-status')?.textContent ?? ''; return /^(Disconnected:|Couldn't rejoin)/.test(s) ? { ok: false, why: s } : null;
}, null, { timeout: ms }).then((h) => h.jsonValue(), () => ({ ok: false, why: `nothing in ${ms / 1000} s` }));
const state = (page) => page.evaluate(() => ({ ...window.__do, pings: window.__do.pings.length, gaps: window.__do.pings.map((t, i, a) => (i && t - a[i - 1] > 3000 ? `${(a[i - 1] / 1000).toFixed(1)} s: ${((t - a[i - 1]) / 1000).toFixed(1)} s` : '')).filter(Boolean), pingsLast5: window.__do.pings.filter((t) => t > performance.now() - 5000).length, links: window.__net?.links ?? [], status: document.getElementById('menu-status')?.textContent ?? '', phase: window.__cs?.phase?.() ?? null, banner: [...document.querySelectorAll('[id*=reconnect],[class*=reconnect]')].filter((e) => e.offsetParent).map((e) => e.textContent).join(' ').slice(0, 120) })).catch((e) => ({ error: String(e.message).slice(0, 100) }));
/** How many players of that name the host's match holds. */
const people = (name) => sim((m, me, arg) => m.combatants().filter((c) => c.kind === 'human' && c.name === arg).length, name).catch((e) => `? ${String(e.message).slice(0, 80)}`);
/** The host's seat of that player: slot, score, and whether it is the very body marked before (seat(name, true) marks it: 7 kills, 3 deaths). */
const seat = (name, mark = false) => sim((m, me, [n, mk]) => m.combatants().filter((c) => c.kind === 'human' && c.name === n).map((c) => { if (mk) { c.doMark = 1; c.kills = 7; c.deaths = 3; } return { slot: c.slot, kills: c.kills, deaths: c.deaths, sameBody: c.doMark === 1 }; }), [name, mark]).catch((e) => String(e.message).slice(0, 120));
/** What the player reads on the page: the menu's status and any reconnect line, as it changes. */
const seen = (page) => page.evaluate(() => { const s = document.getElementById('menu-status'), shown = (e) => !!e && e.getClientRects().length > 0; return [shown(s) ? s.textContent : '', ...[...document.querySelectorAll('#reconnect,#hl-title,#hl-text')].filter(shown).map((e) => e.textContent)].map((t) => t.trim()).filter(Boolean).join(' | ').slice(0, 160); }).catch(() => '');
const out = (o) => { const l = JSON.stringify({ label: LABEL, wrap: WRAP, mode: MODE, ...o }); console.log(l); if (E.DO_OUT) appendFileSync(E.DO_OUT, l + '\n'); };
const links = (page) => page.evaluate(() => window.__net?.links ?? []);
const walk = (page) => page.evaluate(() => (window.__autoInput = { forward: 1 })).catch(() => {});
/** What the host's record gained since `from` (its list keeps the last 30, so matched by text). */
const since = async (from) => (await links(host)).filter((l) => !from.includes(l));

async function join(i) {
  const name = `F${i}`, c = await ctx();
  const page = await newPage(c, WRAP === 'friend' || WRAP === 'both', name);
  const from = await links(host), t0 = Date.now();
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const got = await outcome(page);
  const took = ((Date.now() - t0) / 1000).toFixed(1);
  if (got.ok) { await walk(page); await sleep(PLAY * 1000); }
  const s = await state(page), inMatch = await people(name);
  const still = got.ok && s.phase !== null && !/^Disconnected/.test(s.status) && !s.banner;
  const record = await since(from);
  out({ i, in: got.ok, why: got.why, took, still, inMatch, hellos: s.hellos, opens: s.opens, again: s.again, pingsLast5: s.pingsLast5, banner: s.banner, status: still ? '' : s.status, friend: s.links, host: AT_ONCE === 1 ? record : record.filter((l) => /again|replaces|closed/.test(l)) });
  await c.close();
}

/** One friend in play; then a really new link from the same browser. */
async function renew(i) {
  const name = `F${i}`, c = await ctx();
  const wrap = WRAP === 'friend' || WRAP === 'both';
  let page = await newPage(c, wrap, name);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const first = await outcome(page);
  if (!first.ok) { out({ i, in: false, why: first.why }); return c.close(); }
  await walk(page); await sleep(5000);
  const before = await seat(name, true); const read = [], t1 = Date.now();
  const from = await links(host); let old = null; let most = 0;
  const watch = setInterval(async () => { const n = await people(name); if (typeof n === 'number') most = Math.max(most, n); const l = await seen(page); if (l && read.at(-1)?.[1] !== l) read.push([((Date.now() - t1) / 1000).toFixed(1), l]); }, 700);
  if (MODE === 'tab') { old = page; page = await newPage(c, wrap, name); await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 }); }
  else if (MODE === 'reload') await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  else {
    if (MODE === 'offline') await c.setOffline(true); else setCut(true);
    await sleep(CUT * 1000);
    if (MODE === 'offline') await c.setOffline(false); else setCut(false);
    // Whether the old link lives on or a new one is made, a minute shows it.
    await sleep(60000);
  }
  const got = await outcome(page); if (got.ok) { await walk(page); await sleep(10000); }
  clearInterval(watch);
  const s = await state(page), o = old && (await state(old));
  out({ i, in: got.ok, why: got.why, cut: MODE === 'cut' || MODE === 'offline' ? CUT : undefined, before, after: await seat(name), read, gaps: s.gaps, links: (await since(from)).filter((l) => / open$/.test(l)).length, inMatch: await people(name), mostAtOnce: most, hellos: s.hellos, opens: s.opens, again: s.again, pingsLast5: s.pingsLast5, banner: s.banner, status: s.status, friend: s.links, host: await since(from), ...(o ? { oldTab: { phase: o.phase, status: o.status, banner: o.banner, links: o.links.slice(-4) } } : {}) });
  await c.close();
}
const queue = Array.from({ length: JOINS }, (_, i) => i + 1);
await Promise.all(Array.from({ length: MODE === 'join' ? AT_ONCE : 1 }, async () => { for (let i; (i = queue.shift()); ) await (MODE === 'join' ? join : renew)(i).catch((e) => out({ i, broke: String(e.message).slice(0, 200) })); }));
out({ done: true, hostOpens: await host.evaluate(() => ({ opens: window.__do.opens, again: window.__do.again })), hostLast: (await links(host)).slice(-6) });
await browser.close(); tidy(); process.exit(0);
