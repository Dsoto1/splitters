// ARS-F1 probe (docs/perf/2026-12-20-arsenal-long-frame.md): does F3's first reading's "worst" frame equal the page's age (a measurement artifact) or a real frame?
// Usage: node f3probe.mjs <client dir with dist> <port>
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const [dir, PORT = '4791'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const read = (page) => page.evaluate(() => ({ age: Math.round(performance.now()), text: document.getElementById('perf')?.textContent ?? '' }));
const worst = (t) => +(/worst (\d+) ms/.exec(t)?.[1] ?? NaN);
const out = [];
for (const extra of [0, 20000]) {
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  // Every frame's interval, from the page's own rAF, to compare with the probe's.
  await page.addInitScript(() => { window.__raf = []; let last = 0; const f = (t) => { if (last) window.__raf.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.goto(`http://127.0.0.1:${PORT}/?offline=canyon&weapons=standard&test=1&god=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown' && window.__give, null, { timeout: 180000 });
  await sleep(extra);
  const before = await page.evaluate(() => Math.round(Math.max(...window.__raf)));
  const pressAt = await page.evaluate(() => Math.round(performance.now()));
  await page.keyboard.press('F3');
  await page.waitForFunction(() => /frame split/.test(document.getElementById('perf')?.textContent ?? '') && /\d+ draws/.test(document.getElementById('perf').textContent), null, { timeout: 45000 }).catch(() => {});
  const first = await read(page);
  const rafWorst = await page.evaluate(() => Math.round(Math.max(...window.__raf)));
  // Off for 15 s, then on again: the second reading's first frame.
  await page.keyboard.press('F3');
  await sleep(15000);
  const offAt = await page.evaluate(() => Math.round(performance.now()));
  await page.keyboard.press('F3');
  await page.waitForFunction(() => /frame split/.test(document.getElementById('perf')?.textContent ?? ''), null, { timeout: 45000 }).catch(() => {});
  const second = await read(page);
  const row = { extraWaitMs: extra, pressAtMs: pressAt, firstWorst: worst(first.text), firstLine: first.text.split('\n').slice(0, 3).join(' | ').slice(0, 300), rafWorstBeforeF3: before, rafWorstThroughF3: rafWorst, secondOnAtMs: offAt, secondWorst: worst(second.text), secondLine: second.text.split('\n').slice(0, 3).join(' | ').slice(0, 300) };
  console.log(JSON.stringify(row));
  out.push(row);
  await page.context().close();
}
await browser.close();
kill();
process.exit(0);
