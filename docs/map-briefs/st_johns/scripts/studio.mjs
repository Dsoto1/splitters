// studio.mjs <base url>: one browser that photographs a map from fixed places. STUDIO=<folder> holds request-1.json, request-2.json …:
// { "map": <map file>, "out": <picture folder>, "hour": 15, "w": 1200, "h": 675, "views": [{ "name", "eye": [x,y,z], "at": [x,y,z], "fov": 1.0 }] }.
// It takes them in order and waits for the next; a file named "stop" ends it when the next request isn't there. A request for the map
// that is open keeps the page ("fresh": true loads it again). GRAPHICS=high|low. "query": "&perfoff=shadowcache" adds a switch to the page's address. A view may hold "probe": a line of JavaScript, run in the page after the picture; its result is printed.
import { readFileSync, mkdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const HERE = new URL('.', import.meta.url).pathname, D = process.env.STUDIO; mkdirSync(D, { recursive: true });
const base = process.argv[2]; const id = 'st_johns';
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 1 });
await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('tiletrigger.sim', 'main'); } catch {} }, process.env.GRAPHICS ?? 'high');
let text = '', page = null, open = '';
await ctx.route(new RegExp(`/assets/${id}-[^/]+\\.js|/maps/${id}\\.json`), async (route) => {
  if (/\.json/.test(route.request().url())) { const res = await route.fetch(); const type = res.headers()['content-type'] ?? ''; if (/javascript/.test(type)) return route.fulfill({ response: res, body: `export default ${text};` }); return route.fulfill({ response: res, body: text }); }
  const res = await route.fetch(); const body = await res.text(); const names = [...body.matchAll(/export\s*\{([^}]*)\}/g)].map((m) => m[1]).join(',');
  const named = names.split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.split(/\s+as\s+/)).filter(([, as]) => as !== 'default');
  await route.fulfill({ response: res, body: `const m=JSON.parse(${JSON.stringify(text)});export default m;${named.map(([, as]) => `export const ${as}=m[${JSON.stringify(as)}];`).join('')}` });
});
const src = (f) => readFileSync(f, 'utf8');
// The day cycle starts at 12:00 and doesn't count backwards: an hour before noon is the next day's (8 = 32), else the picture shows noon.
const hourOn = (h) => (h < 12 ? h + 24 : h);
for (let n = Number(process.env.START ?? 1); ; n++) {
  const f = `${D}/request-${n}.json`; while (!existsSync(f)) { if (existsSync(`${D}/stop`)) { await browser.close(); console.log('studio closed'); process.exit(0); } await new Promise((r) => setTimeout(r, 500)); }
  await new Promise((r) => setTimeout(r, 200)); const q = JSON.parse(src(f)); const t0 = Date.now(), el = () => ((Date.now() - t0) / 1000).toFixed(0) + ' s';
  mkdirSync(q.out, { recursive: true });
  try {
    const key = `${q.query ?? ''} ${q.map} ${statSync(q.map).mtimeMs} ${q.hour ?? 15} ${q.w ?? 1200}x${q.h ?? 675}`;
    if (!page || key !== open || q.fresh) {
    if (page) await page.close(); page = null; open = '';
    text = JSON.stringify(JSON.parse(src(q.map))); page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
    await page.goto(`${base}/?offline=${id}&test=1${q.query ?? ''}`, { timeout: 180000 });
    await page.waitForFunction(() => window.__match && window.__cs?.view?.scene && window.__cs?.local?.inventory?.size > 0, null, { timeout: 240000 });
    await page.waitForFunction(() => window.__cs.view.scene.isReady() && window.__cs.view.scene.getFrameId() > 8, null, { timeout: 200000 }).catch(() => console.log('not all ready', el()));
    await page.waitForFunction(() => window.__cs.phase() !== 'waiting', null, { timeout: 200000 }).catch(() => console.log('still waiting', el()));
    await page.setViewportSize({ width: q.w ?? 1200, height: q.h ?? 675 });
    await page.addStyleTag({ content: '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast { display: none !important; }' });
    await page.evaluate(() => { const m = window.__match; for (const c of m.slots) if (c && c.slot !== window.__cs.slot) Object.assign(c, { alive: false, respawnTick: 1e12 }); });
    const f0 = await page.evaluate(() => window.__cs.view.scene.getFrameId()); await page.waitForFunction((f0) => window.__cs.view.scene.getFrameId() > f0 + 3, f0, { timeout: 60000 }).catch(() => {});
    await page.evaluate(() => { const view = window.__cs.view; view.scene.getEngine().stopRenderLoop(); view.scene.getEngine().resize(); for (const a of view.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); a.ragdoll?.root?.setEnabled?.(false); } view.clearCorpses?.(); window.__photo = view.photoCamera(); });
    await page.evaluate(src(`${HERE}page-render.js`)); await page.evaluate(() => { window.dispatchEvent(new Event('resize')); window.__cs.view.scene.getEngine().resize(true); });
    await page.evaluate(src(`${HERE}page-camera.js`)); await page.evaluate(src(`${HERE}page-hour.js`).replaceAll('(12-12)', `(${hourOn(Number(q.hour ?? 15))}-12)`)); await page.evaluate(src(`${HERE}page-levels.js`));
    console.log('loaded', el(), 'entities', await page.evaluate(() => window.__match.map?.entities?.length ?? null));
    open = key;
    } else console.log('page kept');
    const views = Array.isArray(q.views) ? q.views : JSON.parse(src(q.views));
    for (const [i, v] of views.entries()) {
      await page.evaluate((v) => { const cam = window.__photo; cam.position.set(...v.eye); cam.setTarget(new cam.position.constructor(...v.at)); cam.fov = v.fov ?? 0.95; cam.maxZ = Math.max(cam.maxZ, 900); }, v);
      for (let k = 0; k < (i === 0 ? 14 : 7); k++) { const ready = await page.evaluate(() => { const s = window.__cs.view.scene; s.render(); return s.isReady(); }); if (ready && k >= 3) break; await new Promise((r) => setTimeout(r, i === 0 ? 700 : 350)); }
      await page.evaluate(() => window.__cs.view.scene.render()); await page.screenshot({ path: `${q.out}/${v.name}.png`, timeout: 120000 }); console.log(v.name, el());
      if (v.probe) console.log('  ', JSON.stringify(await page.evaluate(v.probe)).slice(0, 4000));
    }
  } catch (e) { console.log('failed', String(e).slice(0, 300)); }
  writeFileSync(`${D}/done-${n}`, 'done'); console.log(`request ${n} done`, el());
}
