// PROTO art02-a / art03-a (proto/art02-study, never merged): pictures of maps/art02_study.json (or _cut) through the
// client's own renderer, on the stops of docs/design/art/art02a-paths (lane B's path format), placed the way lane B's
// tools/perf/art-baseline.mjs places its seats. After proto/art01-study's art01-study-pictures.mjs.
//   pnpm build && (cd packages/client && pnpm exec vite preview --port 4894 --strictPort --host 127.0.0.1 &)
//   node tools/proto/art02-study-pictures.mjs --out <raw dir> [--map art02_study_cut] [--quality high|medium|low] [--fine]
//        [--size 960x540] [--stops outside,inside] [--houses j1,j3] [--tag name]
// The first-person weapon and the characters are hidden; clouds off (their shadows drift). --fine paints the study's
// samples at 256 px.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const base = a.base ?? 'http://127.0.0.1:4894', out = a.out ?? '/tmp/art02a-raw', quality = a.quality ?? 'high', map = a.map ?? 'art02_study';
const [w, h] = (a.size ?? '960x540').split('x').map(Number);
const tag = a.tag ?? `${quality}${a.fine ? '-256' : ''}${a.size ? '-' + a.size : ''}`;
const PATHS = new URL('../../docs/design/art/art02a-paths/', import.meta.url);
const doors = JSON.parse(readFileSync(new URL('doors.json', PATHS), 'utf8'));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
await ctx.addInitScript(([g, fine]) => {
  globalThis.__art02Fine = fine;
  try {
    localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1');
  } catch {}
}, [quality, !!a.fine]);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}/?test=1&seed=1&god=1&offline=${map}&gamemode=core.tdm&bots=1&seats=1`);
await page.waitForFunction(() => window.__cs?.view && window.__cs.local && window.__sim, null, { timeout: 600000 });
await page.waitForFunction(() => window.__cs.view.prewarmed !== false, null, { timeout: 600000 }).catch(() => {});
await page.evaluate(async (q) => {
  const slots = [window.__cs.slot];
  await window.__sim.eval(((m, _me, keep) => {
    for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
    for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
    return 1;
  }).toString(), slots);
  const v = window.__cs.view;
  v.setWeather({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q);
  v.scene.onBeforeRenderObservable.add(() => {
    for (const m of v.scene.meshes) if (m.skeleton && m.isVisible) m.isVisible = false;
    for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false;
  });
}, quality);
await page.evaluate(() => new Promise((r) => setTimeout(r, 8000)));
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, #fight-hint { display: none !important; }' });
const want = a.stops ? String(a.stops).split(',') : null, houses = a.houses ? String(a.houses).split(',') : Object.keys(doors);
for (const k of houses) for (const stop of JSON.parse(readFileSync(new URL(`path-art02_study-${k}.json`, PATHS), 'utf8'))) {
  if (want ? !want.includes(stop.name) : (stop.name === 'cut') !== (map === 'art02_study_cut')) continue;
  let cam;
  for (let attempt = 0; attempt < 10; attempt++) {
  await page.evaluate(async ([stop]) => {
    const slots = [window.__cs.slot];
    const place = () => window.__sim.eval(((m, _me, a) => {
      for (const [s, q, hold] of a) {
        const c = m.slots[s]; if (!c) continue;
        const at = hold ? null : m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 1.5, y: 4, z: 1.5 });
        c.move = { ...c.move, pos: at ? { x: at.x, y: at.y + 0.05, z: at.z } : { x: q[0], y: q[1], z: q[2] }, velY: 0, grounded: !hold };
        c.health = 100;
      }
      return 1;
    }).toString(), slots.map((s) => [s, stop.pos, !!stop.hold]));
    const pose = async () => { await place(); window.__cs.input.yaw = stop.yaw; window.__cs.input.pitch = stop.pitch; };
    await pose();
    clearInterval(window.__hold); window.__hold = stop.hold ? setInterval(() => void place(), 30) : null;
    const v = window.__cs.view;
    const frames = async (n) => { const f0 = v.scene.getFrameId(); while (v.scene.getFrameId() < f0 + n) await new Promise((r) => setTimeout(r, 100)); };
    await frames(12); await pose();
    await frames(10);
    // A held stop (the cut) falls between placements when the sim runs in bursts: place again and take the picture
    // only once the camera sits above the stop's own height.
    if (stop.hold) for (let i = 0; i < 60; i++) {
      await pose(); await frames(2);
      const y = (v.scene.activeCamera?.globalPosition ?? v.camera.globalPosition).y;
      if (y > stop.pos[1] + 1.2) break;
    }
    const p = v.scene.activeCamera?.globalPosition ?? v.camera.globalPosition;
    window.__lastCam = [p.x, p.y, p.z, v.scene.activeCamera?.fov ?? v.camera.fov];
  }, [stop]);
  cam = await page.evaluate(() => window.__lastCam.map((x) => Math.round(x * 100) / 100));
  if (!stop.hold || cam[1] > stop.pos[1] + 1.4) break;
  console.log('held stop not settled, again', k, cam[1]);
  }
  const file = `${out}/${tag}-${stop.name}-${k}.png`;
  await page.screenshot({ path: file });
  console.log(file, 'camera', JSON.stringify(cam));
}
await browser.close();
