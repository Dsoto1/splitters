// Pictures of the Goo Gun's and Acid Blaster's bursts (game/chemBurst.ts; docs/LOOK.md, "Goo and acid bursts"), to
// compare two builds: in an offline match (`?test=1`, no bots) the match's own splash (Match.explode, as a round landing)
// goes off by a wall in front of the player, three goo blobs in a row and then an acid bubble a few metres along, each
// pictured as it bursts, a second on and a few seconds on, by day and by night, with Reduce flashing on and off.
// The view is put where each picture wants it (View.setCamera held to that place), so nothing on the map moves, and the
// page's clock is stepped at 30 frames a second (e2e/frameClock.mjs), so each picture is what a player sees at that time.
//
//   node tools/perf/chemburst-shots.mjs     (after `pnpm build`; serves CB_DIST on CB_PORT, default 4898, which must be free)
//   CB_DIST=<build dir>  CB_OUT=<dir>/<prefix> (pictures <prefix>-<time>-<calm|full>-<shot>.png)
//   CB_MAP=st_johns  CB_TIMES=day,night  CB_CALM=on,off  CB_QUALITY=high  CB_SIZE=960x540  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { installFrameClock } from '../../e2e/frameClock.mjs';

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

/** Move the frozen page on `n` frames at 30 a second (their timers, the match's ticks, then a draw each). */
const step = (page, n) => page.evaluate((n) => {
  for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 30);
}, n);

/** The view as drawn on the next frame, written to `file` (PNG). */
async function still(page, file) {
  const url = await page.evaluate(() => {
    const engine = window.__cs.view.scene.getEngine();
    const canvas = engine.getRenderingCanvas();
    const out = document.createElement('canvas');
    [out.width, out.height] = [canvas.width, canvas.height];
    let done = false;
    const o = engine.onEndFrameObservable.add(() => {
      if (done) return;
      out.getContext('2d').drawImage(canvas, 0, 0);
      done = true;
    });
    window.__frameClock.step(1000 / 30);
    engine.onEndFrameObservable.remove(o);
    return done ? out.toDataURL('image/png') : null;
  });
  if (!url) return console.log(`  ${file}: no frame`);
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`  ${file}`);
}

/** The match's own splash of `weapon` at `at` (as its round landing there: Match.explode, its event and zone). */
const burst = (page, weapon, at) => page.evaluate(([weapon, at]) => {
  const m = window.__match;
  const me = m.slots[window.__cs.slot];
  const w = [...me.weapons.values()].find((x) => x.def.id === weapon);
  const spec = w.def.projectile;
  m.explode({ id: 9000 + Math.floor(Math.random() * 1000), owner: me.slot, by: me, side: me.faction, weapon, spec, pos: { ...at }, vel: { x: 0, y: 0, z: 0 } }, at);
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
  await ctx.addInitScript(installFrameClock);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.addStyleTag({ content: '#hud, .hud, #crosshair, canvas ~ div { visibility: hidden !important; }' });
  for (const w of ['core.goo_gun', 'core.bubble_blaster']) {
    await page.evaluate((w) => window.__give(w), w);
    await page.waitForFunction((w) => [...window.__match.slots[window.__cs.slot].weapons.values()].some((x) => x.def.id === w), w, { timeout: 30000 });
  }
  // (CB_NOFX=1: the pack's splash left out, to see the splats and drops alone.)
  if (process.env.CB_NOFX) await page.evaluate(() => (window.__cs.view.vfx.play = () => null));
  const prefix = `${OUT}-${time}-${calm === 'on' ? 'calm' : 'full'}`;
  mkdirSync(dirname(prefix), { recursive: true });
  // The player held where they spawned; the nearest wall ahead (or 6 m ahead), the splashes a metre short of it, at
  // chest height (a round striking the wall), the acid's 3 m along it.
  const c = await page.evaluate(() => {
    const m = window.__match;
    const me = m.slots[window.__cs.slot];
    // A spot near where they spawned with a wall 3.5-6 m off (rings out to 40 m), held there facing it.
    const ph = window.__cs.view.physics;
    let at = { ...me.move.pos };
    let yaw = window.__cs.input.yaw;
    search: for (let r = 0; r <= 40; r += 4) {
      for (let k = 0; k < (r ? 16 : 1); k++) {
        const b = (k / 16) * Math.PI * 2;
        const top = { x: me.move.pos.x + Math.sin(b) * r, y: me.move.pos.y + 6, z: me.move.pos.z + Math.cos(b) * r };
        const down = ph?.raycast(top, { x: 0, y: -1, z: 0 }, 12);
        if (!down || down.normal.y < 0.85) continue;
        const p = { x: top.x, y: top.y - down.dist, z: top.z };
        if (Math.abs(p.y - me.move.pos.y) > 3) continue;
        const eye = { x: p.x, y: p.y + 1.2, z: p.z };
        // (Room round the player: nothing within 1 m.)
        let open = true;
        for (let i = 0; i < 8 && open; i++) open = !ph.raycast(eye, { x: Math.sin(i * 0.785), y: 0, z: Math.cos(i * 0.785) }, 1);
        if (!open) continue;
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const h = ph.raycast(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 6);
          // (A wall, and wide: the rays a little either side reach it too.)
          const low = { x: eye.x, y: p.y + 0.4, z: eye.z };
          const wide = h && [-0.25, 0.25].every((da) => ph.raycast(eye, { x: Math.sin(a + da), y: 0, z: Math.cos(a + da) }, 7)) && ph.raycast(low, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 7);
          if (h && h.dist >= 3.5 && Math.abs(h.normal.y) < 0.3 && wide) {
            at = { x: p.x, y: p.y + 0.05, z: p.z };
            yaw = a;
            break search;
          }
        }
      }
    }
    me.move.pos = { ...at };
    const eye = { x: at.x, y: at.y + 1.2, z: at.z };
    const f = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    // (Where the wall is at the bursts' height, 0.75 m: a ledge's face may lean back from its top.)
    const hit = ph?.raycast({ x: at.x, y: at.y + 0.75, z: at.z }, f, 9) ?? ph?.raycast(eye, f, 9);
    const d = hit ? Math.max(2.5, hit.dist - 0.3) : 6;
    setInterval(() => {
      me.health = 100;
      me.move.pos = { ...at };
      if (me.move.vel) me.move.vel = { x: 0, y: 0, z: 0 };
    }, 100);
    return { x: at.x + f.x * d, y: at.y, z: at.z + f.z * d, fx: f.x, fz: f.z, wall: !!hit };
  });
  const side = { x: c.fz, z: -c.fx };
  const acid = { x: c.x + side.x * 2, y: c.y + 0.4, z: c.z + side.z * 2 };
  const mid = { x: c.x + side.x * 0.4, y: c.y + 0.6, z: c.z + side.z * 0.4 };
  const eyeAt = { x: mid.x - c.fx * 4.5, y: c.y + 1.7, z: mid.z - c.fz * 4.5 };
  // Each blob where a shot that way from the player meets the wall (0.3 m short of it), a little apart.
  const gooAt = await page.evaluate(([c, turns]) => {
    const ph = window.__cs.view.physics;
    const me = window.__match.slots[window.__cs.slot].move.pos;
    const yaw = Math.atan2(c.fx, c.fz);
    return turns.map(([da, h]) => {
      const from = { x: me.x, y: me.y + h, z: me.z };
      const d = { x: Math.sin(yaw + da), y: 0, z: Math.cos(yaw + da) };
      const hit = ph.raycast(from, d, 12);
      const k = hit ? hit.dist - 0.3 : 5;
      return { x: from.x + d.x * k, y: from.y, z: from.z + d.z * k };
    });
  }, [c, [[-0.2, 0.75], [-0.12, 1.0], [-0.27, 0.5]]]);
  await view(page, eyeAt, mid);
  await frames(page, 4);
  // From here the page's time moves only by the frames drawn (e2e/frameClock.mjs): 30 a second, as a player sees them
  // however slowly this machine draws.
  await page.evaluate(() => window.__frameClock.freeze());
  await step(page, 2);
  await still(page, `${prefix}-0-before.png`);
  for (const at of gooAt) {
    await burst(page, 'core.goo_gun', at);
    await step(page, 2);
  }
  await step(page, 2);
  await still(page, `${prefix}-1-goo-burst.png`);
  await burst(page, 'core.bubble_blaster', acid);
  await step(page, 4);
  await still(page, `${prefix}-2-acid-0.15s.png`);
  await step(page, 8);
  await still(page, `${prefix}-3-acid-0.4s.png`);
  await step(page, 24);
  await still(page, `${prefix}-4-after-1.2s.png`);
  await step(page, 84);
  await still(page, `${prefix}-5-after-4s.png`);
  await view(page, { x: mid.x - c.fx * 1.6 + side.x * 0.01, y: c.y + 4.2, z: mid.z - c.fz * 1.6 }, { x: mid.x, y: c.y, z: mid.z });
  await step(page, 2);
  await still(page, `${prefix}-6-top.png`);
  const stats = await page.evaluate(() => {
    const v = window.__cs.view;
    return { splats: v.splats?.count, built: v.splats?.stats.built, skipped: v.splats?.stats.skipped, splashes: v.splashesPlayed, chem: v.chemBurst?.stats ?? null, last: v.chemBurst?.last ?? null };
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
