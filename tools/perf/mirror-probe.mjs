// The water mirror, probed in a running match (docs/core-feel/2026-12-11-review.md, section 7): you are held 25 m from the
// mirrored water and turned through eight directions; for each, the frames the mirror was drawn in, and a picture.
//   node tools/perf/mirror-probe.mjs <dir for pictures>     (after `pnpm build`; CHROMIUM=<path>)
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = 4899, OUT = process.argv[2];
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
await sleep(5000);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('page error', e.message));
await page.goto(`http://127.0.0.1:${PORT}/?offline=st_johns&gamemode=core.tdm&bots=0&test=1&sim=main`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
await sleep(20000);
const info = await page.evaluate(() => {
  const scene = window.__cs.view.scene;
  const mirror = scene.customRenderTargets.find((t) => t.name === 'waterMirror');
  const waters = scene.meshes.filter((m) => m.material?.name?.startsWith('liquid_')).map((m) => { const b = m.getBoundingInfo().boundingBox; return { name: m.name, mat: m.material.name, c: [b.centerWorld.x, b.centerWorld.y, b.centerWorld.z], ext: [b.extendSizeWorld.x, b.extendSizeWorld.z], mirror: !!m.material.options?.defines?.includes('#define MIRROR') }; });
  if (mirror) { window.__mirrorDraws = 0; mirror.onAfterRenderObservable.add(() => window.__mirrorDraws++); }
  return { mirror: !!mirror, waters };
});
console.log(JSON.stringify(info));
const w = info.waters.find((x) => x.mirror) ?? info.waters[0];
if (w) {
  // Stand 25 m to the -z side of the water and sweep the view.
  await page.evaluate((w) => { const me = window.__match.slots[window.__cs.slot]; setInterval(() => { me.health = 100; me.move.pos.x = w.c[0]; me.move.pos.z = w.c[2] - w.ext[1] - 25; me.move.pos.y = w.c[1] + 3; me.move.vel && (me.move.vel.y = 0); }, 30); }, w);
  await sleep(4000);
  for (let k = 0; k < 8; k++) {
    const yaw = (k * Math.PI) / 4;
    await page.evaluate((yaw) => { window.__cs.input.yaw = yaw; window.__cs.input.pitch = 0; }, yaw);
    await sleep(4000);
    const a = await page.evaluate(() => ({ d: window.__mirrorDraws, f: window.__cs.view.scene.getFrameId() }));
    await sleep(6000);
    const b = await page.evaluate(() => ({ d: window.__mirrorDraws, f: window.__cs.view.scene.getFrameId(), rate: window.__cs.view.scene.customRenderTargets.find((t) => t.name === 'waterMirror')?.refreshRate }));
    console.log(`yaw ${(yaw * 180 / Math.PI).toFixed(0)}: mirror drawn in ${b.d - a.d} of ${b.f - a.f} frames, refreshRate ${b.rate}`);
    await page.screenshot({ path: `${OUT}/yaw${k}.png` });
  }
}
await browser.close();
try { process.kill(-server.pid); } catch {}
