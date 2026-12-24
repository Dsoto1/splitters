// One page of a built client, every camera drawn at the same frozen moment with several depth biases of the walks and roads: main's (slope share -2), +0.5 and 0.
// Needs a build whose walks take their bias from `pathDepthBias` (lane A's 7299fd16b or ab6ef2043), served at BASE.
//   BASE, MAP (st_johns), GRAPHICS (high), OUT, W, H (960 x 540), VIEWS: a file of cameras: [{ "name", "eye": [x, y, z], "at": [x, y, z] }]
//   MAPFILE: a map file to play in place of the build's own one of that name (a scratch copy with a held step)
import { mkdirSync, readFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { chromium } from 'playwright';
const { BASE, MAP = 'st_johns', GRAPHICS = 'high', VIEWS, MAPFILE, W = 960, H = 540, CHROMIUM = '/opt/pw-browsers/chromium', OUT = join(tmpdir(), 'walk-settings') } = process.env; mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), say = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0).padStart(4) + 's', ...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-component-update', '--disable-background-networking'] });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } }); await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('tiletrigger.sim', 'main'); } catch {} }, GRAPHICS);
const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
if (MAPFILE) await page.route(new RegExp(`/assets/${MAP}-[^/]+\\.js`), async (route) => { // The build keeps a map as a module that gives its parts by name.
  const res = await route.fetch(), text = JSON.stringify(JSON.parse(readFileSync(MAPFILE, 'utf8')));
  const parts = [...(await res.text()).matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(',')).map((s) => s.trim().split(/\s+as\s+/)[1]).filter((n) => n && n !== 'default');
  await route.fulfill({ response: res, body: `const m=JSON.parse(${JSON.stringify(text)});export default m;${parts.map((n) => `export const ${n}=m[${JSON.stringify(n)}];`).join('')}` });
});
await page.goto(`${BASE}/?offline=${MAP}&test=1`, { timeout: 180000 }); await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 600000 }); say('playing');
await page.addStyleTag({ content: '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast { display: none !important; }' });
await page.evaluate(() => {
  const { view, slot } = window.__cs, s = view.scene, cam = view.camera;
  for (const c of window.__match.slots) if (c && c.slot !== slot) Object.assign(c, { alive: false, respawnTick: 1e12 });
  s.getEngine().stopRenderLoop(); for (const a of view.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); } view.clearCorpses?.();
  // The player's own camera (its picture is processed as a player sees it) stands by itself, no hands before it; the levels of detail go by it.
  s.transformNodes.filter((t) => /^viewRoot/.test(t.name)).forEach((t) => t.setEnabled(false)); Object.assign(cam, { parent: null, minZ: 0.1, maxZ: 2000, fov: 0.95 }); s.activeCameras = []; s.activeCamera = cam;
  // One call draws one whole frame; the clock stands still but for `__step`.
  const draw = s.render; let inside = false; s.render = function (...a) { if (inside) return draw.apply(s, a); inside = true; try { for (const k of ['environment', 'foliage', 'propBatches']) view[k]?.update(cam.position); view.eye?.settle(cam); view.render(); } finally { inside = false; } };
  if (!view.dayCycle) view.changeDayCycle({ start: 12, minutes: 24 }); view.dayCycle.offsetSeconds = 0; for (const ms of [0, 100]) { view.dayCycle.snapNext = true; view.dayCycle.update(0, performance.now() + ms); s.render(); }
  let now = performance.now(); performance.now = () => now; window.__step = (ms) => (now += ms);
  // The walks' and roads' materials: 2 + 8 steps a rank, and 3 or 6 more for their paint and kerbs.
  const mats = s.materials.filter((m) => /^path_|^road_|^start/.test(m.name) && m.zOffsetUnits <= -2).map((m) => { const on = ((-m.zOffsetUnits - 2) % 8) / 3, rank = Math.floor((-m.zOffsetUnits - 2) / 8); return { m, main: [-2 - (on ? 1 + on : 0), -8 * rank], half: [0.5, m.zOffsetUnits], zero: [0, m.zOffsetUnits] }; });
  window.__bias = (k) => { for (const x of mats) [x.m.zOffset, x.m.zOffsetUnits] = x[k]; return mats.length; };
});
await page.setViewportSize({ width: +W, height: +H }); await page.evaluate(() => { window.dispatchEvent(new Event('resize')); window.__cs.view.scene.getEngine().resize(true); });
let first = true;
for (const v of JSON.parse(readFileSync(VIEWS, 'utf8'))) {
  await page.evaluate(({ eye, at }) => { const c = window.__cs.view.camera; c.position.set(...eye); c.setTarget(new c.position.constructor(...at)); }, v);
  for (let n = 0; n < 14; n++) { const ready = await page.evaluate(() => { window.__step(16); const s = window.__cs.view.scene; s.render(); return s.isReady(); }); if (ready && n >= (first ? 6 : 2)) break; await sleep(first ? 700 : 150); } first = false;
  const mats = []; for (const k of ['main', 'half', 'zero']) { mats.push(await page.evaluate((k) => { const n = window.__bias(k); window.__cs.view.scene.render(); return n; }, k)); await page.screenshot({ path: `${OUT}/${v.name}-${k}.png`, timeout: 120000 }); } say(v.name, 'materials', mats[0]);
}
say('done, page errors', JSON.stringify(errors)); await browser.close(); process.exit(0);
