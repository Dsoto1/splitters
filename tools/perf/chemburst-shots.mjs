// Pictures of the Goo Gun's and Acid Blaster's bursts (game/chemBurst.ts; docs/LOOK.md, "Goo and acid bursts"), to
// compare two builds: in an offline match (`?test=1`, no bots) the match's own splash (Match.explode, as a round landing)
// goes off by a wall in front of the player, three goo blobs in a row and then an acid bubble a few metres along, each
// pictured as it bursts, a second on and a few seconds on, by day and by night, with Reduce flashing on and off.
// The view is put where each picture wants it (View.setCamera held to that place), so nothing on the map moves.
//
//   node tools/perf/chemburst-shots.mjs     (after `pnpm build`; serves CB_DIST on CB_PORT, default 4898, which must be free)
//   CB_DIST=<build dir>  CB_OUT=<dir>/<prefix> (pictures <prefix>-<time>-<calm|full>-<shot>.jpg)
//   CB_MAP=st_johns  CB_TIMES=day,night  CB_CALM=on,off  CB_QUALITY=high  CB_SIZE=960x540  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.CB_PORT ?? '4898';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.CB_MAP ?? 'st_johns';
const DIST = process.env.CB_DIST ?? 'dist';
const OUT = process.env.CB_OUT ?? 'chemburst-shots/shot';
const TIMES = (process.env.CB_TIMES ?? 'day,night').split(',');
const CALMS = (process.env.CB_CALM ?? 'on,off').split(',');
const QUALITY = process.env.CB_QUALITY ?? 'high';
const [W, H] = (process.env.CB_SIZE ?? '960x540').split('x').map(Number);

try {
  await fetch(CLIENT);
  console.error(`chemburst-shots: something already serves ${CLIENT}; set CB_PORT to a free port`);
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

/** Hold the view at `eye` looking at `look`, your own gun and arms out of the picture. */
const view = (page, eye, look) => page.evaluate(([eye, look]) => {
  const v = window.__cs.view;
  v.__setCamera ??= v.setCamera;
  const dx = look.x - eye.x;
  const dy = look.y - eye.y;
  const dz = look.z - eye.z;
  const yaw = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  v.setCamera = (_e, _y, _p, fov) => v.__setCamera.call(v, eye, yaw, pitch, fov);
  if (!v.__noGun) {
    v.__noGun = true;
    v.scene.onBeforeRenderObservable.add(() => {
      for (const m of v.scene.meshes) if (m.renderingGroupId > 0) m.isVisible = false;
      for (const n of v.scene.transformNodes) if (/^fpArms/.test(n.name)) n.setEnabled(false);
      v.fpBody?.a.root.setEnabled(false);
    });
  }
}, [eye, look]);

/** The match's own splash of `weapon` at `at` (as its round landing there: Match.explode, its event and zone). */
const burst = (page, weapon, at) => page.evaluate(([weapon, at]) => {
  const m = window.__match;
  const me = m.slots[window.__cs.slot];
  const w = [...me.weapons.values()].find((x) => x.def.id === weapon);
  const spec = w.def.projectile;
  m.explode({ id: 9000 + Math.floor(Math.random() * 1000), owner: me.slot, weapon, spec, pos: { ...at }, vel: { x: 0, y: 0, z: 0 } }, at);
}, [weapon, at]);

async function run(browser, time, calm) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(([g, calm]) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('tiletrigger.reduceFlashing', calm === 'on' ? '1' : '0');
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, [QUALITY, calm]);
  if (time === 'night') {
    const body = nightMap();
    await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.addStyleTag({ content: '#hud, .hud, #crosshair, canvas ~ div { visibility: hidden !important; }' });
  for (const w of ['core.goo_gun', 'core.bubble_blaster']) {
    await page.evaluate((w) => window.__give(w), w);
    await page.waitForFunction((w) => [...window.__match.slots[window.__cs.slot].weapons.values()].some((x) => x.def.id === w), w, { timeout: 30000 });
  }
  const prefix = `${OUT}-${time}-${calm === 'on' ? 'calm' : 'full'}`;
  mkdirSync(dirname(prefix), { recursive: true });
  const shot = async (name) => {
    await page.screenshot({ path: `${prefix}-${name}.jpg`, type: 'jpeg', quality: 85, timeout: 300000 });
    console.log(`  ${prefix}-${name}.jpg`);
  };
  // The player held where they spawned; the nearest wall ahead (or 6 m ahead), the splashes a metre short of it, at
  // chest height (a round striking the wall), the acid's 3 m along it.
  const c = await page.evaluate(() => {
    const m = window.__match;
    const me = m.slots[window.__cs.slot];
    const at = { ...me.move.pos };
    const yaw = window.__cs.input.yaw;
    const f = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const eye = { x: at.x, y: at.y + 1.2, z: at.z };
    const hit = window.__cs.view.physics?.raycast(eye, f, 9);
    const d = hit ? Math.max(2.5, hit.dist - 0.25) : 6;
    setInterval(() => {
      me.health = 100;
      me.move.pos = { ...at };
      if (me.move.vel) me.move.vel = { x: 0, y: 0, z: 0 };
    }, 100);
    return { x: at.x + f.x * d, y: at.y, z: at.z + f.z * d, fx: f.x, fz: f.z, wall: !!hit };
  });
  const side = { x: c.fz, z: -c.fx };
  const goo = { x: c.x - side.x * 1.2, y: c.y + 1.1, z: c.z - side.z * 1.2 };
  const acid = { x: c.x + side.x * 2, y: c.y + 0.4, z: c.z + side.z * 2 };
  const mid = { x: c.x + side.x * 0.4, y: c.y + 0.6, z: c.z + side.z * 0.4 };
  const eyeAt = { x: mid.x - c.fx * 4.5, y: c.y + 1.7, z: mid.z - c.fz * 4.5 };
  await view(page, eyeAt, mid);
  await frames(page, 4);
  await shot('0-before');
  for (const [i, dy] of [0, 0.35, -0.3].entries()) {
    await burst(page, 'core.goo_gun', { x: goo.x + side.x * (i - 1) * 0.5, y: goo.y + dy, z: goo.z + side.z * (i - 1) * 0.5 });
    await frames(page, 2);
  }
  await shot('1-goo-burst');
  await burst(page, 'core.bubble_blaster', acid);
  await frames(page, 4);
  await shot('2-acid-burst');
  await page.evaluate(() => (window.__t0 = performance.now()));
  const after = (s) => page.waitForFunction((s) => performance.now() - window.__t0 > s * 1000, s, { timeout: 120000, polling: 100 });
  await after(1.2);
  await shot('3-after-1s');
  await after(4);
  await shot('4-after-4s');
  await view(page, { x: mid.x - c.fx * 1.6 + side.x * 0.01, y: c.y + 4.2, z: mid.z - c.fz * 1.6 }, { x: mid.x, y: c.y, z: mid.z });
  await frames(page, 3);
  await shot('5-top');
  const stats = await page.evaluate(() => {
    const v = window.__cs.view;
    return { splats: v.splats?.count, splashes: v.splashesPlayed, chem: v.chemBurst?.stats ?? null };
  });
  console.log(`  ${time}/${calm}: wall ${c.wall} ${JSON.stringify(stats)}`);
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
for (const time of TIMES) {
  for (const calm of CALMS) {
    console.log(`${time}, Reduce flashing ${calm}`);
    await run(browser, time, calm).catch((e) => console.log(`  ${time}/${calm} failed: ${e.message}`));
  }
}
await browser.close();
stop();
process.exit(0);
