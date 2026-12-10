// Pictures of a lit oil slick (game/patchFire.ts; docs/LOOK.md, "Burning patches"), to compare two builds: an oil
// patch laid on open ground in front of the player in an offline match (`?test=1`, no bots), lit at its edge, then
// pictured a few seconds into its burn from above, close at eye level and from about 10 m, by day and by night.
// The view is put where each picture wants it (View.setCamera held to that place), so nothing on the map moves.
//
//   node tools/perf/oilfire-shots.mjs     (after `pnpm build`; serves OF_DIST on OF_PORT, default 4897, which must be free)
//   OF_DIST=<build dir>  OF_OUT=<dir>/<prefix> (pictures <prefix>-<time>-<shot>.jpg)
//   OF_MAP=st_johns  OF_TIMES=day,night  OF_QUALITY=high  OF_SIZE=960x540  OF_AT=<seconds after it caught, default 5>
//   OF_QUERY=<more of the page's query, e.g. &perfoff=heathaze>  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.OF_PORT ?? '4897';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.OF_MAP ?? 'st_johns';
const DIST = process.env.OF_DIST ?? 'dist';
const OUT = process.env.OF_OUT ?? 'oilfire-shots/shot';
const TIMES = (process.env.OF_TIMES ?? 'day,night').split(',');
const QUALITY = process.env.OF_QUALITY ?? 'high';
const AT = Number(process.env.OF_AT ?? 5);
const [W, H] = (process.env.OF_SIZE ?? '960x540').split('x').map(Number);

try {
  await fetch(CLIENT);
  console.error(`oilfire-shots: something already serves ${CLIENT}; set OF_PORT to a free port`);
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

function nightMap() {
  const map = JSON.parse(readFileSync(new URL(`../../maps/${MAP}.json`, import.meta.url), 'utf8'));
  map.timeOfDay = 22;
  map.dayCycle = 0;
  return `export default ${JSON.stringify(map)};`;
}

const frames = (page, n) => page.evaluate((n) => new Promise((res) => {
  const sc = window.__cs.view.scene;
  let k = 0;
  const o = sc.onAfterRenderObservable.add(() => {
    if (++k >= n) {
      sc.onAfterRenderObservable.remove(o);
      res();
    }
  });
}), n);

/** Hold the view at `eye` looking at `look` (null: give it back to the player). */
const view = (page, eye, look) => page.evaluate(([eye, look]) => {
  const v = window.__cs.view;
  v.__setCamera ??= v.setCamera;
  if (!eye) {
    v.setCamera = v.__setCamera;
    return;
  }
  const dx = look.x - eye.x;
  const dy = look.y - eye.y;
  const dz = look.z - eye.z;
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  v.setCamera = (_e, _y, _p, fov) => v.__setCamera.call(v, eye, yaw, pitch, fov);
  // Your own gun and arms out of the picture.
  if (!v.__noGun) {
    v.__noGun = true;
    v.scene.onBeforeRenderObservable.add(() => {
      // (The first-person pieces draw in rendering group 1, over the world.)
      for (const m of v.scene.meshes) if (m.renderingGroupId > 0) m.isVisible = false;
      // (Your own arms, which the view poses round the eye.)
      for (const n of v.scene.transformNodes) if (/^fpArms/.test(n.name)) n.setEnabled(false);
      v.fpBody?.a.root.setEnabled(false);
    });
  }
}, [eye, look]);

async function run(browser, time) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, QUALITY);
  if (time === 'night') {
    const body = nightMap();
    await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main${process.env.OF_QUERY ?? ''}`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.addStyleTag({ content: '#hud, .hud, #crosshair, canvas ~ div { visibility: hidden !important; }' });
  const prefix = `${OUT}-${time}`;
  mkdirSync(dirname(prefix), { recursive: true });
  const shot = async (name) => {
    await page.screenshot({ path: `${prefix}-${name}.jpg`, type: 'jpeg', quality: 85, timeout: 300000 });
    console.log(`  ${prefix}-${name}.jpg`);
  };
  // The player held where they spawned; the slick 4 m ahead of them on the ground.
  const c = await page.evaluate(() => {
    const m = window.__match;
    const me = m.slots[window.__cs.slot];
    const at = { ...me.move.pos };
    const yaw = window.__cs.input.yaw;
    const c = { x: at.x + Math.sin(yaw) * 4, y: at.y, z: at.z + Math.cos(yaw) * 4, yaw };
    setInterval(() => {
      me.health = 100;
      me.move.pos = { ...at };
      if (me.move.vel) me.move.vel = { x: 0, y: 0, z: 0 };
    }, 100);
    m.zones = m.zones.filter((z) => Math.hypot(z.pos.x - c.x, z.pos.z - c.z) > 4);
    m.spawnZone({ kind: 'oil', radius: 1.4, seconds: 120 }, { x: c.x, y: c.y + 0.3, z: c.z }, me.slot, 'core.oil_slicker');
    return c;
  });
  await frames(page, 4);
  const fx = Math.sin(c.yaw);
  const fz = Math.cos(c.yaw);
  await view(page, { x: c.x - fx * 3, y: c.y + 1.6, z: c.z - fz * 3 }, { x: c.x, y: c.y + 0.2, z: c.z });
  await frames(page, 3);
  await shot('slick');
  await page.evaluate((c) => {
    window.__match.ignite({ x: c.x - 1.3 * Math.sin(c.yaw), y: c.y + 0.2, z: c.z - 1.3 * Math.cos(c.yaw) }, 0.2);
    window.__lit = performance.now();
  }, c);
  await page.waitForFunction((at) => performance.now() - window.__lit > at * 1000, AT, { timeout: 120000, polling: 100 });
  const shots = [
    ['top', { x: c.x + fx * 0.01, y: c.y + 5.5, z: c.z + fz * 0.01 }, { x: c.x, y: c.y, z: c.z }],
    ['eye', { x: c.x - fx * 3, y: c.y + 1.6, z: c.z - fz * 3 }, { x: c.x, y: c.y + 0.3, z: c.z }],
    ['low', { x: c.x - fx * 2.2, y: c.y + 0.6, z: c.z - fz * 2.2 }, { x: c.x, y: c.y + 0.2, z: c.z }],
    ['far', { x: c.x - fx * 10, y: c.y + 1.7, z: c.z - fz * 10 }, { x: c.x, y: c.y + 0.4, z: c.z }],
  ];
  for (const [name, eye, look] of shots) {
    await view(page, eye, look);
    await frames(page, 3);
    await shot(name);
  }
  const stats = await page.evaluate(() => ({ ...window.__cs.view.fires.stats, burning: window.__cs.view.fires.burning }));
  console.log(`  ${time}: ${JSON.stringify(stats)}`);
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
for (const time of TIMES) {
  console.log(time);
  await run(browser, time).catch((e) => console.log(`  ${time} failed: ${e.message}`));
}
await browser.close();
stop();
process.exit(0);
