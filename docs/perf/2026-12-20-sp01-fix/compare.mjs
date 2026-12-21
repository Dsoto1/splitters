// SP01 main-vs-fix picture: the second player watching the first run, the judged body outlined. WT=<worktree> OUT=<dir> TAG=main|fix PORT=<a served build>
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
browser.newContext = async (o) => { const c = await orig(o); await c.addInitScript(() => localStorage.setItem('tiletrigger.graphics', 'medium')); return c; };
const { page, second, put, look } = await splitRide(browser, process.env.MAP ?? 'cedar_lane', { assist: 'off', gamemode: 'core.deathmatch', stepped: true });
const first = await page.evaluate(() => window.__cs.slot);
await sim(page, (m, me, who) => { for (const c of [me, m.slots[who]]) c.health = 1e6; for (const c of m.combatants()) if (c.bot) c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; }, second);
await page.keyboard.press('KeyH');
await page.waitForFunction(() => window.__cs.thirdPerson(), null, { timeout: 180000, polling: 1000 });
await page.evaluate(() => window.__frameClock.freeze());
const FT = 1000 / 60;
// An open road: beside the map's first vehicle, along its heading (the vehicles taken off the map).
const road = await sim(page, (m) => { const v = m.mounts.find((x) => x.def?.seats?.length) ?? m.mounts[0]; const r = { pos: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }; for (const x of m.mounts) x.pos = { x: -300, y: -50, z: -300 }; return r; });
const start = [-14, 0.3, -1.1];
const seat2 = [+(process.env.S2X ?? -8.5), 0.3, +(process.env.S2Z ?? 3.4)];
console.log(JSON.stringify({ road, start, seat2 }));
await put(null, start); await put(second, seat2);
await look(0, Math.PI / 2, 0); await look(1, Math.atan2(-7.5 - seat2[0], -1.1 - seat2[2]), 0);
await page.evaluate((FT) => { for (let i = 0; i < 90; i++) window.__frameClock.step(FT); }, FT);
await page.evaluate((first) => {
  const v = window.__cs.view; window.__drawnFor = [];
  v.scene.onBeforeCameraRenderObservable.add((cam) => { const i = v.seats.findIndex((s) => s.camera === cam); const a = v.avatars.get(first); if (i >= 0 && a) window.__drawnFor[i] = a.root.getAbsolutePosition().asArray(); });
}, first);
await page.evaluate(() => { window.__autoInput = { forward: 1 }; });
let info;
for (let i = 0; i < +(process.env.FRAMES ?? 75); i++) info = await page.evaluate((FT) => {
  window.__frameClock.step(FT);
  const at = window.__drawnFor[1]; const cam = window.__cs.view.seats[1]?.camera;
  if (at && cam) { const e = cam.globalPosition; const dx = at[0] - e.x, dy = at[1] + 1.0 - e.y, dz = at[2] - e.z; Object.assign(window.__couch.seats[0].seat.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); }
  return { own: window.__drawnFor[0], other: at };
}, FT);
// The judged body for the second player's rounds: the match's record at the screen's view tick (lag compensation),
// drawn over the second player's view as a green outline (feet to head, 0.6 m wide).
const judged = await sim(page, (m, me, vt) => { const t = Math.max(m.tick - 18, Math.min(m.tick, Math.trunc(vt))); const e = m.history[t % m.history.length]; const p = e && e.tick === t ? e.at.get(me.slot) : null; return p ? { t, x: p.x, y: p.y, z: p.z, h: p.h ?? 1.8 } : { t, miss: true, len: m.history.length }; }, await page.evaluate(() => window.__cs.viewTick()));
const box = await page.evaluate(({ j }) => {
  const v = window.__cs.view; const cam = v.seats[1].camera; const c = v.scene.getEngine().getRenderingCanvas().getBoundingClientRect();
  const M = cam.getViewMatrix().multiply(cam.getProjectionMatrix()); const V = cam.position.constructor; const vp = cam.viewport;
  const px = (x, y, z) => { const q = V.TransformCoordinates(new V(x, y, z), M); return [c.left + (vp.x + (q.x + 1) / 2 * vp.width) * c.width, c.top + (1 - vp.y - vp.height + (1 - q.y) / 2 * vp.height) * c.height]; };
  const feet = px(j.x, j.y, j.z), head = px(j.x, j.y + j.h, j.z); const hgt = feet[1] - head[1]; const w = hgt / 3;
  const d = document.createElement('div'); Object.assign(d.style, { position: 'fixed', left: `${feet[0] - w / 2}px`, top: `${head[1]}px`, width: `${w}px`, height: `${hgt}px`, border: '3px dashed #2f2', zIndex: 99999, pointerEvents: 'none', boxSizing: 'border-box' });
  document.body.appendChild(d);
  const vpPx = { x: c.left + vp.x * c.width, y: c.top + (1 - vp.y - vp.height) * c.height, width: vp.width * c.width, height: vp.height * c.height };
  return { feet, head, vpPx };
}, { j: judged });
await page.screenshot({ path: `${OUT}/cmp-${TAG}.png`, clip: box.vpPx });
console.log(JSON.stringify({ TAG, judged, box, info }));
await browser.close();
