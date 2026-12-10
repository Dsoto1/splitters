// Pictures of a fight's small pieces, to compare two builds' look (docs/perf/2026-12-08-fewer-meshes.md): a smoke
// grenade's cloud (from outside it and from inside it) and a window breaking (its shards, from outdoors and from
// indoors), on a map by day and by night, at each graphics quality. An offline match with no bots (`?test=1`); the
// player is put beside a pane and in front of the cloud, Math.random seeded before each piece is started.
//
//   node tools/perf/fx-shots.mjs     (after `pnpm build`; serves FX_DIST on FX_PORT, default 4893, which must be free)
//   FX_DIST=<build dir>  FX_OUT=<dir>/<prefix> (pictures <prefix>-<time>-<quality>-<shot>.jpg)
//   FX_MAP=st_johns  FX_TIMES=day,night  FX_QUALITIES=low,medium,high  FX_SIZE=960x540  CHROMIUM=<path>
//
// Night is the map's own file with its time of day set to 22:00 and no day cycle, served in place of its file (no
// maps/ file is changed). The pieces move (shards fall, the cloud churns): compare colour, see-through, light and
// shading, not where each shard is.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.FX_PORT ?? '4893';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.FX_MAP ?? 'st_johns';
const DIST = process.env.FX_DIST ?? 'dist';
const OUT = process.env.FX_OUT ?? 'fx-shots/shot';
const TIMES = (process.env.FX_TIMES ?? 'day,night').split(',');
const QUALITIES = (process.env.FX_QUALITIES ?? 'low,medium,high').split(',');
const [W, H] = (process.env.FX_SIZE ?? '960x540').split('x').map(Number);
/** Which pictures: window, smoke (the default), and chunks (a crate's debris and spent cases on the ground before you). */
const WHAT = new Set((process.env.FX_WHAT ?? 'window,smoke').split(','));

try {
  await fetch(CLIENT);
  console.error(`fx-shots: something already serves ${CLIENT}; set FX_PORT to a free port`);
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

/** Frames drawn from now (SwiftShader: a frame can take seconds). */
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

/** Math.random from a fixed seed (each piece started the same way in either build). */
const seed = (page, s) => page.evaluate((s) => {
  let x = s >>> 0;
  Math.random = () => ((x = (x + 0x6d2b79f5) >>> 0), (((x ^ (x >>> 15)) * (x | 1)) >>> 0) / 4294967296);
}, s);

/** Put the player at `at` (feet) looking at `look`, and hold them there. */
async function stand(page, at, look) {
  await page.evaluate(([at, look]) => {
    clearInterval(window.__fxHold);
    const me = window.__match.slots[window.__cs.slot];
    const put = () => {
      me.health = 100;
      me.move.pos = { ...at };
      if (me.move.vel) me.move.vel = { x: 0, y: 0, z: 0 };
    };
    put();
    window.__fxHold = setInterval(put, 100);
    window.__fxLook = look;
  }, [at, look]);
  await frames(page, 3);
  // Turn to face it: the yaw and pitch that bring `look` nearest the middle of the screen.
  await page.evaluate(() => {
    const v = window.__cs.view;
    const cam = v.scene.activeCamera;
    const e = cam.globalPosition;
    const l = window.__fxLook;
    const dx = l.x - e.x;
    const dy = l.y - e.y;
    const dz = l.z - e.z;
    window.__cs.input.yaw = Math.atan2(dx, dz);
    window.__cs.input.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  });
  await frames(page, 2);
  const flip = await page.evaluate(() => {
    const v = window.__cs.view;
    const p = v.project(window.__fxLook);
    const c = v.scene.getEngine().getRenderingCanvas();
    return !p || Math.abs(p.y - c.clientHeight / 2) > c.clientHeight * 0.3;
  });
  if (flip) {
    await page.evaluate(() => (window.__cs.input.pitch = -window.__cs.input.pitch));
    await frames(page, 2);
  }
}

async function run(browser, time, quality) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, quality);
  if (time === 'night') {
    const body = nightMap();
    await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body }));
  }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.evaluate(() => document.body.classList.add('fx-shots'));
  await page.addStyleTag({ content: '.fx-shots #hud, .fx-shots .hud, .fx-shots #crosshair { visibility: hidden !important; }' });
  const prefix = `${OUT}-${time}-${quality}`;
  mkdirSync(dirname(prefix), { recursive: true });
  const shot = async (name) => {
    await page.screenshot({ path: `${prefix}-${name}.jpg`, type: 'jpeg', quality: 82, timeout: 300000 });
    console.log(`  ${prefix}-${name}.jpg`);
  };

  // A pane with a roof over one side (indoors) and open sky over the other, its middle at head height or so.
  const pane = await page.evaluate(() => {
    const v = window.__cs.view;
    const ph = v.physics;
    const glass = v.scenario.glass;
    const roofed = (p) => !!ph.raycast({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: 1, z: 0 }, 30);
    const floor = (p) => {
      const h = ph.raycast({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, 4);
      return h === null || h === undefined ? null : typeof h === 'number' ? p.y + 0.5 - h : h.dist !== undefined ? p.y + 0.5 - h.dist : null;
    };
    for (const [, pane] of glass.byIndex) {
      const b = pane.box;
      const h = b.half;
      if (Math.max(h.x, h.y, h.z) < 0.35) continue;
      const thin = h.z <= h.x && h.z <= h.y ? 'z' : h.x <= h.y ? 'x' : 'y';
      if (thin === 'y') continue;
      const yaw = b.rot ? 2 * Math.atan2(b.rot.y, b.rot.w) : b.yaw;
      const n = thin === 'z' ? { x: Math.sin(yaw), z: Math.cos(yaw) } : { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const side = (s) => ({ x: b.center.x + n.x * 3.2 * s, y: b.center.y, z: b.center.z + n.z * 3.2 * s });
      const a = side(1);
      const c = side(-1);
      const fa = floor(a);
      const fc = floor(c);
      if (fa === null || fc === null || Math.abs(fa - fc) > 0.6 || b.center.y - fa < 0.6 || b.center.y - fa > 2.4) continue;
      const ra = roofed(a);
      const rc = roofed(c);
      if (ra === rc) continue;
      const inside = ra ? a : c;
      const outside = ra ? c : a;
      return { box: b, tint: pane.tint ?? '#d4eef2', inside: { ...inside, y: ra ? fa : fc }, outside: { ...outside, y: ra ? fc : fa } };
    }
    return null;
  });
  if (!pane) console.log(`  ${time} ${quality}: no pane with an inside and an outside found`);
  else if (WHAT.has('window')) {
    for (const [name, at] of [
      ['window-out', pane.outside],
      ['window-in', pane.inside],
    ]) {
      await stand(page, at, pane.box.center);
      await seed(page, 4242);
      // A frozen moment: the shards' physics steps a 30th of a second a frame for 5 frames, then holds (a frame here
      // takes seconds, which would have them on the ground before the picture).
      await page.evaluate(() => {
        const ph = window.__cs.view.physics;
        ph.__step ??= ph.step;
        let left = 5;
        ph.step = (dt) => (left-- > 0 ? ph.__step.call(ph, Math.min(dt, 1 / 30)) : undefined);
      });
      // A frame here takes seconds: the shards are kept young (a shard goes 6 s after it broke) until the picture.
      await page.evaluate((p) => {
        const v = window.__cs.view;
        const before = new Set(v.debrisBodies);
        v.glassShards(p.box, p.tint);
        const mine = v.debrisBodies.filter((d) => !before.has(d));
        clearInterval(window.__fxYoung);
        window.__fxYoung = setInterval(() => {
          for (const d of mine) d.born = performance.now() - 300;
        }, 50);
      }, pane);
      await frames(page, 6);
      await shot(name);
      await page.evaluate(() => {
        clearInterval(window.__fxYoung);
        const ph = window.__cs.view.physics;
        ph.step = ph.__step;
      });
      await frames(page, 6);
    }
  }

  // Debris from a broken crate and a handful of spent cases, 3 m in front, held mid-fall as the shards are.
  if (WHAT.has('chunks') && pane) {
    await stand(page, pane.outside, { x: pane.box.center.x, y: pane.outside.y + 0.6, z: pane.box.center.z });
    await seed(page, 99);
    await page.evaluate(() => {
      const v = window.__cs.view;
      const ph = v.physics;
      ph.__step ??= ph.step;
      let left = 8;
      ph.step = (dt) => (left-- > 0 ? ph.__step.call(ph, Math.min(dt, 1 / 30)) : undefined);
      const cam = v.scene.activeCamera;
      const e = cam.globalPosition;
      const f = cam.getForwardRay(1).direction;
      const at = { x: e.x + f.x * 2.6, y: e.y - 0.9, z: e.z + f.z * 2.6 };
      const before = new Set(v.debrisBodies);
      v.debris(at, '#8a6440', 0.6, 12, 0.6);
      const m = cam.getWorldMatrix();
      const V = e.constructor;
      for (let i = 0; i < 8; i++) v.throwCasing(new V(at.x + (i - 4) * 0.08, e.y - 0.3, at.z), m, 4);
      const mine = v.debrisBodies.filter((d) => !before.has(d));
      clearInterval(window.__fxYoung);
      window.__fxYoung = setInterval(() => {
        for (const d of mine) d.born = performance.now() - 300;
      }, 50);
    });
    await frames(page, 9);
    await shot('chunks');
    await page.evaluate(() => {
      clearInterval(window.__fxYoung);
      const ph = window.__cs.view.physics;
      ph.step = ph.__step;
    });
  }
  if (!WHAT.has('smoke')) return ctx.close();

  // A smoke grenade's cloud on open ground in front of the player, as the match lays it (radius 5, 18 s).
  const spot = await page.evaluate(() => {
    const me = window.__match.slots[window.__cs.slot];
    return { ...me.move.pos };
  });
  const base = pane ? pane.outside : spot;
  const cloud = { x: base.x, y: base.y, z: base.z };
  await stand(page, base, { x: base.x + 1, y: base.y + 1.6, z: base.z });
  const fwd = await page.evaluate(() => ({ yaw: window.__cs.input.yaw }));
  cloud.x = base.x + Math.sin(fwd.yaw) * 9;
  cloud.z = base.z + Math.cos(fwd.yaw) * 9;
  await seed(page, 777);
  await page.evaluate((c) => window.__match.spawnZone({ kind: 'smoke', radius: 5, seconds: 18 }, { x: c.x, y: c.y + 0.3, z: c.z }, window.__cs.slot, 'smoke'), cloud);
  await page.waitForFunction(() => [...window.__cs.view.zoneVisuals.zones.values()].some((z) => z.kind === 'smoke' && z.radius > 4.5), null, { timeout: 120000, polling: 250 }).catch(() => console.log('  the cloud did not grow'));
  await stand(page, base, { x: cloud.x, y: cloud.y + 1.5, z: cloud.z });
  await shot('smoke-out');
  await stand(page, cloud, { x: cloud.x + Math.sin(fwd.yaw) * 5, y: cloud.y + 1.6, z: cloud.z + Math.cos(fwd.yaw) * 5 });
  await frames(page, 4);
  await shot('smoke-in');
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
for (const time of TIMES) for (const q of QUALITIES) {
  console.log(`${time} ${q}`);
  await run(browser, time, q).catch((e) => console.log(`  ${time} ${q} failed: ${e.message}`));
}
await browser.close();
stop();
process.exit(0);
