// Pictures for the dark band that moves as the view looks up and down (owner, 2026-12-14; HANDOFF "Dark band"):
// one player, full screen, in a lamp-lit corridor of a map (St. Jasper's by default), the view held at a run of pitches
// from looking down to looking up, the page's clock stepped (e2e/frameClock.mjs) so each still is what a player sees.
// Each still also gets a brightness profile down the screen (the mean of each band of rows), printed, to compare.
//
//   node tools/perf/band-shots.mjs      (after `pnpm build`; serves BS_DIST on BS_PORT, default 4899, which must be free)
//   BS_DIST=<build dir>  BS_OUT=<dir>/<prefix>  BS_MAP=st_johns  BS_QUALITY=high  BS_SIZE=1280x720  CHROMIUM=<path>
//   BS_PITCH=-0.8,-0.5,-0.25,0,0.25,0.5   BS_CALM=off,on   BS_HUD=1 (keep the HUD)   BS_SPLIT=1 (two views)
//   BS_OFF=<suspect,...> switches a suspect off before the stills (see `suspects` below), to find what makes the band.
//   BS_SPOT=x,y,z,yaw (a place instead of the corridor search)  BS_OUTSIDE=1 (the open ground near the spawn, facing up)
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { installFrameClock } from '../../e2e/frameClock.mjs';

const PORT = process.env.BS_PORT ?? '4899';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.BS_MAP ?? 'st_johns';
const DIST = process.env.BS_DIST ?? 'dist';
const OUT = process.env.BS_OUT ?? 'band-shots/shot';
const QUALITY = process.env.BS_QUALITY ?? 'high';
const [W, H] = (process.env.BS_SIZE ?? '1280x720').split('x').map(Number);
const PITCHES = (process.env.BS_PITCH ?? '-0.8,-0.5,-0.25,0,0.25,0.5').split(',').map(Number);
const CALMS = (process.env.BS_CALM ?? 'off').split(',');
const OFF = (process.env.BS_OFF ?? '').split(',').filter(Boolean);

try {
  await fetch(CLIENT);
  console.error(`band-shots: something already serves ${CLIENT}; set BS_PORT to a free port`);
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

/** The view as drawn on the next frame (a PNG buffer). */
async function still(page) {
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
  return url ? Buffer.from(url.split(',')[1], 'base64') : null;
}

/** Mean brightness (0-255) of each of `n` bands of rows, top to bottom. */
function profile(buf, n = 12) {
  const png = PNG.sync.read(buf);
  const out = [];
  for (let b = 0; b < n; b++) {
    const y0 = Math.floor((b * png.height) / n);
    const y1 = Math.floor(((b + 1) * png.height) / n);
    let s = 0;
    for (let y = y0; y < y1; y++) for (let x = 0; x < png.width; x++) {
      const i = (y * png.width + x) * 4;
      s += png.data[i] + png.data[i + 1] + png.data[i + 2];
    }
    out.push(Math.round(s / ((y1 - y0) * png.width * 3)));
  }
  return out;
}

async function run(browser, calm) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(([g, calm]) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('tiletrigger.reduceFlashing', calm === 'on' ? '1' : '0');
      localStorage.setItem('cs.mapVote', '0');
    } catch {}
  }, [QUALITY, calm]);
  await ctx.addInitScript(installFrameClock);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  if (!process.env.BS_HUD) await page.addStyleTag({ content: '#hud, .hud, #crosshair, canvas ~ div { visibility: hidden !important; }' });
  // The place: BS_SPOT, else a corridor under the map's clustered lamps (indoors: a ceiling within 4 m; the longest way
  // along it at least 10 m, the walls either side at most 5 m apart), else where they spawned.
  const spot = await page.evaluate(([given, outside]) => {
    const m = window.__match;
    const me = m.slots[window.__cs.slot];
    const v = window.__cs.view;
    const ph = v.physics;
    if (given) {
      const [x, y, z, yaw] = given.split(',').map(Number);
      return { at: { x, y, z }, yaw, how: 'given' };
    }
    if (outside) return { at: { ...me.move.pos }, yaw: window.__cs.input.yaw, how: 'spawn' };
    const c = v.scene.lights.find((l) => l.getClassName?.() === 'ClusteredLightContainer');
    let best = null;
    const seen = { lamps: 0, floor: 0, ceiling: 0, physics: !!ph };
    for (const l of c?.lights ?? []) {
      seen.lamps++;
      const p = l.getAbsolutePosition?.() ?? l.position;
      const down = ph.raycast({ x: p.x, y: p.y - 0.3, z: p.z }, { x: 0, y: -1, z: 0 }, 5);
      if (!down || down.normal.y < 0.85) continue;
      seen.floor++;
      const floor = { x: p.x, y: p.y - 0.3 - down.dist, z: p.z };
      const eye = { x: floor.x, y: floor.y + 1.6, z: floor.z };
      if (!ph.raycast(eye, { x: 0, y: 1, z: 0 }, 4)) continue;
      seen.ceiling++;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const along = ph.raycast(eye, { x: Math.sin(a), y: 0, z: Math.cos(a) }, 40)?.dist ?? 40;
        const l1 = ph.raycast(eye, { x: Math.cos(a), y: 0, z: -Math.sin(a) }, 4)?.dist ?? 4;
        const r1 = ph.raycast(eye, { x: -Math.cos(a), y: 0, z: Math.sin(a) }, 4)?.dist ?? 4;
        if (along < 10 || l1 + r1 > 5) continue;
        const score = along - Math.abs(l1 - r1) * 4;
        if (!best || score > best.score) best = { at: { x: floor.x, y: floor.y + 0.05, z: floor.z }, yaw: a, score, along, how: 'corridor' };
      }
    }
    return best ?? { at: { ...me.move.pos }, yaw: window.__cs.input.yaw, how: 'spawn', seen };
  }, [process.env.BS_SPOT ?? '', !!process.env.BS_OUTSIDE]);
  console.log(`  place: ${JSON.stringify(spot)}`);
  await page.evaluate(() => window.__frameClock.freeze());
  await page.evaluate(([at]) => {
    const me = window.__match.slots[window.__cs.slot];
    setInterval(() => {
      me.health = 100;
      me.move.pos = { ...at };
      if (me.move.vel) me.move.vel = { x: 0, y: 0, z: 0 };
    }, 50);
  }, [spot.at]);
  // Suspects, off one at a time (BS_OFF): what each switches off.
  const off = await page.evaluate((off) => {
    const v = window.__cs.view;
    const sc = v.scene;
    const done = {};
    for (const s of off) {
      if (s === 'lamps') {
        const c = sc.lights.find((l) => l.getClassName?.() === 'ClusteredLightContainer');
        if (c) c.setEnabled(false);
        done[s] = !!c;
      } else if (s === 'fog') {
        sc.fogMode = 0;
        done[s] = true;
      } else if (s === 'post') {
        const pps = sc.postProcesses.slice();
        for (const cam of sc.cameras) for (const pp of cam._postProcesses ?? []) if (pp) pp.setEnabled?.(false);
        done[s] = pps.length;
      } else if (s === 'ssao' || s === 'pipeline') {
        const names = [];
        for (const p of sc.postProcessRenderPipelineManager?.supportedPipelines ?? []) {
          names.push(p.name);
          if (s === 'pipeline' || /ssao/i.test(p.name)) for (const cam of sc.cameras) sc.postProcessRenderPipelineManager.detachCamerasFromRenderPipeline(p.name, cam);
        }
        done[s] = names;
      } else if (s === 'shadows') {
        for (const l of sc.lights) l.shadowEnabled = false;
        done[s] = true;
      } else if (s === 'sun') {
        for (const l of sc.lights) if (l.getClassName?.() === 'DirectionalLight') l.setEnabled(false);
        done[s] = true;
      } else if (s === 'hemi') {
        for (const l of sc.lights) if (l.getClassName?.() === 'HemisphericLight') l.setEnabled(false);
        done[s] = true;
      } else if (s === 'corner') {
        // The split-screen tile corner (clusteredLights.ts lampsPerView): sent as 0, the canvas's own scale.
        const c = sc.lights.find((l) => l.getClassName?.() === 'ClusteredLightContainer');
        const inner = c.transferToEffect;
        c.transferToEffect = function (effect, index) {
          inner.call(this, effect, index);
          const e = this.getEngine();
          this._uniformBuffer.updateFloat4('vLightData', this._horizontalTiles / e.getRenderWidth(), this._verticalTiles / e.getRenderHeight(), this._verticalTiles, 0, index);
          return this;
        };
        done[s] = true;
      } else if (s === 'probe') {
        // Not a switch: records the viewport each lamp bind sees (printed after the stills).
        const c = sc.lights.find((l) => l.getClassName?.() === 'ClusteredLightContainer');
        const inner = c.transferToEffect;
        window.__lampBinds = {};
        c.transferToEffect = function (effect, index) {
          const vp = this.getEngine()._viewportCached;
          const rt = this.getEngine()._currentRenderTarget;
          const k = `${vp.x},${vp.y},${vp.z},${vp.w} rt=${rt ? rt.width + 'x' + rt.height : 'canvas'} r=${this.getEngine().getRenderWidth()}x${this.getEngine().getRenderHeight()}`;
          window.__lampBinds[k] = (window.__lampBinds[k] ?? 0) + 1;
          return inner.call(this, effect, index);
        };
        done[s] = true;
      } else if (s === 'exposure') {
        sc.imageProcessingConfiguration.exposure = 1;
        done[s] = true;
      }
    }
    return done;
  }, OFF);
  if (OFF.length) console.log(`  off: ${JSON.stringify(off)}`);
  const facts = await page.evaluate(() => {
    const sc = window.__cs.view.scene;
    const c = sc.lights.find((l) => l.getClassName?.() === 'ClusteredLightContainer');
    return {
      lamps: c?.lights.length ?? 0,
      tiles: c ? [c.horizontalTiles, c.verticalTiles, c._tileMaskBatches, c.depthSlices, c.maxRange] : null,
      lights: sc.lights.map((l) => l.getClassName?.()).reduce((a, k) => ((a[k] = (a[k] ?? 0) + 1), a), {}),
      cam: [sc.activeCamera?.minZ, sc.activeCamera?.maxZ],
      pipelines: (sc.postProcessRenderPipelineManager?.supportedPipelines ?? []).map((p) => p.name),
      post: sc.activeCamera?._postProcesses?.filter(Boolean).map((p) => p.name),
    };
  });
  console.log(`  ${JSON.stringify(facts)}`);
  const prefix = `${OUT}-${calm === 'on' ? 'calm' : 'full'}${OFF.length ? `-no-${OFF.join('-')}` : ''}`;
  mkdirSync(dirname(prefix), { recursive: true });
  const eye = { x: spot.at.x, y: spot.at.y + 1.62, z: spot.at.z };
  for (const pitch of PITCHES) {
    await page.evaluate(([eye, yaw, pitch]) => {
      const v = window.__cs.view;
      v.__setCamera ??= v.setCamera;
      v.setCamera = (_e, _y, _p, fov) => v.__setCamera.call(v, eye, yaw, pitch, fov);
      window.__cs.input.yaw = yaw;
      window.__cs.input.pitch = pitch;
    }, [eye, spot.yaw, pitch]);
    for (let i = 0; i < 6; i++) await page.evaluate(() => window.__frameClock.step(1000 / 30));
    const buf = await still(page);
    if (!buf) {
      console.log(`  pitch ${pitch}: no frame`);
      continue;
    }
    const file = `${prefix}-p${pitch >= 0 ? '+' : ''}${pitch.toFixed(2)}.png`;
    writeFileSync(file, buf);
    console.log(`  pitch ${pitch.toFixed(2)}: ${profile(buf).join(' ')}  ${file}`);
  }
  if (OFF.includes('probe')) console.log(`  lamp binds: ${JSON.stringify(await page.evaluate(() => window.__lampBinds))}`);
  await ctx.close();
}

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const calm of CALMS) {
    console.log(`Reduce flashing ${calm}`);
    await run(browser, calm);
  }
} finally {
  await browser.close();
  stop();
}
