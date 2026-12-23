// N09-R2 replay: a real dedicated server with 40 places filled by bots, a real page watching, joiners who take a bot's
// place and leave it again. The truth is the server's own match, every tick; the page's frames are what it drew.
import { readFileSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { createRequire } from 'node:module';
import { startServer } from '../wt-main/packages/server/src/server.ts';
const require = createRequire('/home/user/splitters/package.json');
const { chromium } = require('playwright');
const WebSocket = createRequire('/tmp/claude-0/s/241210449632/scratchpad/wt-main/packages/server/package.json')('ws');
const E = process.env, KIND = E.KIND ?? 'ws', MAP = E.MAP ?? 'frost_basin', FILL = Number(E.FILL ?? 40), N = Number(E.N ?? 20), GUARDS = E.GUARDS ?? 'both', CLIENT = E.CLIENT ?? 'http://127.0.0.1:4503';
const MODES = (E.MODES ?? 'none,hold150,hold300,busy300').split(',');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let seed = Number(E.SEED ?? 1); const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

async function patch(ctx: any, guards: string) {
  const hit = { interp: 0, merge: 0, mark: 0 };
  await ctx.route(/assets\/.*\.js/, async (route: any) => {
    const res = await route.fetch(); let s = await res.text();
    const rep = (k: 'interp' | 'merge' | 'mark', a: string, b: string) => { const n = s.split(a).length - 1; if (n) { hit[k] += n; s = s.replace(a, b); } };
    rep('interp', 'class Xk{frames=[];latestTick=', 'class Xk{_n09=(window.__interp=this);frames=[];latestTick=');
    if (guards === 'nomerge' || guards === 'none') rep('merge', 'for(const s of i.ev)s.e==="spawn"&&r.add(s.s);', '');
    if (guards === 'nomark' || guards === 'none') rep('mark', 'if(l)for(const e of l)e.e==="spawn"&&(t??=[]).push(e.s);return t}class Xk', 'return t}class Xk');
    await route.fulfill({ response: res, body: s });
  });
  return hit;
}
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(url: string, guards = 'both', w = 480, h = 270) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const hit = await patch(ctx, guards);
  const page = await ctx.newPage(); const errs: string[] = [];
  page.on('pageerror', (e: Error) => errs.push(e.message));
  await page.addInitScript(() => { localStorage.setItem('tiletrigger.graphics', 'low'); });
  await page.goto(url);
  return { ctx, page, hit, errs };
}
const server = await startServer({ map: `/tmp/claude-0/s/241210449632/scratchpad/wt-main/maps/${MAP}.json`, port: 0, botFill: FILL, mapVote: false, afkSeconds: 0, seed: Number(E.SEED ?? 1), lanDiscovery: false, startGate: false, mode: E.MODE ?? 'core.tdm' } as any);
const m: any = server.match; m.phaseEndTick = Infinity;
// Every tick: who has each slot, alive, where.
const ids = new WeakMap<object, number>(); let nextId = 1; const truth: any[] = []; const r2 = (x: number) => Math.round(x * 100) / 100;
const idOf = (c: any) => ids.get(c) ?? (ids.set(c, nextId), nextId++);
const step = m.step.bind(m);
m.step = (...a: any[]) => { const ev = step(...a); m.phaseEndTick = Infinity; truth.push([m.tick, m.combatants().map((c: any) => [c.slot, idOf(c), c.alive ? 1 : 0, r2(c.move.pos.x), r2(c.move.pos.y), r2(c.move.pos.z)])]); return ev; };
// The wire to the watching page, which can be held and let go.
let held = false; const queue: (() => void)[] = [];
const proxy = net.createServer((c) => { const s = net.connect(server.port, '127.0.0.1'); c.pipe(s); s.on('data', (d) => (held ? queue.push(() => c.write(d)) : c.write(d))); s.on('error', () => c.destroy()); c.on('error', () => s.destroy()); s.on('close', () => c.end()); });
await new Promise<void>((r) => proxy.listen(0, '127.0.0.1', () => r()));
const release = () => { held = false; while (queue.length) queue.shift()!(); };
const v = await open(`${CLIENT}/?autojoin&name=Viewer&look=core.dale&server=ws://127.0.0.1:${(proxy.address() as any).port}`, GUARDS);
await v.page.waitForFunction(() => (window as any).__cs?.phase?.() === 'playing' && (window as any).__cs.local, null, { timeout: 180000 });
await v.page.waitForFunction(() => !!(window as any).__cs?.view?.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => console.log('not prewarmed'));
await v.page.evaluate((n: boolean) => { (window as any).__nodraw = n; }, !!E.NODRAW);
const ok = await v.page.evaluate(`(${readFileSync(new URL('./page.js', import.meta.url), 'utf8').replace(/^\/\/.*\n/, '')})()`);
const viewer = await v.page.evaluate(() => (window as any).__cs.slot);
console.log('viewer', viewer, 'hooked', ok, 'patched', JSON.stringify(v.hit), 'players', m.combatants().length);
const events: any[] = [];
const mode = (i: number) => MODES[i % MODES.length]!;
/** Runs `act` with the page's messages held, or the page busy, around it. */
async function around(how: string, act: () => Promise<void> | void) {
  const ms = Number(how.replace(/\D/g, '')) || 0, before = rnd() * ms;
  if (how.startsWith('hold')) { held = true; await wait(before); await act(); await wait(ms - before); release(); }
  else if (how.startsWith('busy')) { void v.page.evaluate((n: number) => { const t = performance.now() + n; while (performance.now() < t); }, ms).catch(() => {}); await wait(before); await act(); }
  else await act();
}
const join = (name: string) => new Promise<any>((res, rej) => {
  const ws = new WebSocket(`ws://127.0.0.1:${server.port}`);
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', protocol: 5, name, mf: 79 }))); ws.on('error', rej); ws.on('close', () => rej(new Error('closed')));
  const t = setInterval(() => { const c = m.combatants().find((x: any) => x.name === name); if (c) { clearInterval(t); res({ ws, slot: c.slot }); } }, 5);
  setTimeout(() => rej(new Error('no join')), 8000);
});
for (let i = 0; i < N; i++) {
  if (KIND === 'ws') {
    let j: any; const how = mode(i);
    await around(how, async () => { const t0 = m.tick; j = await join(`J${i}`); events.push({ k: 'join', how, slot: j.slot, tick: t0 }); });
    j.ws.send(JSON.stringify({ t: 'ready' }));
    const ping = setInterval(() => j.ws.readyState === 1 && j.ws.send(JSON.stringify({ t: 'ping', id: 1, ct: 0 })), 300);
    await wait(1300);
    await around(how, async () => { events.push({ k: 'leave', how, slot: j.slot, tick: m.tick }); j.ws.removeAllListeners('close'); j.ws.close(); await wait(20); });
    clearInterval(ping); await wait(1300);
  } else {
    // A joining page of its own: a real browser, from its address to playing.
    const p = await open(`${CLIENT}/?autojoin&name=P${i}&look=core.dale&server=ws://127.0.0.1:${server.port}`, 'both', 320, 180);
    await p.page.waitForFunction(() => (window as any).__cs?.phase?.() === 'playing' && (window as any).__cs.local, null, { timeout: 120000 });
    const slot = await p.page.evaluate(() => (window as any).__cs.slot);
    events.push({ k: 'page', how: 'none', slot, tick: m.tick, errs: p.errs }); await wait(1500); await p.ctx.close(); await wait(500);
  }
  if (i % 10 === 9) console.log(new Date().toISOString().slice(11, 19), i + 1, 'frames', await v.page.evaluate(() => (window as any).__n09.frames.length));
}
await wait(2500);
const rec = await v.page.evaluate(() => ({ ...(window as any).__n09, slot: (window as any).__cs.slot }));
const out = E.OUT ?? 'out.json';
writeFileSync(new URL(out, import.meta.url), JSON.stringify({ kind: KIND + (E.NODRAW ? ' unpainted' : ''), map: MAP, mode: m.rules.mode, guards: GUARDS, viewer, errs: v.errs, events, truth, ...rec }));
console.log('wrote', out, 'frames', rec.frames.length, 'pushes', rec.pushes.length, 'errors', v.errs.length);
await browser.close(); await server.close(); process.exit(0);
