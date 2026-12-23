// One of a map's pictures refused in a match, on a page of its own: how often each picture is asked for, what the level is drawn with, and pictures from a fixed place.
//   BASE, NAME, MAP, CASE: normal (nothing refused) | img:<n> (the picture's first n requests by <img> refused) | fetch:<n> (the first n by fetch) | all:<ms> (every request for it refused for so long after the first)
//   PIC: part of the picture's address; VIEWS: name:x,y,z>x,y,z;... (eye, looked at); GRAPHICS; ONLINE=1: then the line goes and comes back, the picture served; LEAVE=<ms after the first refusal>: the match thrown away then, and what is left; OUT
import { writeFileSync, mkdirSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { chromium } from 'playwright';
const { BASE, NAME = 'x', MAP = 'sandgate', CASE = 'normal', PIC = '', VIEWS, GRAPHICS = 'medium', LEAVE, ONLINE, CHROMIUM = '/opt/pw-browsers/chromium', OUT = join(tmpdir(), 'picture-refused') } = process.env; mkdirSync(OUT, { recursive: true });
/** One call draws one whole frame of the match's view, from the fixed camera. */
const ONE_FRAME = `(()=>{const v=window.__cs.view,s=v.scene;if(window.__orig)s.render=window.__orig;const orig=window.__orig??=s.render;let inside=false;s.render=function(...a){if(inside)return orig.apply(s,a);inside=true;try{if(v.eye&&window.__photo)v.eye.settle(window.__photo);v.render();}finally{inside=false}};})()`;
const T0 = Date.now(), say = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(6) + 's', ...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-component-update', '--disable-background-networking'] });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript((g) => {
  try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('tiletrigger.sim', 'main'); } catch {}
  // Timers set while a picture's failure is handled: which still wait.
  const waits = (window.__pictureTimers = new Map()), set = window.setTimeout, clear = window.clearTimeout; let inside = 0;
  window.setTimeout = (fn, ms, ...a) => { const mine = inside > 0; const id = set((...b) => { waits.delete(id); return fn(...b); }, ms, ...a); if (mine) waits.set(id, ms); return id; };
  window.clearTimeout = (id) => { waits.delete(id); clear(id); };
  const P = HTMLImageElement.prototype, add = P.addEventListener, off = P.removeEventListener, wrapped = new WeakMap();
  P.addEventListener = function (t, fn, ...r) { if (t !== 'error') return add.call(this, t, fn, ...r); const w = (e) => { inside++; try { return fn.call(this, e); } finally { inside--; } }; wrapped.set(fn, w); return add.call(this, t, w, ...r); };
  P.removeEventListener = function (t, fn, ...r) { return off.call(this, t, wrapped.get(fn) ?? fn, ...r); };
}, GRAPHICS);
const page = await ctx.newPage(), errors = [], warns = []; page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))); page.on('console', (m) => { if (/picture failed|merge skipped|load failed/.test(m.text())) warns.push(m.text().slice(0, 160)); });
const asked = {}, times = []; const pictures = /\.(jpg|jpeg|png|webp)(\?|$)/;
page.on('request', (r) => { const u = r.url(); if (!u.startsWith(BASE) || !pictures.test(u)) return; const k = new URL(u).pathname; (asked[k] ??= { image: 0, fetch: 0 })[r.resourceType() === 'image' ? 'image' : 'fetch']++; });
let refused = 0, first = 0, much0 = 1; const [how, much] = CASE.split(':');
if (CASE !== 'normal') await page.route((u) => u.href.includes(PIC) && pictures.test(u.href), async (route) => {
  const type = route.request().resourceType() === 'image' ? 'img' : 'fetch', now = Date.now(); first ||= now;
  const no = how === 'all' ? now - first < +much && much0 : how === type && refused < +much && much0; times.push([type, now - first, no ? 'refused' : 'served', new URL(route.request().url()).pathname.split('/').pop()]);
  if (no) { refused++; await route.abort('connectionreset'); } else await route.continue();
});
const t0 = Date.now(); await page.goto(`${BASE}/?offline=${MAP}&test=1`, { timeout: 60000 });
if (LEAVE) {
  while (!first) await sleep(20); await sleep(+LEAVE);
  const before = await page.evaluate(() => ({ timers: [...window.__pictureTimers.values()], scenes: window.__cs?.view?.scene ? 1 : 0 })); const n = times.length;
  await page.evaluate(() => { const v = window.__cs.view; window.__left = v.scene; v.scene.getEngine().stopRenderLoop(); v.dispose ? v.dispose() : v.scene.dispose(); window.__leftAt = Date.now(); }); await sleep(200);
  const after = await page.evaluate(() => ({ timers: [...window.__pictureTimers.values()], gone: window.__left.isDisposed, at: window.__leftAt })); await sleep(14000);
  say(NAME, CASE, 'left', LEAVE, 'ms after the first refusal:', JSON.stringify(before), '->', JSON.stringify(after), `left at ${after.at - first} ms; asked: ${JSON.stringify(times)}`, 'page errors', JSON.stringify(errors)); await browser.close(); process.exit(0);
}
await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 170000 }); const start = Date.now() - t0;
const level = await page.evaluate(() => { const v = window.__cs.view, s = v.scene; const by = {}; for (const m of s.meshes) for (const t of m.material?.getActiveTextures?.() ?? []) { const u = t.getInternalTexture?.()?.url ?? ''; const k = /^data:image\//.test(u) ? `STAND-IN ${u.slice(5, 14)} ${u.length}` : /\/(textures|env|surfaces|skies|kit)\//.test(u) ? u.replace(/^.*\/(textures|env|surfaces|skies|kit)\//, '$1/').replace(/\?.*/, '') : null; if (k) (by[k] ??= new Set()).add(m.name.replace(/\d+/g, '#')); } return { draws: v.levelDraws && { before: v.levelDraws.before, after: v.levelDraws.after }, by: Object.fromEntries(Object.entries(by).map(([k, x]) => [k, [...x].slice(0, 6)])) }; });
if (VIEWS) {
  await page.addStyleTag({ content: '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast { display: none !important; }' });
  await page.evaluate(() => { const m = window.__match; for (const c of m.slots) if (c && c.slot !== window.__cs.slot) Object.assign(c, { alive: false, respawnTick: 1e12 }); const v = window.__cs.view; v.scene.getEngine().stopRenderLoop(); for (const a of v.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); } v.clearCorpses?.(); window.__photo = v.photoCamera(); });
  await page.evaluate(ONE_FRAME); await page.setViewportSize({ width: 960, height: 540 }); await page.evaluate(() => { window.dispatchEvent(new Event('resize')); window.__cs.view.scene.getEngine().resize(true); });
  const shot = async (when) => { for (const [name, at] of VIEWS.split(';').map((v) => v.split(':'))) { await page.evaluate(([e, a]) => { const c = window.__photo; c.position.set(...e); c.setTarget(new c.position.constructor(...a)); c.fov = 0.95; c.maxZ = Math.max(c.maxZ, 900); }, at.split('>').map((p) => p.split(',').map(Number))); for (let i = 0; i < 10; i++) { const ok = await page.evaluate(() => { const s = window.__cs.view.scene; s.render(); return s.isReady(); }); if (ok && i > 3) break; await sleep(300); } await page.screenshot({ path: `${OUT}/${NAME}-${CASE.replace(':', '')}-${name}-${when}.png` }); } };
  await shot('start'); if (ONLINE) { const n = times.length; much0 = 0; await ctx.setOffline(true); await sleep(300); await ctx.setOffline(false); await sleep(1500); say('back online: asked', times.length - n, 'more', JSON.stringify(times.slice(n))); await shot('online'); }
}
const list = Object.entries(asked).sort(); const tot = list.reduce((s, [, v]) => ({ image: s.image + v.image, fetch: s.fetch + v.fetch }), { image: 0, fetch: 0 });
say(NAME, MAP, CASE, PIC, `playing after ${(start / 1000).toFixed(1)} s`, 'level drawn in', JSON.stringify(level.draws), `pictures ${list.length}: by <img> ${tot.image}, by fetch ${tot.fetch}`, 'refused', refused, JSON.stringify(times.slice(0, 14)), 'warnings', JSON.stringify(warns), 'page errors', JSON.stringify(errors));
writeFileSync(`${OUT}/${NAME}-${MAP}-${CASE.replace(':', '')}.json`, JSON.stringify({ asked, level, times, start, warns, errors }, null, 1)); await browser.close(); process.exit(0);
