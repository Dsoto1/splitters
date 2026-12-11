// Cloud-shadow flicker probe (docs/LOOK.md, "Moving clouds and cloud shadows"; the owner's report of 2026-12-10).
// Plays a map offline on High, the page's clock frozen and stepped at 30 frames a second (e2e/frameClock.mjs), and
// records the view with and without uniform buffers (a Mac Chrome user agent turns them off, as on a Mac), Reduce
// flashing on and off, and with each sky effect taken out in turn (the cloud layer and its shadows, the height fog, the
// sun's light shafts). For each run it prints the ground's frame-to-frame brightness change (the lower half of the view,
// the gun aside) and the flicker check's verdict (e2e/flicker.mjs), and saves a frame strip.
//
// Usage: node tools/perf/cloud-flicker-probe.mjs --client http://127.0.0.1:4173 [--maps canyon,st_johns]
//   [--paths ubo,mac] [--parts all,noclouds,nofog,norays] [--flash on,off] [--ff 1] [--out dir] [--frames 60]
// Needs a client served (pnpm build, then vite preview).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import { installFrameClock } from '../../e2e/frameClock.mjs';
import { analyseFrames, frameStats, summary } from '../../e2e/flicker.mjs';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const CLIENT = arg('client', 'http://127.0.0.1:4173');
const MAPS = arg('maps', 'canyon,st_johns').split(',');
const PATHS = arg('paths', 'ubo,mac').split(',');
const PARTS = arg('parts', 'all').split(',');
const FLASH = arg('flash', 'on,off').split(',');
const FF = Number(arg('ff', '1'));
const OUT = arg('out', 'cloud-flicker');
const FRAMES = Number(arg('frames', '60'));
const CLOUDS = Number(arg('clouds', '0.3'));
const WIND = Number(arg('wind', '0.3'));
const PITCH = Number(arg('pitch', '-0.25'));
const YAW = arg('yaw', '');
/** Where to stand (x,z; dropped onto the ground there), else where you spawn. */
const AT = arg('at', '');
/** Hours to play from (the day cycle on, 24 minutes a day); empty: the map's fixed time, no cycle. */
const HOURS = arg('hours', '').split(',').filter(Boolean).map(Number);
/** Builds to compare: `after` (as is) and `before` (`?perfoff=cloudslide`: the shadows as they were). */
const BUILDS = arg('builds', 'after').split(',');
/** `ground`: the lower half of the view; `full`: all of it (walls at mid distance); the gun's quarter left out either way. */
const REGION = arg('region', 'ground');
const MAC_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const [W, H] = [160, 90];
const FPS = 30;
mkdirSync(OUT, { recursive: true });

function grab(size) {
  const engine = window.__cs.view.scene.getEngine();
  const canvas = engine.getRenderingCanvas();
  const out = document.createElement('canvas');
  [out.width, out.height] = size;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  const g = (window.__probe = { on: false, frames: [] });
  engine.onEndFrameObservable.add(() => {
    if (!g.on) return;
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    g.frames.push(Array.from(ctx.getImageData(0, 0, out.width, out.height).data));
  });
}

/** Ground-area numbers: per step, the mean |ΔL| over the lower half (gun quarter aside), the share of pixels changing by 0.02 or more, the largest single-pixel jump; and the mean brightness per frame. */
function groundNumbers(stats) {
  const rows = [];
  const inGround = (k) => {
    const x = k % W;
    const y = Math.floor(k / W);
    return (REGION === 'full' || y >= H * 0.5) && !(x > W * 0.5 && y > H * 0.45);
  };
  const idx = [];
  for (let k = 0; k < W * H; k++) if (inGround(k)) idx.push(k);
  const mean = stats.map((s) => idx.reduce((a, k) => a + s.L[k], 0) / idx.length);
  for (let i = 1; i < stats.length; i++) {
    let sum = 0;
    let moved = 0;
    let max = 0;
    for (const k of idx) {
      const d = Math.abs(stats[i].L[k] - stats[i - 1].L[k]);
      sum += d;
      if (d >= 0.02) moved++;
      if (d > max) max = d;
    }
    rows.push({ meanAbs: sum / idx.length, moved: moved / idx.length, max, dMean: mean[i] - mean[i - 1] });
  }
  // Sign changes of the ground's mean brightness step (a frame-to-frame back-and-forth: flicker).
  let flips = 0;
  for (let i = 1; i < rows.length; i++) if (Math.abs(rows[i].dMean) > 0.002 && Math.abs(rows[i - 1].dMean) > 0.002 && Math.sign(rows[i].dMean) !== Math.sign(rows[i - 1].dMean)) flips++;
  return {
    meanL: [Math.min(...mean), Math.max(...mean)],
    worstMeanAbs: Math.max(...rows.map((r) => r.meanAbs)),
    avgMeanAbs: rows.reduce((a, r) => a + r.meanAbs, 0) / rows.length,
    worstMoved: Math.max(...rows.map((r) => r.moved)),
    worstPixel: Math.max(...rows.map((r) => r.max)),
    worstDMean: Math.max(...rows.map((r) => Math.abs(r.dMean))),
    flips,
    firstToLast: Math.abs(mean[mean.length - 1] - mean[0]),
  };
}

function strip(frames, every = 4, cols = 5) {
  const picked = frames.filter((_, i) => i % every === 0);
  const rows = Math.ceil(picked.length / cols);
  const png = new PNG({ width: W * cols + cols - 1, height: H * rows + rows - 1 });
  png.data.fill(255);
  picked.forEach((f, k) => {
    const ox = (k % cols) * (W + 1);
    const oy = Math.floor(k / cols) * (H + 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) png.data[((oy + y) * png.width + ox) * 4 + x] = f[y * W * 4 + x];
  });
  return PNG.sync.write(png);
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const results = [];
for (const map of MAPS) {
  for (const build of BUILDS) for (const path of PATHS) {
    const ctx = await browser.newContext({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1, ...(path === 'mac' ? { userAgent: MAC_UA } : {}) });
    await ctx.addInitScript(installFrameClock);
    await ctx.addInitScript(() => {
      localStorage.setItem('tiletrigger.graphics', 'high');
      // The match on the page, so the frozen clock holds it too (as the flicker check's flows).
      localStorage.setItem('tiletrigger.sim', 'main');
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && /shader|compile|undeclared/i.test(m.text()) && errors.push(m.text().slice(0, 200)));
    await page.goto(`${CLIENT}/?offline=${map}&test=1&god=1${HOURS.length ? '&daycycle=24' : ''}${build === 'before' ? '&perfoff=cloudslide' : ''}`);
    await page.waitForFunction(() => window.__cs?.local && window.__cs.phase?.() === 'playing', null, { timeout: 300000, polling: 1000 });
    const weather = (c) => page.evaluate(([c, w]) => window.__cs.view.setWeather({ fall: 'none', amount: 0, wind: w, fog: 0, clouds: c }, 'high'), [c, WIND]);
    await weather(CLOUDS);
    // Settle: every material compiled.
    await page.waitForFunction(() => window.__cs.view.scene.meshes.every((m) => !m.isEnabled() || !m.material || m.material.isReady(m)), null, { timeout: 120000, polling: 1000 }).catch(() => {});
    const info = await page.evaluate(() => ({ ubo: window.__cs.view.scene.getEngine().supportsUniformBuffers, clouds: window.__cs.view.weather.clouds.stats, cycle: !!window.__cs.view.dayCycle, fog: !!window.__cs.view.skyEffects.fog, rays: !!window.__cs.view.skyEffects.rays }));
    console.log(`${map} ${build} ${path}: ${JSON.stringify(info)}`);
    await page.evaluate(grab, [W, H]);
    if (AT) {
      const [x, z] = AT.split(',').map(Number);
      await page.evaluate(([x, z]) => window.__sim.eval(String((m, me, a) => { me.move = { ...me.move, pos: { x: a[0], y: me.move.pos.y + 6, z: a[1] }, velY: 0, vx: 0, vz: 0 }; }), [x, z]), [x, z]);
      // Let it fall onto the ground before the pin.
      for (let i = 0; i < 100 && !(await page.evaluate(() => window.__sim.eval(String((m, me) => me.move.grounded)))); i++) await new Promise((r) => setTimeout(r, 300));
      await new Promise((r) => setTimeout(r, 1000));
    }
    // Bots held still and you pinned where you stand: only the light changes from frame to frame.
    await page.evaluate(() =>
      window.__sim.eval(
        String((m, me) => {
          for (const c of m.combatants()) if (c.bot) c.queue.push = () => 0;
          const p = { ...me.move.pos };
          clearInterval(self.__probePin);
          self.__probePin = setInterval(() => {
            me.move = { ...me.move, pos: { ...p }, velY: 0, vx: 0, vz: 0, grounded: true };
            me.health = me.maxHealth;
          }, 1000 / 60);
        }),
        null,
      ),
    );
    // Freeze bots in place and look down at the ground in front.
    await page.evaluate(([pitch, yaw]) => Object.assign(window.__cs.input, yaw === '' ? { pitch } : { pitch, yaw: Number(yaw) }), [PITCH, YAW]);
    await page.evaluate(() => window.__frameClock.freeze());
    // Each frame the day moves on as a 24-minute day does (test mode holds the match's clock, and the day's, still).
    const step = (n) =>
      page.evaluate(([n, ms]) => {
        const dc = window.__cs.view.dayCycle;
        for (let i = 0; i < n; i++) {
          if (dc) dc.offsetSeconds += dc.minutes / 24 / (1000 / ms);
          window.__frameClock.step(ms);
        }
      }, [n, 1000 / FPS]);
    for (const part of PARTS) {
      // Take one effect out (and put the others back).
      await page.evaluate((part) => {
        const v = window.__cs.view;
        const sky = v.skyEffects;
        const cam = v.scene.activeCamera;
        sky.__held ??= { fog: sky.fog, rays: sky.rays };
        for (const k of ['fog', 'rays']) {
          const pp = sky.__held[k];
          if (!pp) continue;
          const on = cam._postProcesses.includes(pp);
          const want = !(part === `no${k}`) && !(part === 'noeffects');
          if (on && !want) cam.detachPostProcess(pp);
          if (!on && want) cam.attachPostProcess(pp);
        }
      }, part);
      await weather(part === 'noclouds' || part === 'noeffects' ? 0 : CLOUDS);
      for (const hour of HOURS.length ? HOURS : [null]) for (const flash of FLASH) {
        if (hour !== null) await page.evaluate((h) => { const dc = window.__cs.view.dayCycle; dc.snapNext = true; dc.offsetSeconds += ((((h - dc.sunHours) % 24) + 24) % 24) * dc.minutes * 60 / 24; }, hour);
        await page.evaluate((on) => {
          const box = document.getElementById('reduce-flashing');
          if (box.checked !== on) {
            box.checked = on;
            box.dispatchEvent(new Event('change'));
          }
        }, flash === 'on');
        await page.evaluate((ff) => (window.__cs.view.weather.clouds.fastForward = ff), FF);
        await step(30);
        await page.evaluate(() => {
          window.__probe.frames = [];
          window.__probe.on = true;
        });
        await step(FRAMES);
        const raw = await page.evaluate(() => {
          window.__probe.on = false;
          return window.__probe.frames;
        });
        const frames = raw.map((a) => ({ px: Uint8Array.from(a), w: W, h: H }));
        const stats = frames.map((f) => frameStats(f.px, W, H));
        const g = groundNumbers(stats);
        const r = analyseFrames(frames, FPS);
        const name = `${map}-${build}-${path}-${part}${hour !== null ? `-h${hour}` : ''}-flash${flash}`;
        const extra = await page.evaluate(() => ({ hours: +(window.__cs.view.dayCycle?.sunHours ?? -1).toFixed(2), fade: window.__cs.view.weather.clouds.stats.fade, sunI: +window.__cs.view.scene.getLightByName('sun').intensity.toFixed(2) }));
        writeFileSync(`${OUT}/${name}.png`, strip(raw));
        const row = { name, ...extra, ground: Object.fromEntries(Object.entries(g).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(4)) : +(+v).toFixed(4)])), check: summary(r), pass: r.pass };
        results.push(row);
        const gg = row.ground;
        console.log(`${name} h=${row.hours} fade=${row.fade?.toFixed?.(2)} sunI=${row.sunI} | ground L ${gg.meanL.join('-')} worst mean|dL| ${gg.worstMeanAbs} avg ${gg.avgMeanAbs} moved>=0.02 ${gg.worstMoved} worst px ${gg.worstPixel} worst dMean ${gg.worstDMean} flips ${gg.flips} first-last ${gg.firstToLast} | check ${r.pass ? 'pass' : 'FAIL'}: ${row.check}`);
      }
    }
    if (errors.length) console.log(`${map} ${path} errors: ${errors.slice(0, 5).join(' | ')}`);
    await ctx.close();
  }
}
writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
await browser.close();
