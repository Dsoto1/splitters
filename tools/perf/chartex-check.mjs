// Characters' maps by distance (content/characterTextures.ts; docs/perf/2026-12-03-perf-round5.md): does swapping a body
// between its 1024 and 2048 maps change what is drawn, and from how far? An offline match is paused (the render loop
// stopped), the camera put at a distance in front of a character, and the same frame drawn with each map; the pictures
// are compared pixel by pixel. Where nothing changes, a swap can't be seen (SAME_MIPS).
//
//   node tools/perf/chartex-check.mjs            (after `pnpm build`; serves the build on CHECK_PORT, default 4893)
//   CHECK_MAP=st_johns  CHECK_BOTS=6  CHECK_GRAPHICS=high  CHECK_SIZE=1280x720  CHECK_DSF=2 (device scale factor)
//   CHECK_DIST=1.5,2.5,4,7,10,14 (m)  CHECK_SHOTS=<dir> (the pictures, and the differences)  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.CHECK_PORT ?? '4893';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.CHECK_MAP ?? 'st_johns';
const BOTS = Number(process.env.CHECK_BOTS ?? 6);
const GRAPHICS = process.env.CHECK_GRAPHICS ?? 'high';
const [VW, VH] = (process.env.CHECK_SIZE ?? '1280x720').split('x').map(Number);
const DSF = Number(process.env.CHECK_DSF ?? 2);
const DISTS = (process.env.CHECK_DIST ?? '1.5,2.5,4,7,10,14').split(',').map(Number);
const SHOTS = process.env.CHECK_SHOTS;

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
await ctx.addInitScript((g) => {
  try {
    localStorage.setItem('tiletrigger.graphics', g);
    localStorage.setItem('cs.mapVote', '0');
  } catch {}
}, GRAPHICS);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=${BOTS}`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
// Every body built and its maps in.
await page.waitForFunction(() => [...window.__cs.view.avatars.values()].filter((a) => a.anim?.ch && !a.hiddenSelf).length >= 2, null, { timeout: 300000, polling: 1000 });
await sleep(5000);

// Pause: the render loop stopped, the nearest character with a capped map chosen, everything else hidden.
const who = await page.evaluate(async () => {
  const v = window.__cs.view;
  const engine = v.scene.getEngine();
  engine.stopRenderLoop();
  const mgr = window.__charTexturesMgr;
  for (const a of v.avatars.values()) {
    if (!a.anim?.ch || a.hiddenSelf) continue;
    // A body with a capped map (a Meshy look): put it on its 1024 copy first.
    if (await mgr.swapForTool(a.anim.ch.meshes, false)) {
      window.__check = a;
      for (const b of v.avatars.values()) if (b !== a) b.root.setEnabled(false);
      return a.anim.ch.root.name;
    }
  }
  return null;
});
if (!who) {
  console.log('no character with a capped map in view');
  process.exit(1);
}
console.log(`body: ${who}`);

const shot = async (d, sharp) => {
  await page.evaluate(
    async ({ d, sharp }) => {
      const v = window.__cs.view;
      const a = window.__check;
      await window.__charTexturesMgr.swapForTool(a.anim.ch.meshes, sharp);
      const p = a.root.getAbsolutePosition();
      const yaw = a.root.rotation.y;
      const cam = v.scene.activeCamera;
      // In front of the body, at chest height, looking at it (the camera's parent cleared: the view root follows the player).
      cam.parent = null;
      cam.position.set(p.x + Math.sin(yaw) * d, p.y + 1.3, p.z + Math.cos(yaw) * d);
      cam.setTarget(new cam.position.constructor(p.x, p.y + 1.1, p.z));
      // The same frame drawn a few times (cascades and caches settle).
      for (let i = 0; i < 3; i++) v.scene.render();
    },
    { d, sharp },
  );
  return page.screenshot({ type: 'png' });
};

const { PNG } = await import('pngjs').catch(() => ({ PNG: null }));
const rows = [];
for (const d of DISTS) {
  const low = await shot(d, false);
  const hi = await shot(d, true);
  let changed = null;
  let maxDiff = null;
  if (PNG) {
    const a = PNG.sync.read(low);
    const b = PNG.sync.read(hi);
    changed = 0;
    maxDiff = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const m = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
      if (m > 2) changed++;
      if (m > maxDiff) maxDiff = m;
    }
  }
  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    writeFileSync(`${SHOTS}/chartex-${d}m-1024.png`, low);
    writeFileSync(`${SHOTS}/chartex-${d}m-2048.png`, hi);
  }
  rows.push({ d, changed, maxDiff });
  console.log(`${d} m: pixels changed (more than 2 levels) ${changed}, largest change ${maxDiff}`);
}
await browser.close();
stop();
process.exit(0);
