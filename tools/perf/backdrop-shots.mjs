// Pictures of the far backdrop, to compare two builds' look (docs/perf/2026-12-09-backdrop.md): an offline match with no
// bots (`?test=1&sim=main`), the camera held at fixed viewpoints (the eye at the spawn nearest the level's edge looking
// straight out across it, and a point high over that edge looking out and down) by day and by night, at each graphics quality.
//
//   node tools/perf/backdrop-shots.mjs     (after `pnpm build`; serves BS_DIST on BS_PORT, default 4897, which must be free)
//   BS_DIST=<build dir>  BS_OUT=<dir>/<prefix> (pictures <prefix>-<time>-<quality>-<spot>.jpg)
//   BS_QUERY=perfoff=…  BS_MAP=st_johns  BS_TIMES=day,night  BS_QUALITIES=low,high  BS_SIZE=960x540  BS_WAIT=20 (s for the models)  CHROMIUM=<path>
//
// Night is the map's own file with its time of day set to 22:00 and no day cycle, served in place of its file (no
// maps/ file is changed).
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.BS_PORT ?? '4897';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.BS_MAP ?? 'st_johns';
const DIST = process.env.BS_DIST ?? 'dist';
const OUT = process.env.BS_OUT ?? 'backdrop-shots/shot';
const TIMES = (process.env.BS_TIMES ?? 'day,night').split(',');
const QUALITIES = (process.env.BS_QUALITIES ?? 'low,high').split(',');
const [W, H] = (process.env.BS_SIZE ?? '960x540').split('x').map(Number);
const WAIT = Number(process.env.BS_WAIT ?? 20);

if (await fetch(CLIENT).then(() => true, () => false)) {
  console.error(`backdrop-shots: something already serves ${CLIENT}; set BS_PORT to a free port`);
  process.exit(2);
}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => {
  try {
    process.kill(-server.pid);
  } catch {}
});
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

function nightMap() {
  const map = JSON.parse(readFileSync(new URL(`../../maps/${MAP}.json`, import.meta.url), 'utf8'));
  map.timeOfDay = 22;
  map.dayCycle = 0;
  return `export default ${JSON.stringify(map)};`;
}

/** Frames drawn from now (SwiftShader: a frame can take seconds). */
const frames = (page, n) =>
  page.evaluate(
    (n) =>
      new Promise((res) => {
        const sc = window.__cs.view.scene;
        let k = 0;
        const o = sc.onAfterRenderObservable.add(() => {
          if (++k >= n) {
            sc.onAfterRenderObservable.remove(o);
            res();
          }
        });
      }),
    n,
  );

async function run(browser, time, quality) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, quality);
  if (time === 'night') await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: nightMap() }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main${process.env.BS_QUERY ? `&${process.env.BS_QUERY}` : ''}`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.addStyleTag({ content: '#hud, .hud, #crosshair, #viewmodel { visibility: hidden !important; }' });
  // The viewpoints, from the spawn's eye and the level's extent; the game's camera held there from now on.
  const spots = await page.evaluate(() => {
    const v = window.__cs.view;
    const scene = v.scene;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y1 = -Infinity;
    for (const m of scene.meshes) {
      if (!m.name.startsWith('map_') || !m.isEnabled() || !m.getTotalVertices()) continue;
      const b = m.getBoundingInfo().boundingBox;
      x0 = Math.min(x0, b.minimumWorld.x);
      x1 = Math.max(x1, b.maximumWorld.x);
      z0 = Math.min(z0, b.minimumWorld.z);
      z1 = Math.max(z1, b.maximumWorld.z);
      y1 = Math.max(y1, b.maximumWorld.y);
    }
    // The spawn nearest the level's edge, looking straight out across that edge at the belt.
    const spawns = window.__match.map.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
    let best = null;
    for (const [x, y, z] of spawns) {
      for (const [d, yaw] of [[x1 - x, Math.PI / 2], [x - x0, -Math.PI / 2], [z1 - z, 0], [z - z0, Math.PI]]) {
        if (!best || d < best.d) best = { d, yaw, x, y, z };
      }
    }
    const fx = Math.sin(best.yaw);
    const fz = Math.cos(best.yaw);
    // The high point: over the level's edge in front of that spawn, a little inside it.
    const reach = Math.max(0, best.d - 10);
    const orig = v.setCamera.bind(v);
    window.__bsSpot = null;
    // No gun in the hands: the scenery is what is looked at.
    v.setViewmodel(undefined);
    v.setViewmodel = () => {};
    v.setCamera = (e, yaw, pitch, fov, roll) => {
      const s = window.__bsSpot;
      if (s) orig({ x: s.x, y: s.y, z: s.z }, s.yaw, s.pitch, fov, 0);
      else orig(e, yaw, pitch, fov, roll);
    };
    return {
      spawn: { x: best.x, y: best.y + 1.7, z: best.z, yaw: best.yaw, pitch: 0.02 },
      high: { x: best.x + fx * reach, y: Math.min(y1, 120) + 15, z: best.z + fz * reach, yaw: best.yaw, pitch: -0.25 },
    };
  });
  await sleep(WAIT * 1000);
  const prefix = `${OUT}-${time}-${quality}`;
  mkdirSync(dirname(prefix), { recursive: true });
  for (const [name, s] of Object.entries(spots)) {
    await page.evaluate((s) => (window.__bsSpot = s), s);
    // Frames for the levels of detail, fades and batches to settle at the new place.
    await frames(page, 6);
    await sleep(3000);
    await frames(page, 2);
    await page.screenshot({ path: `${prefix}-${name}.jpg`, type: 'jpeg', quality: 85, timeout: 300000 });
    console.log(`  ${prefix}-${name}.jpg`);
  }
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
for (const time of TIMES) for (const q of QUALITIES) {
  console.log(`${time} ${q}`);
  await run(browser, time, q).catch((e) => console.log(`  ${time} ${q} failed: ${e.message}`));
}
await browser.close();
process.exit(0);
