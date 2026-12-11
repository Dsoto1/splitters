// Pictures of the pause menu's Settings → Keys list, its "Always" rows in view, on a desk size and a phone.
// Usage: pnpm build && node tools/perf/keys-shots.mjs <out-dir> <label>   (CHROMIUM=<path> to pick the browser)
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium, devices } from 'playwright';

const out = process.argv[2] ?? '/tmp/keys-shots';
const label = process.argv[3] ?? 'shot';
const PORT = process.env.KS_PORT ?? '4897';
const CLIENT = `http://127.0.0.1:${PORT}`;
mkdirSync(out, { recursive: true });
const vite = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', PORT, '--strictPort'], { stdio: 'ignore', detached: true });
const playing = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
try {
  await sleep(4000);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const shoot = async (name, ctxOpts) => {
    const ctx = await browser.newContext(ctxOpts);
    await ctx.addInitScript(() => {
      localStorage.setItem('tiletrigger.graphics', 'low');
      localStorage.setItem('cs.mapVote', '0');
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(180000);
    await page.goto(`${CLIENT}/?offline=arena&test=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(playing);
    // Open the pause menu as the game does (Esc on a keyboard; the touch pause button's handler on a phone).
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })));
    await page.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: 5000 }).catch(async () => {
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.getElementById('pause').hidden);
    });
    await page.evaluate(() => document.querySelector('#pause .pause-tabs [data-tab="settings"]').click());
    await page.waitForFunction(() => document.getElementById('pause-keys-list')?.checkVisibility());
    const info = await page.evaluate(() => {
      const list = document.getElementById('pause-keys-list');
      const heads = [...list.querySelectorAll('.pause-keys-head')];
      const always = heads.find((h) => h.textContent === 'Always');
      always.scrollIntoView({ block: 'start' });
      const rows = [];
      for (let n = always.nextElementSibling; n && !n.classList.contains('pause-keys-head'); n = n.nextElementSibling) {
        const k = n.querySelector('kbd') ?? n.lastElementChild;
        const r = k.getBoundingClientRect();
        // Lines of the key text itself (its box can be shorter than its text: the bug this tool was made for).
        const range = document.createRange();
        range.selectNodeContents(k);
        const lines = new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size;
        const label = n.firstElementChild.getBoundingClientRect();
        rows.push({ text: n.textContent, keyW: Math.round(r.width), keyH: Math.round(r.height), lines, labelH: Math.round(label.height) });
      }
      return { rows };
    });
    await sleep(300);
    await page.screenshot({ path: `${out}/keys-${name}-${label}.png` });
    console.log(name, JSON.stringify(info));
    await ctx.close();
  };
  await shoot('desk', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await shoot('phone', { ...devices['iPhone 13 landscape'] });
  await browser.close();
} finally {
  try {
    process.kill(-vite.pid);
  } catch {}
}
