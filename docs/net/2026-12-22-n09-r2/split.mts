// N09-R2 replay, two seats: one page with two views, its match in the page's worker (40 players), slots handed on in
// one call there, the page kept busy around it so that the worker's snapshots pile up and are merged.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/splitters/package.json');
const { chromium } = require('playwright');
const _ws = createRequire('/tmp/claude-0/s/241210449632/scratchpad/wt-main/packages/server/package.json')('ws');
const E = process.env, KIND = E.KIND ?? 'seats', MAP = E.MAP ?? 'frost_basin', FILL = Number(E.FILL ?? 40), N = Number(E.N ?? 20), GUARDS = E.GUARDS ?? 'both', CLIENT = E.CLIENT ?? 'http://127.0.0.1:4503';
const MODES = (E.MODES ?? 'none,busy150,busy300,busy600').split(',');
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
  await page.addInitScript(() => { const pad = { id: 'pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null] as any; localStorage.setItem('tiletrigger.graphics', 'low'); });
  await page.goto(url);
  return { ctx, page, hit, errs };
}
const v = await open(`${CLIENT}/?name=Viewer&look=core.dale&offline=${MAP}&gamemode=${E.MODE ?? 'core.deathmatch'}&seats=2&bots=${FILL - 1}`, GUARDS, 640, 360);
await v.page.waitForFunction(() => { const w = window as any; return w.__cs?.phase?.() === 'playing' && w.__cs.local?.alive && w.__couch?.seats?.[0]?.slot >= 0; }, null, { timeout: 240000 });
await v.page.waitForFunction(() => !!(window as any).__cs?.view?.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => console.log('not prewarmed'));
await v.page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); (window as any).__cs.input.setTouchEngaged(true); });
await v.page.evaluate((n: boolean) => { (window as any).__nodraw = n; }, !!E.NODRAW);
const ok = await v.page.evaluate(`(${readFileSync(new URL('./page.js', import.meta.url), 'utf8').replace(/^\/\/.*\n/, '')})()`);
const [viewer, viewer2] = await v.page.evaluate(() => [(window as any).__cs.slot, (window as any).__couch.seats[0].slot]);
const sim = (fn: string, arg?: any) => v.page.evaluate(([f, a]: any) => (window as any).__sim.eval(f, a), [fn, arg]) as Promise<any>;
const n0 = await sim(`(m) => {
  const ids = new WeakMap(); let nextId = 1; const r2 = (x) => Math.round(x * 100) / 100; const T = (m.__truth = []);
  const idOf = (c) => { if (!ids.has(c)) ids.set(c, nextId++); return ids.get(c); };
  const step = m.step.bind(m); m.phaseEndTick = Infinity;
  m.step = (...a) => { const ev = step(...a); m.phaseEndTick = Infinity; T.push([m.tick, m.combatants().map((c) => [c.slot, idOf(c), c.alive ? 1 : 0, r2(c.move.pos.x), r2(c.move.pos.y), r2(c.move.pos.z)])]); return ev; };
  return m.combatants().length; }`);
console.log('viewers', viewer, viewer2, 'hooked', ok, 'patched', JSON.stringify(v.hit), 'players', n0, 'worker', await v.page.evaluate(() => (window as any).__sim.mode));
const events: any[] = []; const truth: any[] = [];
for (let i = 0; i < N; i++) {
  const how = MODES[i % MODES.length]!, ms = Number(how.replace(/\D/g, '')) || 0;
  // (The match is asked and the page made busy in one go: the hand-over falls inside the busy time.)
  const got: any = await v.page.evaluate(([src, a, busy]: any) => { const p = (window as any).__sim.eval(src, a); const t = performance.now() + busy; while (performance.now() < t); return p; }, [i % 2
    ? `(m, me, [i, no]) => { const all = m.combatants().filter((c) => !no.includes(c.slot)); const c = all[(i * 7) % all.length]; m.remove(c.slot); const n = m.addHuman('K' + i); return { slot: n && n.slot, was: c.slot, tick: m.tick }; }`
    : `(m, me, [i, no]) => { const n = m.takeOverBot('J' + i); return { slot: n && n.slot, tick: m.tick }; }`, [i, [viewer, viewer2]], ms]);
  events.push({ k: i % 2 ? 'refill' : 'join', how, ...got }); await wait(1500);
  if (i % 10 === 9) { truth.push(...(await sim(`(m) => m.__truth.splice(0)`))); console.log(new Date().toISOString().slice(11, 19), i + 1); }
}
await wait(2500); truth.push(...(await sim(`(m) => m.__truth.splice(0)`)));
const rec = await v.page.evaluate(() => ({ ...(window as any).__n09, backlog: (window as any).__sim.backlog }));
const out = E.OUT ?? 'out.json';
writeFileSync(new URL(out, import.meta.url), JSON.stringify({ kind: KIND + (E.NODRAW ? ' unpainted' : ''), map: MAP, mode: E.MODE ?? 'core.deathmatch', viewers: [viewer, viewer2], guards: GUARDS, viewer, errs: v.errs, events, truth, ...rec }));
console.log('wrote', out, 'frames', rec.frames.length, 'pushes', rec.pushes.length, 'errors', v.errs.length);
await browser.close(); process.exit(0);
