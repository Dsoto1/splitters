// ARS-F1 probe 2: real frame intervals (page rAF) while the arsenal's 12 guns are given and fired, one at a time.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const [dir, PORT = '4792'] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
await page.addInitScript(() => { window.__raf = []; let last = 0; const f = (t) => { if (last) window.__raf.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await page.goto(`http://127.0.0.1:${PORT}/?offline=canyon&weapons=standard&test=1&god=1`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown' && window.__give, null, { timeout: 180000 });
await sleep(5000);
const stat = (xs) => { const s = [...xs].sort((a, b) => a - b); return { n: s.length, median: Math.round(s[s.length >> 1] ?? 0), p95: Math.round(s[Math.floor(s.length * 0.95)] ?? 0), max: Math.round(s[s.length - 1] ?? 0) }; };
const take = () => page.evaluate(() => { const r = window.__raf; window.__raf = []; return r; });
await take(); await sleep(5000);
console.log(JSON.stringify({ step: 'idle 5 s', ...stat(await take()) }));
for (const id of ['core.oil_slicker', 'core.laser_rifle', 'core.railgun', 'core.bubble_blaster', 'core.swarm', 'core.disc_launcher', 'core.arc_caster', 'core.goo_gun', 'core.burst_rifle', 'core.stormvolt', 'core.lumen', 'core.repulsion']) {
  await take();
  await page.evaluate((w) => { window.__give(w); window.__cs.input.pitch = -0.25; window.__autoInput = { buttons: 2 }; }, id);
  await sleep(3000);
  await page.evaluate(() => { window.__autoInput = { buttons: 0 }; });
  console.log(JSON.stringify({ step: id, ...stat(await take()) }));
}
await browser.close(); kill(); process.exit(0);
