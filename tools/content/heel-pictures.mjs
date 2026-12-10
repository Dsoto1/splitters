// Pictures of one or more looks' feet (docs/CHARACTERS.md, "Heels"): the character viewer (`?mode=characters`) with
// just those looks, each pictured from the side and the front, whole body and close on the feet, standing (Idle) and
// mid-walk (Walk, a few moments a stride apart), to compare two builds.
//
//   node tools/content/heel-pictures.mjs <build dir> <out prefix> [look ids, default core.afropi]
//   (serves the build on HEEL_PORT, default 4898, which must be free; CHROMIUM=<path>)
//   HEEL_QUICK=1: standing, side on the feet only (a look over the roster for heeled shoes)
// Pictures: <out prefix>-<look>-<stand|walk1|walk2|walk3>-<side|front>{,-feet}.jpg
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const [DIST, OUT, LOOKS = 'core.afropi'] = process.argv.slice(2);
if (!DIST || !OUT) {
  console.error('usage: node tools/content/heel-pictures.mjs <build dir> <out prefix> [look ids]');
  process.exit(2);
}
const PORT = process.env.HEEL_PORT ?? '4898';
const CLIENT = `http://127.0.0.1:${PORT}`;
try {
  await fetch(CLIENT);
  console.error(`heel-pictures: something already serves ${CLIENT}; set HEEL_PORT to a free port`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
mkdirSync(dirname(OUT), { recursive: true });

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
for (const look of LOOKS.split(',')) {
  const page = await browser.newPage({ viewport: { width: 720, height: 900 } });
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?mode=characters&looks=${look}&creatures=0&x=0&dist=3`);
  await page.waitForFunction(() => window.__charsReady, null, { timeout: 600000, polling: 500 });
  await page.addStyleTag({ content: '#char-panel { display: none !important; }' });
  const frames = (n) => page.evaluate((n) => new Promise((res) => {
    const sc = window.__charCamera.getScene();
    let k = 0;
    const o = sc.onAfterRenderObservable.add(() => {
      if (++k >= n) {
        sc.onAfterRenderObservable.remove(o);
        res();
      }
    });
  }), n);
  // The animators' clocks are the page's: frames here take a while, so each pose is held by pausing the clips.
  const hold = (on) => page.evaluate((on) => {
    for (const g of window.__charCamera.getScene().animationGroups) on ? g.pause() : g.play(true);
    window.__charCamera.getScene().animationsEnabled = !on;
  }, on);
  const cam = (alpha, beta, radius, y) => page.evaluate(([a, b, r, y]) => {
    const c = window.__charCamera;
    c.alpha = a;
    c.beta = b;
    c.radius = r;
    c.target.set(0, y, 0);
  }, [alpha, beta, radius, y]);
  const views = [
    ['side', Math.PI, 1.45, 2.9, 0.92],
    ['front', Math.PI / 2, 1.45, 2.9, 0.92],
    ['side-feet', Math.PI, 1.5, 0.9, 0.12],
    ['front-feet', Math.PI / 2, 1.45, 0.9, 0.12],
  ];
  const poses = [
    ['stand', 0, 0],
    ['walk1', 1.6, 0.35],
    ['walk2', 1.6, 0.6],
    ['walk3', 1.6, 0.6],
  ];
  const quick = process.env.HEEL_QUICK === '1';
  for (const [pose, speed, wait] of quick ? poses.slice(0, 1) : poses) {
    await hold(false);
    await page.evaluate((s) => Object.assign(window.__charState, { speed: s, moveAngle: 0, airborne: false, alive: true, celebrate: false }), speed);
    await frames(speed ? 30 : 20);
    if (wait) {
      const t0 = Date.now();
      await page.waitForFunction(([t0, w]) => Date.now() - t0 > w * 1000, [t0, wait], { polling: 50 });
    }
    await hold(true);
    for (const [name, a, b, r, y] of quick ? views.filter((v) => v[0] === 'side-feet') : views) {
      await cam(a, b, r, y);
      await frames(2);
      const path = `${OUT}-${look.replace(/^core\./, '')}-${pose}-${name}.jpg`;
      await page.screenshot({ path, type: 'jpeg', quality: 85 });
      console.log(`  ${path}`);
    }
  }
  await page.close();
}
await browser.close();
stop();
process.exit(0);
