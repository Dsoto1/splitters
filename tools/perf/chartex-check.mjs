// Characters' maps by distance (content/characterTextures.ts; docs/perf/2026-12-03-perf-round5.md): does swapping a body
// between its 1024 and 2048 maps change what is drawn, and from how far? An offline match is paused (the render loop
// stopped), the camera put at a distance in front of a character, and the same frame drawn with each map; the pictures
// are compared pixel by pixel. Where nothing changes, a swap can't be seen (SAME_MIPS).
//
//   node tools/perf/chartex-check.mjs            (after `pnpm build`; serves the build on CHECK_PORT, default 4893)
//   CHECK_MAP=st_johns  CHECK_BOTS=6  CHECK_GRAPHICS=high  CHECK_SIZE=1280x720  CHECK_DSF=2 (device scale factor)
//   CHECK_DIST=1.5,2.5,4,7,10,14 (m)  CHECK_SHOTS=<dir> (the pictures, and the differences)  CHROMIUM=<path>
//   CHECK_SHADOWS=1  then the same for the shadows: the paused frame (every character back) drawn with moving casters in
//                    every cascade whose square holds them and only in those read where their shadow lands
//                    (atmosphere.casterDepthTest, `cascadedepth`); the casters drawn and the pixels changed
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
  // The clock held still: swaying grass and water read it, and both pictures of a pair must be the same frame.
  const t = performance.now();
  performance.now = () => t;
  const d0 = Date.now();
  Date.now = () => d0;
  const mgr = window.__charTexturesMgr;
  for (const a of v.avatars.values()) {
    if (!a.anim?.ch || a.hiddenSelf) continue;
    // A body with a capped map (a Meshy look): put it on its 1024 copy first.
    if (await mgr.swapForTool(a.anim.ch.meshes, false)) {
      window.__check = a;
      window.__hidden = [];
      for (const b of v.avatars.values()) if (b !== a && b.root.isEnabled()) (b.root.setEnabled(false), window.__hidden.push(b.root));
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
  lastRect = await page.evaluate(
    async ({ d, sharp }) => {
      const v = window.__cs.view;
      const a = window.__check;
      await window.__charTexturesMgr.swapForTool(a.anim.ch.meshes, sharp);
      // The body put in front of the camera, facing it, `d` m away (the game's frame is stopped: nothing moves it back).
      const cam = v.scene.activeCamera;
      const eye = cam.globalPosition;
      const f = cam.getForwardRay(1).direction;
      const len = Math.hypot(f.x, f.z) || 1;
      a.root.position.set(eye.x + (f.x / len) * d, eye.y - 1.25, eye.z + (f.z / len) * d);
      a.root.rotation.y = Math.atan2(-f.x, -f.z);
      a.root.computeWorldMatrix(true);
      // The same frame drawn a few times (cascades and caches settle).
      for (let i = 0; i < 3; i++) v.scene.render();
      // Where the body is on the screen (its meshes' boxes, projected), in CSS pixels.
      const engine = v.scene.getEngine();
      const w = engine.getRenderWidth();
      const h = engine.getRenderHeight();
      const { min, max } = a.anim.ch.root.getHierarchyBoundingVectors(true);
      const V = min.constructor;
      const vp = cam.viewport.toGlobal(w, h);
      const tm = v.scene.getTransformMatrix();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
        const q = V.Project(new V(x, y, z), a.root.getWorldMatrix().constructor.Identity(), tm, vp);
        x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
      }
      const k = window.innerWidth / w;
      return { x0: x0 * k, y0: y0 * k, x1: x1 * k, y1: y1 * k };
    },
    { d, sharp },
  );
  const png = await page.screenshot({ type: 'png' });
  return { png, rect: lastRect };
};
let lastRect = null;

const { PNG } = await import('pngjs').catch(() => ({ PNG: null }));
const rows = [];
for (const d of DISTS) {
  const { png: low, rect } = await shot(d, false);
  const { png: hi } = await shot(d, true);
  let changed = null;
  let maxDiff = null;
  if (PNG) {
    const a = PNG.sync.read(low);
    const b = PNG.sync.read(hi);
    changed = 0;
    maxDiff = 0;
    // Only within the body's box on the screen (device pixels).
    const x0 = Math.max(0, Math.floor(rect.x0 * DSF)), x1 = Math.min(a.width, Math.ceil(rect.x1 * DSF));
    const y0 = Math.max(0, Math.floor(rect.y0 * DSF)), y1 = Math.min(a.height, Math.ceil(rect.y1 * DSF));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * a.width + x) * 4;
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
  console.log(`${d} m: body ${Math.round((rect.y1 - rect.y0) * DSF)} px tall; pixels changed (more than 2 levels) ${changed}, largest change ${maxDiff}`);
}
if (process.env.CHECK_SHADOWS) {
  const frame = async (on) => {
    const casters = await page.evaluate((on) => {
      const v = window.__cs.view;
      for (const r of window.__hidden) r.setEnabled(true);
      v.atmosphere.casterDepthTest = on;
      let n = 0;
      for (let i = 0; i < 3; i++) {
        v.scene.render();
        n = v.atmosphere.casterCount;
      }
      return n;
    }, on);
    return { png: await page.screenshot({ type: 'png' }), casters };
  };
  // A look across the crowd from the player's own eyes (the body moved back out of the way).
  await page.evaluate(() => window.__check.root.position.set(1e4, -1e4, 1e4));
  const before = await frame(false);
  const after = await frame(true);
  let changed = null;
  if (PNG) {
    const a = PNG.sync.read(before.png);
    const b = PNG.sync.read(after.png);
    changed = 0;
    for (let i = 0; i < a.data.length; i += 4) if (Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2])) > 2) changed++;
  }
  if (SHOTS) {
    writeFileSync(`${SHOTS}/shadows-every-cascade.png`, before.png);
    writeFileSync(`${SHOTS}/shadows-by-depth.png`, after.png);
  }
  console.log(`shadows: casters drawn ${before.casters} → ${after.casters} (every cascade → by depth); pixels changed (more than 2 levels) ${changed}`);
}
await browser.close();
stop();
process.exit(0);
