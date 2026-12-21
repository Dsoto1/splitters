// SP01 pictures: seat 1 in third person, running, from seat 2's view and its own, at High (shadows). WT=<worktree> OUT=<dir> TAG=<name>
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const WT = process.env.WT; const OUT = process.env.OUT; const TAG = process.env.TAG ?? 'fix'; mkdirSync(OUT, { recursive: true });
const require = createRequire(`${WT}/e2e/`); const { chromium } = require('playwright');
const { installFrameClock } = await import(`${WT}/e2e/frameClock.mjs`);
const src = readFileSync(`${WT}/e2e/run.mjs`, 'utf8');
const grab = (n) => { const s = src.indexOf(`async function ${n}(`); const e = src.indexOf('\nasync function ', s + 10); return src.slice(s, e); };
const CLIENT = `http://127.0.0.1:${process.env.PORT ?? 4397}`; const T = (ms) => ms * 2; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
async function simWait(page, fn, arg, ms) { const until = Date.now() + ms; while (Date.now() < until) { if (await sim(page, fn, arg).catch(() => false)) return true; await sleep(100); } return false; }
const body = [grab('splitRide'), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const { splitRide } = new Function('installFrameClock', 'CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide };`)(installFrameClock, CLIENT, T, new Set(), sim, simWait, sleep, () => {});
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const orig = browser.newContext.bind(browser);
browser.newContext = async (o) => { const c = await orig(o); await c.addInitScript((GFX) => localStorage.setItem('tiletrigger.graphics', GFX), process.env.GFX ?? 'high'); return c; };
const { page, second, put, look } = await splitRide(browser, 'iron_compound', { assist: 'off', gamemode: 'core.deathmatch', stepped: true });
const first = await page.evaluate(() => window.__cs.slot);
await sim(page, (m, me, who) => { for (const c of [me, m.slots[who]]) c.health = 1e6; for (const c of m.combatants()) if (c.bot) c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; }, second);
await page.keyboard.press('KeyH');
await page.waitForFunction(() => window.__cs.thirdPerson(), null, { timeout: 20000 });
await page.evaluate(() => window.__frameClock.freeze());
const FT = 1000 / 60;
const LZ = +(process.env.LZ ?? 66); await put(null, [2, 0.2, LZ]); await put(second, [8, 0.2, LZ - 8]);
await look(0, Math.PI / 2, 0); await look(1, -0.3, 0);
await page.evaluate((FT) => { for (let i = 0; i < 90; i++) window.__frameClock.step(FT); }, FT);
await page.evaluate((first) => {
  const v = window.__cs.view; window.__drawnFor = [];
  v.scene.onBeforeCameraRenderObservable.add((cam) => { const i = v.seats.findIndex((s) => s.camera === cam); const a = v.avatars.get(first); if (i >= 0 && a) window.__drawnFor[i] = a.root.getAbsolutePosition().asArray(); });
}, first);
await page.evaluate(() => { window.__autoInput = { forward: 1 }; });
let info;
for (let i = 0; i < 75; i++) info = await page.evaluate((FT) => {
  window.__frameClock.step(FT);
  const at = window.__drawnFor[1]; const cam = window.__cs.view.seats[1]?.camera;
  if (at && cam) { const e = cam.globalPosition; const dx = at[0] - e.x, dy = at[1] + 1.0 - e.y, dz = at[2] - e.z; Object.assign(window.__couch.seats[0].seat.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); }
  return { own: window.__drawnFor[0], other: at };
}, FT);
// Pixel test: seat 2's view with and without the first player's character; where the difference sits against the
// projections of their prediction and of the match's delayed copy.
const vp = await page.evaluate(() => { const v = window.__cs.view; const c = v.scene.getEngine().getRenderingCanvas(); const r = c.getBoundingClientRect(); const cam = v.seats[1].camera; const p = cam.viewport; return { css: [r.left, r.top, r.width, r.height], vp: [p.x, p.y, p.width, p.height] }; });
const clip = { x: vp.css[0] + vp.vp[0] * vp.css[2], y: vp.css[1] + (1 - vp.vp[1] - vp.vp[3]) * vp.css[3], width: vp.vp[2] * vp.css[2], height: vp.vp[3] * vp.css[3] };
const proj = await page.evaluate(() => {
  const v = window.__cs.view; const cam = v.seats[1].camera; const e = v.scene.getEngine();
  const V = cam.position.constructor; const M = cam.getViewMatrix().constructor;
  const w = e.getRenderWidth(), h = e.getRenderHeight(); const g = cam.viewport.toGlobal(w, h);
  const px = (p) => { const q = V.Project(new V(p[0], p[1] + 1.1, p[2]), M.Identity(), cam.getViewMatrix().multiply(cam.getProjectionMatrix()), g); return +((q.x - g.x) / g.width).toFixed(4); };
  return { own: px(window.__drawnFor[0]), other: px(window.__drawnFor[1]), vpPx: [g.x, g.y, g.width, g.height] };
});
await page.screenshot({ path: `${OUT}/px-with-${TAG}.png`, clip });
await page.evaluate((first) => {
  const v = window.__cs.view; window.__autoInput = { forward: 0 };
  // (Hidden as each camera draws: after the frame's own masking, so nothing puts it back.)
  v.scene.onBeforeCameraRenderObservable.add(() => { for (const m of v.avatars.get(first).root.getChildMeshes(false)) m.layerMask = 0; });
  window.__frameClock.step(1000 / 60);
}, first);
await page.screenshot({ path: `${OUT}/px-without-${TAG}.png`, clip });
const drawnNow = await page.evaluate(() => window.__drawnFor);
console.log(JSON.stringify({ TAG, clip, proj, drawnNow }));
// The clock is frozen: the picture is the last frame as drawn, mid-run.
const judged = await sim(page, (m, me) => [me.move.pos.x, me.move.pos.y, me.move.pos.z]);
await page.screenshot({ path: `${OUT}/sp01-${TAG}.png` });
console.log(JSON.stringify({ TAG, info, judgedNow: judged, gap: info.own && info.other ? +Math.hypot(info.own[0] - info.other[0], info.own[2] - info.other[2]).toFixed(2) : null }));
await browser.close();
