// node fight.mjs <dist> <tag> <run> <out.jsonl>: script time per picture (every requestAnimationFrame callback, summed) in the 32v32 Chaos CTF fight; own rifle reloading in one 6 s stretch, at rest in the next. Draw calls left out.
import { spawn } from 'node:child_process'; import { setTimeout as sleep } from 'node:timers/promises'; import { appendFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire('/home/user/wt-last/package.json')('playwright');
const [DIST, TAG, RUN, OUT] = process.argv.slice(2), PORT = String(5400 + Math.floor(Math.random() * 90));
const server = spawn('npx', ['vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', '--outDir', DIST], { cwd: '/home/user/wt-last/packages/client', stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript(() => {
  localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.autoReload', '0'); localStorage.setItem('cs.autoReload', '0');
  const st = (self.__nd = { on: false }); const P = WebGL2RenderingContext.prototype;
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const o = P[k]; P[k] = function (...a) { if (!st.on) return o.apply(this, a); }; }
  const raf = window.requestAnimationFrame.bind(window); let cur = null; window.__ft = []; window.__seg = null;
  window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); try { f(t); } finally { const d = performance.now() - a; if (cur && cur.t === t) cur.d += d; else { if (cur && window.__seg) __ft.push([window.__seg, cur.d]); cur = { t, d }; } } });
});
const page = await ctx.newPage(); page.setDefaultTimeout(400000); page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
await page.goto(`http://127.0.0.1:${PORT}/?offline=st_johns&mode=core.ctf&seed=${RUN}&bots=64&god=1&weapons=chaos`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && __cs.phase() === 'playing' && window.__give, null, { polling: 500 });
await page.evaluate(() => { __nd.on = true; __give('core.rifle'); }); await page.waitForTimeout(40000);
const seen = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let starts = 0, idle = 0, busyN = 0; const ids = [];
  const code = () => __cs.local.held;
  const host = (load) => window.__sim.eval(((m, me, [code, load]) => { const w = me.weapons.get(code); const busy = !!me.reload || me.reloadTicks > 0; if (load && w && !busy && w.mag > 20) { w.mag = 4; w.reserve = 60; } return busy; }).toString(), [code(), load]);
  for (let k = 0; k < 24; k++) {
    const on = k % 2 === 0; const lim = performance.now() + 9000; while (!on && performance.now() < lim && (await host(false))) await wait(100);
    if (on) { await host(true); window.__autoInput = { buttons: 4 }; await wait(200); window.__autoInput = { buttons: 0 }; }
    await wait(700); window.__seg = on ? 'reload' : 'rest'; const end = performance.now() + 6000; ids.push(__cs.local.weapon?.id);
    while (performance.now() < end) {
      if (on && !(await host(true))) { idle++; window.__autoInput = { buttons: 4 }; await wait(150); window.__autoInput = { buttons: 0 }; } else if (on) busyN++;
      await wait(100);
    }
    window.__seg = null;
  }
  return { busy: busyN, idle, ids: [...new Set(ids)], n: __ft.length, chars: __cs.view.avatars?.size };
}).catch((e) => ({ err: String(e).slice(0, 300) }));
const ft = await page.evaluate(() => __ft); await b.close();
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))]; const r = { tag: TAG, run: +RUN, seen };
for (const s of ['reload', 'rest']) { const a = ft.filter((f) => f[0] === s).map((f) => f[1]).sort((x, y) => x - y); if (a.length) r[s] = { n: a.length, mean: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), mid: +q(a, 0.5).toFixed(2), p95: +q(a, 0.95).toFixed(2), max: +a.at(-1).toFixed(1) }; }
appendFileSync(OUT, JSON.stringify(r) + '\n'); console.log(JSON.stringify(r)); stop(); process.exit(0);
