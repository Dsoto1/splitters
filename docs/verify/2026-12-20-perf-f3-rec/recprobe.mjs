// PERF-F3-REC (GPT MASTER 17:29, "ARS-F1 / PERF-F3 · B weapons": "verify toggles during recording and retain
// first-frame attribution"). A match recording runs while F3 is opened and closed four times; one toggle-on is
// followed by a 300 ms busy frame. Compared with the page's own requestAnimationFrame intervals: the recording's
// frame count, its hitches (any as long as the page's age = the bug), and the injected hitch kept.
// Usage: CHROMIUM=<path> node recprobe.mjs <client dir with dist> <port>
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [dir, PORT = '4794'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
for (const overlayFirst of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, acceptDownloads: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__raf = []; let last = 0; const f = (t) => { if (last) window.__raf.push([t, t - last]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.goto(`http://127.0.0.1:${PORT}/?offline=canyon&weapons=standard&test=1&god=1&bots=0&gamemode=core.tdm`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown', null, { timeout: 240000 });
  await sleep(5000);
  if (overlayFirst) { await page.keyboard.press('F3'); await sleep(2000); }
  const t0 = await page.evaluate(() => { document.getElementById('perf-record').click(); return performance.now(); });
  const marks = [];
  const press = async (label) => { await page.keyboard.press('F3'); marks.push([label, Math.round(await page.evaluate(() => performance.now()) - t0)]); };
  await sleep(2000); await press('F3 a');
  await sleep(2000); await press('F3 b');
  await sleep(2000); await press('F3 c');
  // A real 300 ms frame right after this toggle: kept, attributed, not dropped.
  await page.evaluate(() => requestAnimationFrame(() => { const e = performance.now() + 300; while (performance.now() < e); }));
  await sleep(3000); await press('F3 d');
  await sleep(2000);
  const dl = page.waitForEvent('download', { timeout: 60000 });
  const t1 = await page.evaluate(() => { document.getElementById('perf-record').click(); return performance.now(); });
  const file = await (await dl).path();
  const rec = JSON.parse(readFileSync(file, 'utf8'));
  const raf = await page.evaluate(([a, b]) => window.__raf.filter(([t]) => t > a && t <= b).map(([, d]) => d), [t0, t1]);
  const overlay = await page.evaluate(() => document.getElementById('perf')?.textContent ?? '');
  const hitches = (rec.hitches ?? []).map((h) => Math.round(h.dt ?? h.ms ?? h.frameMs ?? -1));
  console.log(JSON.stringify({
    overlayFirst, ageAtStartMs: Math.round(t0), seconds: rec.seconds, marks,
    recFrames: rec.frames, rafFrames: raf.length, rafWorst: Math.round(Math.max(...raf)), rafOver250: raf.filter((d) => d > 250).map(Math.round),
    recHitchCount: rec.hitchCount ?? null, recHitchesMs: hitches, recFrameHistTop: rec.hist?.frame ? rec.hist.frame.slice(-4) : null,
    biggestHitch: JSON.stringify([...(rec.hitches ?? [])].sort((a, b) => (b.dt ?? 0) - (a.dt ?? 0))[0] ?? null).slice(0, 700), hitchFields: Object.keys((rec.hitches ?? [])[0] ?? {}),
    overlayWorst: /worst (\d+) ms/.exec(overlay)?.[1] ?? null, keys: Object.keys(rec).slice(0, 40),
  }));
  await ctx.close();
}
await browser.close();
kill();
process.exit(0);
