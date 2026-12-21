// The arsenal step "a quick melee press breaks a reload", alone, N times: R (pistol, 4 rounds) held until the host shows
// a reload, then Y held up to 1 s of your own inputs; with the host's state sampled every 50 ms.
//   node melee-probe.mjs <url> <query> <runs>
import { chromium } from 'playwright';
const [base, query, runs = '5'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.addInitScript(() => { try { localStorage.setItem('tiletrigger.autoReload', '0'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
await page.goto(`${base}/?${query}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && !!window.__sim, null, { timeout: 1800000, polling: 1000 });
const sim = (fn, a) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), a]);
await page.evaluate(() => { window.__give('core.pistol'); window.__fr = []; let last = performance.now(); const f = () => { const n = performance.now(); window.__fr.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await sleep(3000);
const out = [];
for (let r = 0; r < Number(runs); r++) {
  await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
  await sleep(1500);
  await sim((m, me) => { const w = me.weapons.get(me.current); w.mag = 4; w.reserve = 24; });
  await page.evaluate(() => (window.__fr.length = 0));
  const log = [];
  const sample = async () => log.push(await sim((m, me) => [m.tick, me.lastSeq, me.reloadTicks, me.weapons.get(me.current).mag, me.prevButtons, me.weapons.get(me.current).def.id]));
  await sim((m, me) => { const orig = m.startReload; m.startReload = function (c, ...r) { const out = orig.call(this, c, ...r); if (c === me && c.reload) { c.reload.total += 600; c.reloadTicks += 600; delete m.startReload; } return out; }; });
  await page.evaluate(() => (window.__autoInput = { buttons: 4 }));
  let t0 = Date.now();
  while (Date.now() - t0 < 4000) { await sample(); if (log.at(-1)[2] > 0) break; await sleep(50); }
  const reloading = log.at(-1)[2] > 0;
  await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
  await page.evaluate(() => (window.__autoInput = { buttons: 2048 }));
  t0 = Date.now();
  let broke = false;
  while (Date.now() - t0 < 4000) { await sample(); const [, , rt, mag] = log.at(-1); if (rt === 0 && mag < 12) { broke = true; break; } if (rt === 0 && mag >= 12) break; await sleep(50); }
  await page.evaluate(() => (window.__autoInput = { buttons: 0 }));
  const fr = await page.evaluate(() => window.__fr.slice());
  const startTick = log.find((x) => x[2] > 0)?.[0] ?? null;
  const endTick = log.find((x, i) => i > 0 && x[2] === 0 && log[i - 1][2] > 0)?.[0] ?? null;
  const yTick = log.find((x) => x[4] & 2048)?.[0] ?? null;
  const seqPerFrame = (() => { const s = log.map((x) => x[1]); const d = []; for (let i = 1; i < s.length; i++) if (s[i] !== s[i - 1]) d.push(s[i] - s[i - 1]); return d; })();
  out.push({ run: r, gun: log[0][5], reloading, broke, finalMag: log.at(-1)[3], reloadSeenTicks: log.find((x) => x[2] > 0)?.[2], startTick, endTick, yFirstSeenTick: yTick, frameMs: { p50: Math.round(fr.sort((a, b) => a - b)[fr.length >> 1] ?? 0), max: Math.round(fr.at(-1) ?? 0) }, inputBatches: seqPerFrame.slice(0, 8) });
}
console.log(JSON.stringify(out));
await browser.close();
