// Changing the graphics level: does our own furniture come apart and together again (KIT-ONE-MATERIAL)? One page, no reload, everything by the game's own buttons:
// Options -> Low, a match; Options -> High, a match; Options -> Low, a match. In each the squares' kit meshes are counted, at the start and after the level was changed under it.
//   [MAP=iron_maw] node kit-level.mjs <built client (VITE_TEST_HOOKS=1)> <out.json>
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, out] = process.argv.slice(2), MAP = process.env.MAP ?? 'iron_maw', PORT = process.env.PORT ?? '5576', URL0 = `http://localhost:${PORT}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort', '--outDir', dist], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 100 && !(await fetch(URL0).then((r) => r.ok, () => false)); i++) await sleep(200);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => {
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.__empty) real.apply(this, a); }; }
});
const page = await ctx.newPage(), errors = [], t0 = Date.now(), rows = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${URL0}/?test=1&god=1&name=Tester`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForSelector('#nav-options', { timeout: 200000 });
const level = async (q) => {
  await page.click('#nav-options');
  await page.waitForSelector('.opt-nav', { timeout: 20000 });
  await page.click('.opt-nav button[data-tab="display"]');
  await page.waitForFunction(() => [...document.querySelectorAll('select')].some((s) => [...s.options].map((o) => o.value).join() === 'low,medium,high'), null, { timeout: 20000 });
  await page.evaluate((q) => { const s = [...document.querySelectorAll('select')].find((s) => [...s.options].map((o) => o.value).join() === 'low,medium,high'); s.value = q; s.dispatchEvent(new Event('change', { bubbles: true })); }, q);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#nav-play', { timeout: 20000 });
};
const count = () => page.evaluate(() => {
  const view = window.__cs.view, pb = view.propBatches, squares = [...pb.cells.values()].map((c) => c.meshes.map((m) => m.mesh.material).filter((m) => /^kit_/.test(m?.name ?? ''))).filter((l) => l.length);
  const own = new Set(squares.flat()), names = {};
  for (const m of squares.flat()) names[m.name] = (names[m.name] ?? 0) + 1;
  return { level: view.atmosphere.quality, saved: localStorage.getItem('tiletrigger.graphics'), squares: squares.length, meshes: squares.flat().length, most: Math.max(...squares.map((l) => l.length)), materials: own.size, grain: [...own].filter((m) => m.detailMap?.isEnabled).length, names, scene: view.scene.uid ?? null };
});
const match = async (q, under) => {
  await level(q);
  await page.click('#nav-play');
  await page.waitForSelector('.screen.play .map-card', { timeout: 60000 });
  await page.evaluate((m) => document.querySelector(`#map-cards .map-card[data-map="${m}"]`).click(), MAP);
  await page.waitForFunction((m) => window.__front.setup.map === m, MAP, { timeout: 20000 });
  await page.evaluate(() => { window.__empty = true; document.getElementById('arcade-start').click(); });
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.view.propBatches?.live, null, { timeout: 300000 });
  await sleep(4000);
  const start = await count();
  // The level changed under the running match (from the pause menu there is no way to; another tab, or the match setup of a big match, saves it for the next one): the picture stays the match's own.
  await page.evaluate((u) => { localStorage.setItem('tiletrigger.graphics', u); for (const g of window.__cs.view.propBatches.groups.values()) g.stale = true; window.__cs.view.propBatches.lastX = Infinity; }, under);
  await sleep(3000);
  const after = await count();
  rows.push({ asked: q, start, under, after });
  const text = (c) => `${c.meshes} kit meshes in ${c.squares} squares (at most ${c.most} in one), ${c.materials} materials, ${c.grain} of them with grain`;
  console.log(`${MAP}, Options on ${q}: ${text(start)}; ${under} saved in the running match and every square made again: ${text(after)}`);
  await page.evaluate(() => { document.getElementById('exitmatch').click(); });
  await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
  if (!(await page.$('#nav-play'))) { await page.keyboard.press('Escape'); await page.waitForSelector('#nav-play', { timeout: 20000 }); }
};
await match('low', 'high');
await match('high', 'low');
await match('low', 'low');
writeFileSync(out, JSON.stringify({ map: MAP, rows, errors }));
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s; page errors: ${errors.length ? errors.slice(0, 3).join(' | ') : 'none'}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
