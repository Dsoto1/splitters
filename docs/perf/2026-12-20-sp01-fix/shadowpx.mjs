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
browser.newContext = async (o) => { const c = await orig(o); await c.addInitScript(() => localStorage.setItem('tiletrigger.graphics', 'high')); return c; };
const { page, second, put, look } = await splitRide(browser, process.env.MAP ?? 'cedar_lane', { assist: 'off', gamemode: 'core.deathmatch', stepped: true });
const first = await page.evaluate(() => window.__cs.slot);
await sim(page, (m, me, who) => { for (const c of [me, m.slots[who]]) c.health = 1e6; for (const c of m.combatants()) if (c.bot) c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; }, second);
await page.keyboard.press('KeyH');
await page.waitForFunction(() => window.__cs.thirdPerson(), null, { timeout: 180000, polling: 1000 });
await page.evaluate(() => window.__frameClock.freeze());
const FT = 1000 / 60;
// An open road: beside the map's first vehicle, along its heading (the vehicles taken off the map).
const road = await sim(page, (m) => { const v = m.mounts.find((x) => x.def?.seats?.length) ?? m.mounts[0]; const r = { pos: [v.pos.x, v.pos.y, v.pos.z], yaw: v.yaw }; for (const x of m.mounts) x.pos = { x: -300, y: -50, z: -300 }; return r; });
if (process.env.REV) road.yaw += Math.PI;
const s0 = Math.sin(road.yaw), k0 = Math.cos(road.yaw);
const back = +(process.env.BACK ?? 6);
const start = [road.pos[0] + k0 * 2.5 - s0 * back, road.pos[1] + 0.3, road.pos[2] - s0 * 2.5 - k0 * back];
const seat2 = [start[0] + s0 * +(process.env.AHEAD ?? 9.5) - k0 * +(process.env.SIDE ?? 5), start[1], start[2] + k0 * +(process.env.AHEAD ?? 9.5) + s0 * +(process.env.SIDE ?? 5)];
console.log(JSON.stringify({ road, start, seat2 }));
await put(null, start); await put(second, seat2);
await look(0, road.yaw, +(process.env.PITCH ?? 0)); await look(1, Math.atan2(start[0] - seat2[0], start[2] - seat2[2]), 0);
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
// Three draws of this same frame (no game step between): as is; the body hidden from the cameras only (its shadow
// stays); the body away for the whole draw (no body, no shadow).
await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) if (el.children.length === 0 && /^Cedar Lane\./.test(el.textContent ?? '')) { let p = el; for (let k = 0; k < 1 && p.parentElement && p.parentElement !== document.body; k++) p = p.parentElement; p.style.visibility = 'hidden'; } });
await page.evaluate((first) => {
  const v = window.__cs.view; const root = v.avatars.get(first).root; window.__mode = 0; const held = [];
  v.scene.onBeforeCameraRenderObservable.add(() => { if (window.__mode !== 1) return; for (const m of root.getChildMeshes(false)) { held.push([m, m.layerMask]); m.layerMask = 0; } });
  v.scene.onAfterCameraRenderObservable.add(() => { for (const [m, k] of held.splice(0)) m.layerMask = k; });
  v.scene.onBeforeRenderObservable.add(() => { if (window.__mode === 2) { root.position.y -= 1000; root.computeWorldMatrix(true); for (const n of root.getDescendants(false)) n.computeWorldMatrix?.(true); } });
  v.scene.onAfterRenderObservable.add(() => { if (window.__mode === 2) { root.position.y += 1000; root.computeWorldMatrix(true); for (const n of root.getDescendants(false)) n.computeWorldMatrix?.(true); } });
}, first);
// Where the body is as each shadow map draws it: a skinned mesh's world position read inside each map's draw
// (after the view's own shift), against each view's pose.
const inMaps = await page.evaluate((first) => {
  const v = window.__cs.view; const at = v.atmosphere; const root = v.avatars.get(first).root;
  const skin = root.getChildMeshes(false).find((m) => m.skeleton) ?? root.getChildMeshes(false)[0];
  const out = []; const obs = [];
  const watch = (map, name) => { obs.push([map, map.onBeforeRenderObservable.add(() => { const t = skin.getWorldMatrix().getTranslation(); const r = root.getWorldMatrix().getTranslation(); out.push({ name, skin: [t.x, t.z].map((x) => +x.toFixed(3)), root: [r.x, r.z].map((x) => +x.toFixed(3)) }); })]); };
  const main = at.shadows?.getShadowMap(); if (main) watch(main, 'main (seat 1)');
  for (const [cam, gen] of at.seatShadows ?? []) watch(gen.getShadowMap(), 'seat ' + (v.seats.findIndex((s) => s.camera === cam) + 1));
  v.scene.render();
  for (const [map, o] of obs) map.onBeforeRenderObservable.remove(o);
  const after = root.getWorldMatrix().getTranslation();
  return { skinMesh: skin.name, maps: out, rootAfter: [after.x, after.z].map((x) => +x.toFixed(3)), drawnFor: window.__drawnFor.map((p) => [p[0], p[2]].map((x) => +x.toFixed(3))) };
}, first);
console.log(JSON.stringify({ inMaps }));
for (const [mode, name] of [[0, 'all'], [1, 'nobody'], [2, 'none']]) {
  await page.evaluate((mode) => { window.__mode = mode; window.__cs.view.scene.render(); }, mode);
  await page.screenshot({ path: `${OUT}/sh-${name}-${TAG}.png` });
}
const proj = await page.evaluate(() => {
  const v = window.__cs.view; const e = v.scene.getEngine(); const w = e.getRenderWidth(), h = e.getRenderHeight();
  return v.seats.map((s, i) => { const cam = s.camera; const V = cam.position.constructor; const M = cam.getViewMatrix().constructor; const g = cam.viewport.toGlobal(w, h);
    const px = (p, y) => { const q = V.Project(new V(p[0], p[1] + y, p[2]), M.Identity(), cam.getViewMatrix().multiply(cam.getProjectionMatrix()), g); return [+(q.x / w).toFixed(4), +(q.y / h).toFixed(4)]; };
    return { seat: i, ownFeet: px(window.__drawnFor[0], 0), otherFeet: px(window.__drawnFor[1], 0), ownChest: px(window.__drawnFor[0], 1.1), otherChest: px(window.__drawnFor[1], 1.1) }; });
});
await page.screenshot({ path: `${OUT}/sp01-${TAG}.png` });
console.log(JSON.stringify({ TAG, proj, info, sun: await page.evaluate(() => { const d = window.__cs.view.atmosphere.sun.direction; return [d.x, d.y, d.z]; }) }));
await browser.close();
