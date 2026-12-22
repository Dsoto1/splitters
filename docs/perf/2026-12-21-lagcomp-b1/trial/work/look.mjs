// The start page alone, for a look at it: made-up results in both tables, light, dark and narrow, and two tabs of it side by side.
//   node look.mjs <kit folder> <shots folder>   (never the real kit: work/mock-kit.mjs makes one to use here)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(`${process.env.REPO ?? '/home/user/wt-sceneret'}/package.json`)('playwright');
const [KIT, SHOTS] = process.argv.slice(2).map((p) => path.resolve(p));
fs.mkdirSync(SHOTS, { recursive: true });
fs.copyFileSync(new URL('../src/start.mjs', import.meta.url), path.join(KIT, 'start.mjs'));
const kit = JSON.parse(fs.readFileSync(path.join(KIT, 'kit.json'), 'utf8'));
const runs = [];
let k = 0;
for (const block of ['A', 'B']) for (const fps of [30, 60]) for (const shooter of [1, 2]) for (const build of ['today', 'b1']) {
  k++;
  const onBody = 38 + (k * 7) % 11, late = 26 + (k * 3) % 7, hits = Math.round(onBody * (0.6 + 0.02 * k));
  runs.push({ at: '2026-12-22T19:00:00.000Z', block, build, sha: kit[build].slice(0, 10), shooter, runner: 'self', fps, fpsMeasured: fps - 0.4, fired: 60, hit: hits + 1, onBody, onBodyHit: hits, firedAfterCover: late, afterCover: k % 4, pairedToday: hits, pairedB1: hits + 3, pairedAfterCoverToday: k % 4, pairedAfterCoverB1: k % 4 + 2, unlike: 0, lost: 0, stampOff: 0, rounds: [] });
}
const write = (r) => fs.writeFileSync(path.join(KIT, 'results.json'), JSON.stringify({ runs: r }));
write(runs);
const p = spawn('node', ['start.mjs', '--port', '5500'], { cwd: KIT, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((r) => p.stdout.on('data', (d) => /Ctrl/.test(d) && r()));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium' });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.goto('http://127.0.0.1:5500/');
  await page.waitForSelector('tbody tr');
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({ path: path.join(SHOTS, `look-${scheme}.png`), fullPage: true });
  }
  await page.emulateMedia({ colorScheme: 'light' });
  for (const [w, h] of [[1440, 760], [1280, 700], [1024, 700], [420, 800]]) {
    await page.setViewportSize({ width: w, height: h });
    if (w === 1440) {
      console.log('the buttons end at', await page.evaluate(() => Math.round(document.getElementById('go-b1').getBoundingClientRect().bottom)), 'of', h);
      await page.screenshot({ path: path.join(SHOTS, 'look-laptop.png') });
    }
    console.log(w, 'wide:', await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'px over, table', await page.evaluate(() => [...document.querySelectorAll('.table')].map((t) => `${t.scrollWidth} in ${t.clientWidth}`).join(' and ')), '; page', await page.evaluate(() => document.documentElement.scrollHeight), 'high');
    await page.screenshot({ path: path.join(SHOTS, `look-${w}.png`), fullPage: true });
  }
  // A warning and a run by hand.
  write([{ ...runs[0], unlike: 2, lost: 1, stampOff: 0 }, ...runs.slice(1), { ...runs[0], runner: 'hand' }, { ...runs[0], block: undefined }]);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForSelector('#warn:not([hidden])', { timeout: 8000 });
  await page.screenshot({ path: path.join(SHOTS, 'look-warn.png'), fullPage: true });
  console.log('warning:', await page.textContent('#warn'), '|', await page.textContent('#apart'));
  // Two tabs of it: a choice made in one is made in the other.
  const other = await context.newPage();
  await other.goto('http://127.0.0.1:5500/');
  await other.getByText('Player 2', { exact: true }).first().click();
  await other.getByText('30', { exact: true }).first().click();
  await other.getByText('Low', { exact: true }).click();
  await page.waitForTimeout(300);
  const of = (t) => t.evaluate(() => [[...document.querySelectorAll('.set input:checked')].map((i) => i.value).join(' '), document.getElementById('go-b1').href].join('  '));
  console.log('two tabs:', (await of(page)) === (await of(other)) ? 'the same choices' : 'DIFFERENT', '|', await of(page));
} finally {
  await browser.close();
  p.kill('SIGINT');
  fs.rmSync(path.join(KIT, 'results.json'), { force: true });
}
