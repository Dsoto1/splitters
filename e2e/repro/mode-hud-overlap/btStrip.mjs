// Repro: Breakthrough sector B at 1280 x 720, standing at target B2: the mode-status line is wider than the screen
// (main 4f129d351: left -76, right 1356, 1431 px wide) and B2's marker label sits on the Use hint.
// Run from a worktree (for 'playwright'): node btStrip.mjs http://127.0.0.1:<preview port>
import { chromium } from 'playwright';
const [BASE] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.goto(`${BASE}/?test=1&offline=test_breakthrough&gamemode=core.breakthrough&bots=4`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 180000 });
await sim(page, (m, me) => {
  m.mode.clockEnd = Math.max(m.mode.clockEnd, m.tick + 60 * 400);
  for (let i = 0; i < 60 * 360 && m.mode.active === 0 && m.mode.outcome === 0; i++) { me.move = { pos: { x: 74, y: 0.2, z: -74 }, velY: 0, grounded: false }; m.step(); }
  me.move = { pos: { x: 0, y: 0.2, z: 14 }, velY: 0, grounded: false };
});
await page.waitForFunction(() => document.querySelector('#mode-status .ms.me'), null, { timeout: 20000 }).catch(() => {});
await page.waitForTimeout(1000);
const r = await page.evaluate(() => {
  const s = document.getElementById('mode-status').getBoundingClientRect();
  const hint = document.querySelector('#mode-status .ms.me')?.getBoundingClientRect();
  const over = [...document.querySelectorAll('#mode-markers .mode-marker')].filter((mk) => { const q = mk.getBoundingClientRect(); return hint && q.right > hint.left && q.left < hint.right && q.bottom > hint.top && q.top < hint.bottom; }).map((mk) => mk.textContent);
  return { fits: s.left >= 0 && s.right <= innerWidth, left: Math.round(s.left), right: Math.round(s.right), markersOverHint: over };
});
console.log(JSON.stringify(r));
if (!r.fits || r.markersOverHint.length) process.exitCode = 1;
await b.close();
