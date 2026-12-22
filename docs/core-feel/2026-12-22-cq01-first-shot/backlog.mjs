// CQ01-FIRST-SHOT: does the match's input queue stand full in ordinary play? The default setup (the match in its own
// worker), real time, no frozen clock. Every 200 ms: each seat's queue in the match, ticks and frames gone by.
//   SEATS=1|2 THROTTLE=<cpu slowdown> SHOTS=1 node backlog.mjs <url> <out.json>
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [base, out] = process.argv.slice(2), seats = +(process.env.SEATS ?? 2), thr = +(process.env.THROTTLE ?? 1);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM });
const W = +(process.env.W ?? 1280), page = await (await b.newContext({ viewport: { width: W, height: W * 9 / 16 }, serviceWorkers: 'block' })).newPage();
await page.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, process.env.GFX ?? 'medium');
await page.goto(`${base}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm${seats > 1 ? '&seats=2' : ''}&bots=0`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 240000 });
if (thr > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: thr });
// Sampled where the match runs, every 8 ms, so a short backlog isn't missed. HITCH=<ms>: the page frozen that long every 3 s.
const t0 = Date.now(), hitch = +(process.env.HITCH ?? 0);
await page.evaluate(() => { window.__fr = 0; const f = () => { window.__fr++; requestAnimationFrame(f); }; f(); });
const kind = await page.evaluate(() => (window.__match ? 'page' : 'worker'));
await page.evaluate(() => window.__sim.eval('(m) => { globalThis.__bl = []; const s = performance.now(); globalThis.__bt = setInterval(() => globalThis.__bl.push([Math.round(performance.now() - s), m.tick, ...m.slots.filter((c) => c && c.kind === "human").map((c) => c.queue.length)]), 8); }'));
const f0 = await page.evaluate(() => window.__fr);
if (hitch) await page.evaluate((h) => setInterval(() => { const e = performance.now() + h; while (performance.now() < e); }, 3000), hitch);
await page.waitForTimeout(30000);
const fr = (await page.evaluate(() => window.__fr)) - f0;
const rows = await page.evaluate(() => window.__sim.eval('() => { clearInterval(globalThis.__bt); return globalThis.__bl; }'));
await b.close(); writeFileSync(out, JSON.stringify(rows));
const sec = (rows.at(-1)[0] - rows[0][0]) / 1000;
console.log(`match on ${kind}, seats ${seats}, throttle ${thr}, hitch ${hitch}, ${W} wide:`, 'frames/s', (fr / sec).toFixed(1), 'ticks/s', ((rows.at(-1)[1] - rows[0][1]) / sec).toFixed(1), 'inputs waiting per seat [median, 95%, max, share of time over 4]', JSON.stringify(rows[0].slice(2).map((_, i) => { const q = rows.map((r) => r[i + 2]).sort((x, y) => x - y); return [q[q.length >> 1], q[Math.floor(q.length * 0.95)], q.at(-1), +(q.filter((x) => x > 4).length / q.length).toFixed(3)]; })));
