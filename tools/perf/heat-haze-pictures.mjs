// Heat haze pictures (docs/LOOK.md, "Heat haze"; game/heatHaze.ts): a room made in MapMaker (a striped wall, so a bend
// shows as wavy lines, a parked buggy, a roof for "inside"), played with MapMaker's Test; a burning patch, a fresh blast
// and the buggy's exhaust each framed against the stripes, by day and night, inside and out, at each graphics setting,
// Reduce flashing on and off. Each shot is the same frame drawn twice: the haze held off (before), then on (after). Writes PNGs to PICS_OUT (default the scratchpad given), named <scene>-<time>-<place>-<quality>-<flash>-<off|on>.png,
// and a JSON of what each shot drew.
//
//   node tools/perf/heat-haze-pictures.mjs    (after `pnpm build`; serves the build on PICS_PORT, default 4895)
//   PICS_OUT=<dir>  PICS_QUALITY=low,medium,high  PICS_TIME=day,night  PICS_PLACE=out,in  PICS_FLASH=on,off
//   PICS_SCENE=fire,blast,exhaust  PICS_SIZE=960x540  CHROMIUM=<path>  PICS_RENDERER=webgpu (the same on WebGPU)
//   PICS_PERF=1  also times frames with the pass held off (as before) and on, alternating, on the fire and exhaust scenes
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { installFrameClock } from '../../e2e/frameClock.mjs';

const PORT = process.env.PICS_PORT ?? '4895';
const CLIENT = `http://127.0.0.1:${PORT}`;
const OUT = process.env.PICS_OUT ?? 'heat-haze-pictures';
const list = (name, def) => (process.env[name] ?? def).split(',').filter(Boolean);
const QUALITIES = list('PICS_QUALITY', 'low,medium,high');
const TIMES = list('PICS_TIME', 'day,night');
const PLACES = list('PICS_PLACE', 'out,in');
const FLASHES = list('PICS_FLASH', 'on,off');
const SCENES = list('PICS_SCENE', 'fire,blast,exhaust');
const [VW, VH] = (process.env.PICS_SIZE ?? '960x540').split('x').map(Number);
const PERF = !!process.env.PICS_PERF;
const RENDERER = process.env.PICS_RENDERER ? `&renderer=${process.env.PICS_RENDERER}` : '';
mkdirSync(OUT, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const report = [];

/** Run `fn(match, me, arg)` where the page's match runs. */
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);

for (const quality of QUALITIES) {
  for (const time of TIMES) {
    for (const place of PLACES) {
      const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
      await ctx.addInitScript((g) => {
        try {
          localStorage.setItem('tiletrigger.graphics', g);
        } catch {}
      }, quality);
      await ctx.addInitScript(installFrameClock);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
      page.on('dialog', (d) => void d.accept().catch(() => {}));
      page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.text().slice(0, 200)); });
      await page.goto(`${CLIENT}/?mode=editor&test=1${RENDERER}`);
      await page.waitForFunction(() => window.__editor, null, { timeout: 120000 });
      await page.click('#ed-new');
      await page.click('#ed-new-sizes [data-size="96"]');
      await page.click('#ed-new-create');
      await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1, null, { timeout: 10000 });
      const made = await page.evaluate(([time, place]) => {
        const ed = window.__editor;
        const block = (id, at, size, tint) => ({ id, kind: 'block', position: at, size, yaw: 0, material: 'core.paint_matte', tint, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 5000 });
        // A wall 16 m wide at z = -21.5: vertical stripes 0.5 m wide, a dark band across, so a bend shows as wavy lines.
        const entities = [];
        for (let i = 0; i < 32; i++) entities.push(block(`hz_s${i}`, [-8 + i * 0.5 + 0.25, 0, -21.5], [0.5, 6, 0.3], i % 2 ? '#2a2f38' : '#e8e2d4'));
        entities.push(block('hz_band', [0, 2.6, -21.3], [16, 0.25, 0.1], '#1a1d22'));
        entities.push(block('hz_band2', [0, 4.2, -21.3], [16, 0.25, 0.1], '#c43c2c'));
        // Side walls, and a roof for "inside".
        entities.push(block('hz_w', [-8.2, 0, -16.5], [0.4, 6, 10], '#8f9aa8'), block('hz_e', [8.2, 0, -16.5], [0.4, 6, 10], '#8f9aa8'));
        if (place === 'in') entities.push(block('hz_roof', [0, 6, -16.5], [16.8, 0.3, 10.4], '#6c6660'));
        // A parked buggy side on, its back toward the middle of the wall.
        entities.push({ id: 'hz_car', position: [4.5, 0, -18.5], kind: 'mount', model: 'troop_buggy', yaw: Math.PI / 2, faction: null, respawnSeconds: null });
        const before = ed.doc.backdrop ?? null;
        const after = { scenery: 'hills', ground: 'grass', ...(before ?? {}), sky: time === 'night' ? 'night' : 'clear' };
        const ok = ed.run('Heat haze room', { kind: 'batch', commands: [{ kind: 'setBackdrop', before, after }, { kind: 'addEntities', entities }] });
        return { ok, n: ed.doc.entities.length };
      }, [time, place]);
      if (!made.ok) console.log('room not made', made);
      await page.evaluate(() => document.getElementById('ed-test').click());
      const playing = await page.waitForFunction(() => window.__cs?.local && window.__testStartMs, null, { timeout: 240000 }).then(() => true, () => false);
      if (!playing) {
        console.log(await page.evaluate(() => JSON.stringify({ toast: document.querySelector('.toast, #ed-toast')?.textContent, cs: !!window.__cs, local: !!window.__cs?.local, t: window.__testStartMs ?? null, ed: !document.getElementById('editor')?.hidden })));
        await page.screenshot({ path: `${OUT}/noplay-${quality}-${time}-${place}.png` });
        console.log('the room did not play', quality, time, place);
        await ctx.close();
        continue;
      }
      await page.evaluate(() => {
        if (document.pointerLockElement) document.exitPointerLock();
        window.__cs.input.setTouchEngaged(true);
      });
      // Bots away, you pinned 9 m from the wall, never dying.
      await sim(page, (m, me) => {
        clearInterval(self.__hzPin);
        const pin = () => {
          me.move = { ...me.move, pos: { x: 0, y: 0.05, z: -12.5 }, velY: 0, vx: 0, vz: 0, grounded: true };
          me.maxHealth = me.health = 100000;
          for (const [i, b] of m.combatants().filter((c) => c.bot).entries()) b.move = { ...b.move, pos: { x: 40 + i * 2, y: 0, z: 40 }, velY: 0, grounded: true };
        };
        pin();
        self.__hzPin = setInterval(pin, 1000 / 60);
      });
      await page.evaluate(() => Object.assign(window.__cs.input, { yaw: Math.PI, pitch: -0.05 }));
      await page.waitForFunction(() => Math.abs(window.__cs.view.cameraPosition().z + 12.5) < 0.3 && !!window.__cs.view.prewarmed, null, { timeout: 120000 }).catch(() => console.log('not placed'));
      await sleep(3000);
      // The HUD hidden.
      await page.evaluate(() => {
        const canvas = window.__cs.view.scene.getEngine().getRenderingCanvas();
        for (const el of document.body.querySelectorAll('body > *')) if (!el.contains(canvas)) el.style.visibility = 'hidden';
      });
      // From here the page's clock moves only when stepped (e2e/frameClock.mjs), 30 frames a second, however slowly
      // the frames are drawn: the blast is pictured at the same age every run, and each before/after pair is one
      // frame drawn twice.
      await page.evaluate(() => window.__frameClock.freeze());
      const step = (n) => page.evaluate((n) => { for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 30); }, n);
      /** The haze held off (before) or on (after), a frame drawn, the canvas saved; what the haze drew. */
      const grab = async (path, on) => {
        const r = await page.evaluate((on) => {
          const v = window.__cs.view;
          if (v.heatHaze) v.heatHaze.hold = !on;
          // Before: a frame stepped. After: the same frame drawn again with the haze on (no clock step, so the camera,
          // which sways a little frame to frame, and everything else stand exactly as in the before shot).
          if (on) v.render();
          else window.__frameClock.step(1000 / 30);
          const png = v.scene.getEngine().getRenderingCanvas().toDataURL('image/png');
          return { png, stats: { ...(v.heatHaze?.stats ?? {}), shown: v.heatHaze?.shown ?? [] } };
        }, on);
        writeFileSync(path, Buffer.from(r.png.split(',')[1], 'base64'));
        return r.stats;
      };
      for (const flash of FLASHES) {
        await page.evaluate((on) => {
          const box = document.getElementById('reduce-flashing');
          if (box && box.checked !== on) {
            box.checked = on;
            box.dispatchEvent(new Event('change'));
          }
        }, flash === 'on');
        for (const scene of SCENES) {
          const name = `${scene}-${time}-${place}-${quality}-flash${flash}`;
          // Start the heat: a patch of fire 1.2 m across in front of the wall, a blast there, or the buggy's engine on.
          const started = await page.evaluate((scene) => {
            const v = window.__cs.view;
            const h = v.heatHaze;
            if (h) {
              h.exhaustAll = scene === 'exhaust';
              h.hold = false;
            }
            if (scene === 'fire') v.fires.start('hzfire', { splat: 0, middle: { x: -2, y: 0, z: -19.8 }, radius: 1.2, from: { x: -2, z: -19.8 }, left: 60 });
            if (scene === 'blast') v.explosion({ x: -1.5, y: 0.3, z: -20 }, 3);
            return { haze: !!h };
          }, scene);
          // The fire caught and spread (3 s), the blast 0.4 s on (its heat full, its fireball thinning), the exhaust idling.
          await step(scene === 'fire' ? 90 : scene === 'blast' ? 12 : 30);
          await grab(`${OUT}/${name}-off.png`, false);
          const stats = await grab(`${OUT}/${name}-on.png`, true);
          // PICS_PERF: frames timed (real time, the page clock stepped) with the pass held off (as before) and on.
          let perf = null;
          if (PERF && scene !== 'blast') {
            perf = await page.evaluate((rounds) => {
              const v = window.__cs.view;
              const h = v.heatHaze;
              // (Date.now and performance.now are the frozen page clock; a new Date reads the real one.)
              const time = (on, n) => {
                if (h) h.hold = !on;
                window.__frameClock.step(1000 / 30);
                const a = new Date().getTime();
                // (Each frame waited for: a pixel read back, so the GPU's work counts, not just its submission.)
                const gl = v.scene.getEngine()._gl;
                const px = new Uint8Array(4);
                for (let i = 0; i < n; i++) {
                  window.__frameClock.step(1000 / 30);
                  gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
                }
                return (new Date().getTime() - a) / n;
              };
              const off = [];
              const on = [];
              for (let i = 0; i < rounds; i++) {
                off.push(time(false, 6));
                on.push(time(true, 6));
              }
              if (h) h.hold = false;
              const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length;
              return { offMs: mean(off), onMs: mean(on), scriptMs: h ? h.stats.ms / Math.max(1, h.stats.frames) : 0 };
            }, 4);
            console.log('perf', name, JSON.stringify(perf));
          }
          report.push({ name, ...started, stats, perf });
          console.log(name, JSON.stringify(stats));
          await page.evaluate(() => {
            const v = window.__cs.view;
            v.fires.clear();
            if (v.heatHaze) v.heatHaze.exhaustAll = false;
          });
          // The blast's heat gone (2.6 s) before the next picture.
          await step(scene === 'blast' ? 90 : 3);
        }
      }
      await ctx.close();
      await ctx.close();
    }
  }
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
stop();
process.exit(0);
