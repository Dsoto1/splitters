// PROTO art01-a (proto/art01-study, never merged): pictures of maps/art01_study.json through the client's own renderer,
// on the stops of tools/proto/art01a-paths.mjs, placed the way lane B's tools/perf/art-baseline.mjs places its seats
// (same URL, same placement, same viewport), so lane B's `--map art01_study --path <file> --shots` gives the same views.
//   pnpm build && (cd packages/client && pnpm exec vite preview --port 4893 --strictPort --host 127.0.0.1 &)
//   node tools/proto/art01-study-pictures.mjs --out <raw dir> [--quality high|medium|low] [--fine] [--size 960x540]
//        [--seats 1|2] [--stops approach,near] [--quads jp,sp] [--tag name] [--weapon]
//        [--swap {"core.river_silt":"core.study_silt_r1"}]   round two: draw one ground as another (no spaces in the JSON)
// Differences from lane B's shots, on purpose: the first-person weapon is hidden (it covers the ground), --fine paints
// the three samples at 256 px. Light: the map's own (clear sky, no day cycle in ?test=1), nothing forced.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { Q, stops } from './art01a-paths.mjs';
const a = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => { const [k, ...v] = s.trim().split(' '); return [k, v.join(' ') || true]; }));
const base = a.base ?? 'http://127.0.0.1:4893', out = a.out ?? '/tmp/art01a-raw', quality = a.quality ?? 'high';
const [w, h] = (a.size ?? '960x540').split('x').map(Number);
const seats = Number(a.seats ?? 1);
const tag = a.tag ?? `${quality}${a.fine ? '-256' : ''}${seats > 1 ? '-2v' : ''}${a.size ? '-' + a.size : ''}`;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
await ctx.addInitScript(([g, fine, weapon, tints, swap]) => {
  globalThis.__art01Fine = fine; globalThis.__art01Weapon = weapon; if (tints) globalThis.__art01Tints = tints; if (swap) globalThis.__art01Swap = swap;
  try {
    localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1');
  } catch {}
}, [quality, !!a.fine, !!a.weapon, a.tints ? JSON.parse(a.tints) : null, a.swap ? JSON.parse(a.swap) : null]);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}/?test=1&seed=1&god=1&offline=art01_study&gamemode=core.tdm&bots=1&seats=${seats}`);
await page.waitForFunction(() => window.__cs?.view && window.__cs.local && window.__sim, null, { timeout: 600000 });
await page.waitForFunction(() => window.__cs.view.prewarmed !== false, null, { timeout: 600000 }).catch(() => {});
// Nobody else (as lane B's tool): the bots out for good, our seats unhurt. Then, for these pictures only: no clouds
// (their shadows drift, so a tint and a pattern courtyard would not be lit alike) and no characters or held weapon drawn.
await page.evaluate(async (q) => {
  const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
  await window.__sim.eval(((m, _me, keep) => {
    for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
    for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
    return 1;
  }).toString(), slots);
  const v = window.__cs.view;
  v.setWeather({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q);
  if (!window.__art01Weapon) v.scene.onBeforeRenderObservable.add(() => {
    for (const m of v.scene.meshes) if (m.skeleton && m.isVisible) m.isVisible = false;
    for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false;
  });
}, quality);
await page.evaluate(() => new Promise((r) => setTimeout(r, 8000)));
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, #fight-hint { display: none !important; }' });
const want = a.stops ? String(a.stops).split(',') : null, quads = a.quads ? String(a.quads).split(',') : Object.keys(Q);
for (const qk of quads) for (const stop of stops(Q[qk])) {
  if (want && !want.includes(stop.name)) continue;
  await page.evaluate(async ([stop, weapon]) => {
    const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
    const place = () => window.__sim.eval(((m, _me, a) => {
      for (const [s, q, hold] of a) {
        const c = m.slots[s]; if (!c) continue;
        const at = hold ? null : m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 4, y: 10, z: 4 });
        c.move = { ...c.move, pos: at ? { x: at.x, y: at.y + 0.05, z: at.z } : { x: q[0], y: q[1], z: q[2] }, velY: 0, grounded: !hold };
        c.health = 100;
      }
      return 1;
    }).toString(), slots.map((s) => [s, stop.pos, !!stop.hold]));
    const i2 = window.__couch?.seats?.[0]?.seat.input;
    const pose = async () => { await place(); window.__cs.input.yaw = stop.yaw; window.__cs.input.pitch = stop.pitch; if (i2) { i2.yaw = stop.yaw; i2.pitch = stop.pitch; } };
    await pose();
    clearInterval(window.__hold); window.__hold = stop.hold ? setInterval(() => void place(), 120) : null;
    const v = window.__cs.view;
    const frames = async (n) => { const f0 = v.scene.getFrameId(); while (v.scene.getFrameId() < f0 + n) await new Promise((r) => setTimeout(r, 100)); };
    await frames(12); await pose();
    await frames(10);
    const p = v.scene.activeCamera?.globalPosition ?? v.camera.globalPosition;
    window.__lastCam = [p.x, p.y, p.z, v.scene.activeCamera?.fov ?? v.camera.fov];
  }, [stop, !!a.weapon]);
  const cam = await page.evaluate(() => window.__lastCam.map((x) => Math.round(x * 100) / 100));
  const file = `${out}/${tag}-${stop.name}-${qk}.png`;
  await page.screenshot({ path: file });
  console.log(file, 'camera', JSON.stringify(cam));
}
await browser.close();
