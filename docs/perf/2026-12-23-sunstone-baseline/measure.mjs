// What Sunstone Crag draws at fixed views: the "before" of the in-house rock and debris families, and the same command after each one.
// Counts only (draw calls, triangles, materials, programs, pictures); nothing about frame rate.
//   from a worktree with a build:  node <this file> <site dir> <out.json> [pictures dir]      CHROMIUM=<path>
//   QUALITIES=low,medium,high   SEATS=1,2   MAP=sunstone_crag
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

/** Where each view stands (x, z; y is the ground's, or `up` metres over it), which way it looks (degrees from +z towards +x) and how far down. */
const VIEWS = [
  { name: '-36, 42', x: -36, z: 42, yaw: 300 },
  { name: '-66, 90', x: -66, z: 90, yaw: 180 },
  { name: '-90, 36', x: -90, z: 36, yaw: 30 },
  { name: '-24, 84', x: -24, z: 84, yaw: 240 },
  { name: '102, 48', x: 102, z: 48, yaw: 270 },
  { name: 'from above', x: -60, z: 20, yaw: 0, up: 55, down: 50 },
];
const [SITE, OUT, SHOTS] = process.argv.slice(2);
const QUALITIES = (process.env.QUALITIES ?? 'low,medium,high').split(',');
const SEATS = (process.env.SEATS ?? '1,2').split(',').map(Number);
const MAP = process.env.MAP ?? 'sunstone_crag';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PORT = String(4500 + Math.floor(Math.random() * 90));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', SITE, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const all = [];

for (const quality of QUALITIES)
  for (const seats of SEATS) {
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
    await ctx.addInitScript((q) => {
      localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0');
      // Every draw call: whose it is (`shadow` while a shadow map is drawn), its triangles and the program it runs.
      const st = (self.__n = { on: false, shadow: 0, main: 0, mainT: 0, sh: 0, shT: 0, programs: new Set(), now: null });
      const P = WebGL2RenderingContext.prototype, use = P.useProgram; P.useProgram = function (p) { st.now = p; return use.call(this, p); };
      for (const [n, count] of Object.entries({ drawElements: (a) => a[1], drawArrays: (a) => a[2], drawElementsInstanced: (a) => a[1] * a[4], drawArraysInstanced: (a) => a[2] * a[3] })) {
        const o = P[n]; P[n] = function (...a) { if (st.on) { const t = count(a) / 3; st.programs.add(st.now); if (st.shadow > 0) { st.sh++; st.shT += t; } else { st.main++; st.mainT += t; } } return o.apply(this, a); };
      }
    }, quality);
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
    await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=1&test=1&seed=1&god=1&govern=0${seats === 2 ? '&seats=2' : ''}`);
    await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && !!window.__cs.view.prewarmed && (n === 1 || window.__couch?.seats?.[0]?.seat.local?.alive), seats, { timeout: 1500000, polling: 1000 });
    await sleep(8000);
    await page.evaluate(() => {
      const v = window.__cs.view, m = window.__match; m.phaseEndTick = Infinity;
      for (const g of [v.atmosphere.shadows, ...(v.atmosphere.seatShadows?.values?.() ?? [])]) { const map = g?.getShadowMap(); map?.onBeforeRenderObservable.add(() => self.__n.shadow++); map?.onAfterRenderObservable.add(() => self.__n.shadow--); }
      // Nobody in the picture but the ground, the pieces and your own gun.
      v.scene.onBeforeRenderObservable.add(() => { for (const a of v.avatars.values()) a.root.setEnabled(false); });
      // The eye is pinned: a player held in the air sinks a little between two holds, never twice the same.
      v.scene.onBeforeRenderObservable.add(() => { const cams = v.scene.activeCameras?.length ? v.scene.activeCameras : [v.scene.activeCamera]; self.__spots?.forEach((L, k) => cams[k]?.position.set(L.x, L.y + 1.64, L.z)); });
      const mats = (self.__mats = new Set()); v.scene.onAfterCameraRenderObservable.add(() => { if (!self.__n.on) return; const l = v.scene.getActiveMeshes(); for (let i = 0; i < l.length; i++) if (l.data[i]?.material) mats.add(l.data[i].material); });
      self.__at = (list) => { clearInterval(self.__hold); self.__hold = setInterval(() => list.forEach((L, k) => { if (!L) return; const c = m.slots[k ? window.__couch.seats[0].slot : window.__cs.slot]; c.health = 100; c.move = { ...c.move, velY: 0, grounded: true, pos: { x: L.x, y: L.y, z: L.z } }; const i = k ? window.__couch.seats[0].seat.input : window.__cs.input; i.yaw = L.yaw; i.pitch = L.pitch; }), 8); };
    });
    for (const [i, view] of VIEWS.entries()) {
      const put = seats === 2 ? [view, VIEWS[(i + 1) % VIEWS.length]] : [view];
      const r = await page.evaluate(async (put) => {
        const v = window.__cs.view, s = v.scene, st = self.__n, frames = (n) => new Promise((done) => { let k = 0; const o = s.onAfterRenderObservable.add(() => { if (++k >= n) { s.onAfterRenderObservable.remove(o); done(); } }); });
        const spots = put.map((p) => { const g = v.raycastLevel({ x: p.x, y: 60, z: p.z }, { x: 0, y: -1, z: 0 }, 120); const y = typeof g === 'number' ? 60 - g : (g?.point?.y ?? 60 - (g?.distance ?? g?.dist ?? 60)); return { x: p.x, y: y + (p.up ?? 0.02), z: p.z, yaw: (p.yaw * Math.PI) / 180, pitch: (-(p.down ?? 3) * Math.PI) / 180 }; }); self.__at(spots); self.__spots = spots;
        const eyesNow = () => (s.activeCameras?.length ? s.activeCameras : [s.activeCamera]).slice(0, spots.length).map((c) => c.globalPosition.asArray().map((x) => +x.toFixed(1)));
        const there = () => { const eyes = eyesNow(); return eyes.length === spots.length && eyes.every(([x, y, z], k) => Math.hypot(x - spots[k].x, y - spots[k].y - 1.64, z - spots[k].z) < 0.3); };
        // The eye itself must be there, and still there after the count.
        for (let k = 0; k < 600 && !there(); k++) await frames(1);
        // Levels of detail, the plants' rings and the shadow cache catch up first.
        await frames(40); await new Promise((r) => setTimeout(r, 4000)); await frames(20);
        const N = 24, before = there(); Object.assign(st, { main: 0, mainT: 0, sh: 0, shT: 0 }); st.programs.clear(); self.__mats.clear(); st.on = true; await frames(N); st.on = false; const after = there();
        const e = s.getEngine(), tex = e.getLoadedTexturesCache();
        return { eyes: eyesNow(), inPlace: before && after, draws: Math.round(st.main / N), triangles: Math.round(st.mainT / N), shadowDraws: Math.round(st.sh / N), shadowTriangles: Math.round(st.shT / N), materials: self.__mats.size, programsUsed: st.programs.size, programs: Object.keys(e._compiledEffects).length, pictures: tex.length, picturesMiB: +tex.reduce((a, t) => a + (t.width * t.height * 4 * Math.max(1, t.depth || 1) * (t.isCube ? 6 : 1)) / 1048576, 0).toFixed(1) };
      }, put);
      all.push({ quality, seats, view: view.name, ...r }); console.log(JSON.stringify(all.at(-1)));
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/${quality}-${seats}-${i}.png` });
    }
    await ctx.close(); writeFileSync(OUT, JSON.stringify(all, null, 1));
  }
await browser.close(); process.exit(0);
