// Far explosions (docs/perf/2026-12-07-big-battles.md, "Step 6"; game/frameGovernor.ts farBlastShare): what a barrage
// of explosions 30-75 m off costs with the frame governor at its full level, the old way (`?perfoff=farblast`: far ones
// stepped every second or third frame, every particle) against the new (every frame in view, fewer, larger particles
// far off), and pictures of one 55 m off both ways.
//
// A 96 m map made in MapMaker and played with its Test (`?test=1`, `?govern=1`); you stand at one end looking down it.
// The page's clock is frozen and stepped 30 frames a second (e2e/frameClock.mjs), so both ways see the same blasts at
// the same frames. A blast every BLAST_EVERY frames (6 a second by default) at 30-75 m in a 40° cone ahead, from a
// fixed sequence. Per frame: the effects' own update (script ms, real time), the frame's real time with the GPU waited
// for (SwiftShader: the CPU drawing pixels, so compare it between the two ways only), the effects playing, their
// particles alive, and their steps taken and put off.
//
//   node tools/perf/far-blast-cost.mjs   (after `pnpm build`; serves the build on BLAST_PORT, default 4897, which must be free)
//   BLAST_RUNS=2 (each way, alternating)  BLAST_FRAMES=300  BLAST_EVERY=5  BLAST_SIZE=640x360  BLAST_GRAPHICS=high
//   BLAST_SHOTS=<dir>  also the pictures (a 960x540 view at device scale 2): <dir>/far-blast-before-after.jpg (six
//     consecutive frames of a blast 55 m off, before above, after below) and <dir>/far-blast-look.jpg (one frame
//     0.4 s in, before | after), each a BLAST_CROP (96) px square round the blast; BLAST_SHOTS_ONLY=1 skips the measuring.  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { installFrameClock } from '../../e2e/frameClock.mjs';

const PORT = process.env.BLAST_PORT ?? '4897';
const CLIENT = `http://127.0.0.1:${PORT}`;
const RUNS = Number(process.env.BLAST_RUNS ?? 2);
const FRAMES = Number(process.env.BLAST_FRAMES ?? 300);
const EVERY = Number(process.env.BLAST_EVERY ?? 5);
const [VW, VH] = (process.env.BLAST_SIZE ?? '640x360').split('x').map(Number);
const GRAPHICS = process.env.BLAST_GRAPHICS ?? 'high';
const SHOTS = process.env.BLAST_SHOTS;
const SHOTS_ONLY = !!process.env.BLAST_SHOTS_ONLY;
/** The pictures' square round the blast (CSS px of the 960x540 view). */
const CROP = Number(process.env.BLAST_CROP ?? 96);
const WAYS = { before: '&perfoff=farblast', after: '' };

try {
  await fetch(CLIENT);
  console.error(`far-blast-cost: something already serves ${CLIENT}; set BLAST_PORT to a free port`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);

/** A page playing the 96 m map with the governor held at 1, you at (0, 0, 40) looking down -Z, its clock frozen. */
async function open(query, size, scale) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale });
  await ctx.addInitScript((g) => {
    // (The real clock, kept before the frame clock takes performance.now over.)
    window.__realNow = performance.now.bind(performance);
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  }, GRAPHICS);
  await ctx.addInitScript(installFrameClock);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  page.on('dialog', (d) => void d.accept().catch(() => {}));
  await page.goto(`${CLIENT}/?mode=editor&test=1&govern=1${query}`);
  await page.waitForFunction(() => window.__editor, null, { timeout: 120000 });
  // (MapMaker's File → New map…, 96 m, empty: an open field, nothing between you and the blasts.)
  if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn');
  await page.click('#ed-new');
  await page.click('#ed-new-sizes [data-size="96"]');
  await page.selectOption('#ed-new-start', 'empty');
  await page.click('#ed-new-create');
  await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1, null, { timeout: 10000 });
  await page.evaluate(() => document.getElementById('ed-test').click());
  await page.waitForFunction(() => window.__cs?.local && window.__testStartMs, null, { timeout: 240000 });
  await page.evaluate(() => {
    if (document.pointerLockElement) document.exitPointerLock();
    window.__cs.input.setTouchEngaged(true);
  });
  await sim(page, (m, me) => {
    clearInterval(self.__fbPin);
    const pin = () => {
      me.move = { ...me.move, pos: { x: 0, y: 0.05, z: 40 }, velY: 0, vx: 0, vz: 0, grounded: true };
      me.maxHealth = me.health = 100000;
      for (const [i, b] of m.combatants().filter((c) => c.bot).entries()) b.move = { ...b.move, pos: { x: 44, y: 0, z: -44 + i * 2 }, velY: 0, grounded: true };
    };
    pin();
    self.__fbPin = setInterval(pin, 1000 / 60);
  });
  await page.evaluate(() => Object.assign(window.__cs.input, { yaw: Math.PI, pitch: -0.02 }));
  await page.waitForFunction(() => Math.abs(window.__cs.view.cameraPosition().z - 40) < 0.4 && !!window.__cs.view.prewarmed && window.__cs.view.vfx, null, { timeout: 180000 });
  // The explosions' pack in and its shaders built (one played out of sight first).
  await page.evaluate(() => window.__cs.view.explosion({ x: 0, y: -50, z: -40 }, 4.5, 'core.launcher'));
  await sleep(3000);
  await page.evaluate(() => {
    const canvas = window.__cs.view.scene.getEngine().getRenderingCanvas();
    for (const el of document.body.querySelectorAll('body > *')) if (!el.contains(canvas)) el.style.visibility = 'hidden';
    window.__frameClock.freeze();
    for (let i = 0; i < 90; i++) window.__frameClock.step(1000 / 30);
  });
  return { ctx, page };
}

/** The barrage measured (in the page). */
async function measure(page) {
  return page.evaluate(
    ([frames, every]) => {
      const v = window.__cs.view;
      const vfx = v.vfx;
      const now = window.__realNow;
      let fxMs = 0;
      const up = vfx.update.bind(vfx);
      vfx.update = (dt) => {
        const a = now();
        up(dt);
        fxMs += now() - a;
      };
      const gl = v.scene.getEngine()._gl;
      const px = new Uint8Array(4);
      let seed = 1234567;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      vfx.seedDraws(99);
      const st0 = vfx.stepped;
      const sk0 = vfx.skipped;
      let frameMs = 0;
      let particles = 0;
      let peakParticles = 0;
      let playing = 0;
      let blasts = 0;
      for (let f = 0; f < frames; f++) {
        if (f % every === 0) {
          const a = (rnd() - 0.5) * 0.7;
          const d = 30 + rnd() * 45;
          v.explosion({ x: Math.sin(a) * d, y: 0.3, z: 40 - Math.cos(a) * d }, 3 + rnd() * 2.5, 'core.launcher');
          blasts++;
        }
        const t = now();
        window.__frameClock.step(1000 / 30);
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        frameMs += now() - t;
        const n = vfx.particles;
        particles += n;
        peakParticles = Math.max(peakParticles, n);
        playing += vfx.count;
      }
      vfx.update = up;
      return { frames, blasts, fxMsPerFrame: fxMs / frames, frameMs: frameMs / frames, particlesPerFrame: particles / frames, peakParticles, playingPerFrame: playing / frames, steppedPerFrame: (vfx.stepped - st0) / frames, skippedPerFrame: (vfx.skipped - sk0) / frames };
    },
    [FRAMES, EVERY],
  );
}

const results = { before: [], after: [] };
if (!SHOTS_ONLY) {
  for (let r = 0; r < RUNS; r++) {
    for (const way of r % 2 ? ['after', 'before'] : ['before', 'after']) {
      const { ctx, page } = await open(WAYS[way], [VW, VH], 1);
      const m = await measure(page);
      results[way].push(m);
      console.log(`${way} run ${r + 1}: ${JSON.stringify(m)}`);
      await ctx.close();
    }
  }
  const avg = (list, k) => list.reduce((a, x) => a + x[k], 0) / Math.max(1, list.length);
  for (const k of ['fxMsPerFrame', 'frameMs', 'particlesPerFrame', 'peakParticles', 'playingPerFrame', 'steppedPerFrame', 'skippedPerFrame']) console.log(`${k.padEnd(18)} before ${avg(results.before, k).toFixed(2).padStart(9)}   after ${avg(results.after, k).toFixed(2).padStart(9)}`);
}

if (SHOTS) {
  mkdirSync(SHOTS, { recursive: true });
  const at = { x: 0, y: 0.3, z: 40 - 55 };
  const shots = {};
  for (const way of ['before', 'after']) {
    const { ctx, page } = await open(WAYS[way], [960, 540], 2);
    // A blast 55 m off, seeded; 12 frames in (0.4 s), six frames in a row, each the canvas cropped round the blast.
    shots[way] = await page.evaluate(([at, cropPx]) => {
      const v = window.__cs.view;
      v.vfx.seedDraws(4242);
      v.explosion(at, 4.5, 'core.launcher');
      const canvas = v.scene.getEngine().getRenderingCanvas();
      const p = v.project({ ...at, y: at.y + 2 });
      const k = canvas.width / canvas.clientWidth;
      const side = Math.round(cropPx * k);
      const cx = Math.round(p.x * k - side / 2);
      const cy = Math.round(p.y * k - side / 2);
      const crop = () => {
        const c = document.createElement('canvas');
        c.width = c.height = side;
        c.getContext('2d').drawImage(canvas, cx, cy, side, side, 0, 0, side, side);
        return c.toDataURL('image/png');
      };
      const out = [];
      for (let f = 1; f <= 17; f++) {
        window.__frameClock.step(1000 / 30);
        if (f >= 12) out.push(crop());
      }
      return { side, frames: out, distance: Math.hypot(v.cameraPosition().x - at.x, v.cameraPosition().z - at.z) };
    }, [at, CROP]);
    console.log(`  ${way}: ${shots[way].frames.length} frames, ${shots[way].distance.toFixed(1)} m off`);
    await ctx.close();
  }
  // Composed in a page: the strip (before above, after below) and the one-frame look (before | after), as JPEG.
  const ctx = await browser.newContext({ viewport: { width: 400, height: 300 } });
  const page = await ctx.newPage();
  const jpgs = await page.evaluate(async (shots) => {
    const load = (src) => new Promise((res) => {
      const i = new Image();
      i.onload = () => res(i);
      i.src = src;
    });
    // (Drawn at twice the size: a blast 55 m off is small.)
    const s = shots.before.side * 2;
    const gap = 6;
    const label = 34;
    const compose = async (rows, cols, pick, titles) => {
      const c = document.createElement('canvas');
      c.width = cols * s + (cols - 1) * gap + label;
      c.height = rows * s + (rows - 1) * gap;
      const g = c.getContext('2d');
      g.fillStyle = '#111';
      g.fillRect(0, 0, c.width, c.height);
      for (let r = 0; r < rows; r++) {
        for (let k = 0; k < cols; k++) g.drawImage(await load(pick(r, k)), label + k * (s + gap), r * (s + gap), s, s);
      }
      g.fillStyle = '#eee';
      g.font = 'bold 22px sans-serif';
      for (const [i, t] of titles.entries()) {
        g.save();
        g.translate(24, i * (s + gap) + s / 2 + (rows === 1 ? 0 : 0));
        g.rotate(-Math.PI / 2);
        g.textAlign = 'center';
        g.fillText(t, rows === 1 ? -s / 2 + s / 2 : 0, 0);
        g.restore();
      }
      return c.toDataURL('image/jpeg', 0.88);
    };
    const n = shots.before.frames.length;
    const strip = await compose(2, n, (r, k) => (r === 0 ? shots.before : shots.after).frames[k], ['before', 'after']);
    const look = await compose(1, 2, (_r, k) => (k === 0 ? shots.before : shots.after).frames[2], ['before | after']);
    return { strip, look };
  }, shots);
  writeFileSync(`${SHOTS}/far-blast-before-after.jpg`, Buffer.from(jpgs.strip.split(',')[1], 'base64'));
  writeFileSync(`${SHOTS}/far-blast-look.jpg`, Buffer.from(jpgs.look.split(',')[1], 'base64'));
  console.log(`pictures: ${SHOTS}/far-blast-before-after.jpg, ${SHOTS}/far-blast-look.jpg`);
  await ctx.close();
}
await browser.close();
process.exit(0);
