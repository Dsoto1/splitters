// Pictures of the moving clouds and their shadows (docs/LOOK.md "Moving clouds and cloud shadows"): canyon by day and
// dusk, clear, half and overcast, High/Medium/Low, from above, top-down, from the ground at the building and from inside
// its doorway, with the clouds' clock held (0 s against 30-40 s shows the shadows moving).
//   pnpm build && (cd packages/client && pnpm exec vite preview --port 4391 &)
//   node tools/content/look-clouds-pictures.mjs http://127.0.0.1:4391 [outdir=docs/pictures] [high|medium|low]
// CHROMIUM=<path> launches that browser. The pictures are drawn through the match's own camera, moved each frame
// (view.photoCamera()'s output didn't reach the canvas in a running match); the view model and avatars are hidden.
import { chromium } from 'playwright';
const [base = 'http://127.0.0.1:4391', out = 'docs/pictures', only] = process.argv.slice(2);
const B = [2, 3, -79]; // the canyon's building
const W = (clouds) => ({ fall: 'none', amount: 0, wind: 0.5, fog: 0, clouds });
const HIGH = { x: 0, y: 2, z: -40 };
const sets = {
  high: [
    { name: 'clear-high', w: W(0), target: [0, 0, -40], offset: [60, 90, 90], clock: 0 },
    { name: 'half-high-0s', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 0 },
    { name: 'half-high-40s', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 40 },
    { name: 'over-high', w: W(1), target: [0, 0, -40], offset: [60, 90, 90], clock: 0 },
    { name: 'half-top-0s', w: W(0.5), target: [0, 0, -40], offset: [0.01, 260, 0.01], clock: 0 },
    { name: 'half-top-30s', w: W(0.5), target: [0, 0, -40], offset: [0.01, 260, 0.01], clock: 30 },
    { name: 'half-building-0s', w: W(0.5), target: B, from: [-24, 1.8, -50], clock: 0 },
    { name: 'half-building-30s', w: W(0.5), target: B, from: [-24, 1.8, -50], clock: 30 },
    { name: 'over-building', w: W(1), target: B, from: [-24, 1.8, -50], clock: 0 },
    { name: 'half-sky', w: W(0.5), target: [0, 120, -300], offset: [0, -118, 260], clock: 0 },
    { name: 'over-sky', w: W(1), target: [0, 120, -300], offset: [0, -118, 260], clock: 0 },
    { name: 'dusk-high', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 0, time: 18.5 },
    { name: 'dusk-sky', w: W(0.5), target: [0, 120, -300], offset: [0, -118, 260], clock: 0, time: 18.5 },
    { name: 'half-door', w: W(0.5), target: [4, 1.6, -40], from: [4, 1.7, -82], clock: 0 },
  ],
  medium: [
    { name: 'half-medium-0s', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 0 },
    { name: 'half-medium-40s', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 40 },
    { name: 'half-medium-building', w: W(0.5), target: B, from: [-24, 1.8, -50], clock: 0 },
    { name: 'half-medium-top', w: W(0.5), target: [0, 0, -40], offset: [0.01, 260, 0.01], clock: 0 },
    { name: 'dusk-medium', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 0, time: 18.5 },
  ],
  low: [
    { name: 'half-low', w: W(0.5), target: [0, 0, -40], offset: [60, 90, 90], clock: 0 },
    { name: 'half-low-sky', w: W(0.5), target: [0, 120, -300], offset: [0, -118, 260], clock: 0 },
  ],
};
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [q, shots] of Object.entries(sets)) {
  if (only && only !== q) continue;
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('tiletrigger.setup', '1'); }, q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${base}/?offline=canyon&gamemode=core.tdm&bots=0&daycycle=0&test=1`);
  await page.waitForFunction(() => window.__cs?.view && window.__cs.local, null, { timeout: 240000 });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 6000)));
  for (const shot of shots) {
    const info = await page.evaluate(async ({ shot, q }) => {
      const v = window.__cs.view;
      if (!window.__shotCam) {
        const st = document.createElement('style');
        st.textContent = '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #fight-hint { display: none !important; }';
        document.head.appendChild(st);
        for (const a of v.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); }
        window.__shotCam = v.camera;
        const pc = v.camera;
        v.scene.onBeforeRenderObservable.add(() => {
          const p = window.__shotPose; if (!p) return;
          pc.parent = null; pc.position.copyFrom(p.pos); pc.setTarget(p.target); pc.fov = 0.9; pc.maxZ = 5000;
          pc.computeWorldMatrix(true);
          for (const m of pc.getChildMeshes(false)) m.layerMask = 0;
          for (const a of v.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); }
        });
      }
      const parts = v.cycleParts;
      const t = shot.time ?? 12;
      if (window.__shotTime !== t && parts) { const sky = parts.setTime(t, t); if (sky) parts.relight(sky); parts.sunTurned(); parts.setGlow(0); window.__shotTime = t; }
      v.setWeather(shot.w, q);
      v.weather.clouds.clock = shot.clock;
      const cam = window.__shotCam;
      const V = cam.position.constructor;
      const target = new V(...shot.target);
      const pos = shot.from ? new V(...shot.from) : new V(target.x + shot.offset[0], target.y + shot.offset[1], target.z + shot.offset[2]);
      window.__shotPose = { pos, target };
      const f0 = v.scene.getFrameId(); while (v.scene.getFrameId() < f0 + 30) await new Promise((r) => setTimeout(r, 50));
      return v.weather.clouds.stats;
    }, { shot, q });
    console.log(q, shot.name, JSON.stringify(info));
    await page.screenshot({ path: `${out}/look-clouds-${shot.name}.jpg`, quality: 82, type: 'jpeg' });
  }
  await ctx.close();
}
await browser.close();
