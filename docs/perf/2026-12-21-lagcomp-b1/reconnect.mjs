// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges; report-only): a friend's link drops and comes back.
//   CLIENT=http://127.0.0.1:<port of the B1 build> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/reconnect.mjs
// Real time. The friend's page logs the inputs of each session with the tick its page draws; the new session's first
// stamps must be its own (none, or from its own frames), never the old session's last drawn tick.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const repo = new URL('../../../', import.meta.url).pathname;
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
// (Old/new: CLIENT_HOST and CLIENT_FRIEND serve each page its own build; LAGB1_HOST=0 / LAGB1_FRIEND=0 the control stamp.)
const CLIENT_HOST = process.env.CLIENT_HOST ?? CLIENT, CLIENT_FRIEND = process.env.CLIENT_FRIEND ?? CLIENT;
const b1 = (who) => (process.env[`LAGB1_${who}`] === '0' ? '&lagb1=0' : '');
const HUB_PORT = Number(process.env.HUB_PORT ?? 9179);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hub = spawn('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { cwd: repo, env: { ...process.env, PORT: String(HUB_PORT), HOST: '127.0.0.1' }, stdio: 'ignore', detached: true });
const stopHub = () => { try { process.kill(-hub.pid); } catch {} };
process.on('exit', stopHub);
// (Until the hub answers: it takes a while to start.)
for (let i = 0; i < 120; i++) { if (await fetch(`http://127.0.0.1:${HUB_PORT}/`).then((r) => r.ok, () => false)) break; await sleep(1000); }
const logStamps = () => {
  const log = (window.__sessions = []);
  let cs = null, seen = 0, cur = null;
  const loop = () => {
    const now = window.__cs;
    if (now?.local?.pending) {
      if (now !== cs) { cs = now; seen = 0; cur = { at: Math.round(performance.now()), slot: now.slot, frames: [] }; log.push(cur); }
      const made = now.local.pending.filter((p) => p.seq > seen).map((p) => [p.seq, p.viewTick ?? null]);
      if (made.length) { seen = made[made.length - 1][0]; cur.last = { made, now: +now.viewTick().toFixed(2) }; if (cur.frames.length < 20) cur.frames.push(cur.last); }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let res;
try {
  res = await one();
  writeFileSync(`${OUT}/reconnect.json`, JSON.stringify(res, null, 1));
  for (const s of res) console.log(JSON.stringify({ at: s.at, slot: s.slot, first: s.frames.slice(0, 4), last: s.last }));
} finally {
  await browser.close();
  stopHub();
}

async function one() {
  const open = async (url, name) => {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await context.newPage();
    await page.addInitScript((name) => { localStorage.setItem('cs.name', name); localStorage.setItem('tiletrigger.sim', 'main'); }, name);
    await page.addInitScript(installFrameClock);
    await page.addInitScript(logStamps);
    await page.addInitScript(() => { const P = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends P { constructor(...a) { super(...a); window.__pcs.push(this); } }; });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    return { context, page };
  };
  const peer = `hub=127.0.0.1:${HUB_PORT}`;
  const H = await open(`${CLIENT_HOST}/?offline=iron_compound&gamemode=core.deathmatch&${peer}${b1('HOST')}`, 'Host');
  const host = H.page;
  await host.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
  const sim = (fn, arg) => host.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
  let code = '';
  for (let i = 0; i < 3 && !code; i++) {
    await host.evaluate(() => document.getElementById('host-game').click());
    code = await host.waitForFunction(() => document.querySelector('#host-info .host-code b')?.textContent.match(/^[A-Z0-9]{6}$/)?.[0], null, { timeout: 60000 }).then((h) => h.jsonValue(), () => '');
  }
  if (!code) throw new Error('no join code');
  const F = await open(`${CLIENT_FRIEND}/?join=${code}&${peer}${b1('FRIEND')}`, 'Friend');
  const friend = F.page;
  await friend.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
  for (const p of [host, friend]) await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged?.(true); });
  await friend.waitForFunction(() => window.__sessions.at(-1)?.frames.length >= 20, null, { timeout: 300000 });
  const before = await friend.evaluate(() => window.__sessions.length);
  // The link cut as a lost network cuts it: the page's peer connections closed under it, not by the game's own leave.
  await friend.evaluate(() => { for (const pc of window.__pcs) pc.close(); });
  await host.evaluate(() => { for (const pc of window.__pcs) pc.close(); });
  await friend.waitForFunction((n) => window.__sessions.length > n && window.__sessions.at(-1).frames.length >= 20, before, { timeout: 300000 });
  const all = await friend.evaluate(() => window.__sessions);
  await F.context.close();
  await H.context.close();
  return all;
}
