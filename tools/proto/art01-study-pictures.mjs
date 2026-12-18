// PROTO (proto/art01-study, never merged): pictures of maps/art01_study.json through the client's own renderer.
//   pnpm build && (cd packages/client && pnpm exec vite preview --port 4893 &)
//   node tools/proto/art01-study-pictures.mjs http://127.0.0.1:4893 <raw dir> [high|low]
// The camera is the match's own, moved each frame (as tools/content/look-clouds-pictures.mjs); noon, clear, no wind.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [base = 'http://127.0.0.1:4893', out = '/tmp/art01-raw', quality = 'high'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const Q = { jt: [-30, -30], jp: [30, -30], st: [-30, 30], sp: [30, 30] };
const views = {
  approach: (c) => ({ from: [c[0], 1.7, c[1] - 28], target: [c[0], 2, c[1] + 13] }),
  inside: (c) => ({ from: [c[0] + 0.5, 2.6, c[1] + 15.5], target: [c[0] - 6, -0.5, c[1] - 14] }),
  overhead: (c) => ({ from: [c[0], 66, c[1] - 7], target: [c[0], 0, c[1]] }),
  near: (c) => ({ from: [c[0] + 1, 1.7, c[1] - 22], target: [c[0] - 9, -0.4, c[1] - 14] }),
  far: (c) => ({ from: [c[0] + 26, 24, c[1] - 48], target: [c[0] - 3, 0, c[1]] }),
};
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('tiletrigger.setup', '1'); }, quality);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${base}/?offline=art01_study&gamemode=core.tdm&bots=0&daycycle=0&test=1`);
await page.waitForFunction(() => window.__cs?.view && window.__cs.local, null, { timeout: 300000 });
await page.evaluate(() => new Promise((r) => setTimeout(r, 6000)));
for (const [vk, vf] of Object.entries(views)) {
  if (quality === 'low' && vk !== 'approach' && vk !== 'overhead') continue;
  for (const [qk, c] of Object.entries(Q)) {
    const shot = vf(c);
    await page.evaluate(async ({ shot, q }) => {
      const v = window.__cs.view;
      if (!window.__shotCam) {
        const st = document.createElement('style');
        st.textContent = '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #fight-hint { display: none !important; }';
        document.head.appendChild(st);
        window.__shotCam = v.camera;
        const pc = v.camera;
        v.scene.onBeforeRenderObservable.add(() => {
          const p = window.__shotPose; if (!p) return;
          pc.parent = null; pc.position.copyFrom(p.pos); pc.setTarget(p.target); pc.fov = 0.9; pc.maxZ = 5000;
          pc.computeWorldMatrix(true);
          for (const m of pc.getChildMeshes(false)) m.layerMask = 0;
          for (const a of v.avatars?.values() ?? []) { a.root.setEnabled(false); a.placeholder?.setEnabled(false); }
        });
        const parts = v.cycleParts;
        if (parts) { const sky = parts.setTime(12, 12); if (sky) parts.relight(sky); parts.sunTurned(); parts.setGlow(0); }
        v.setWeather({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q);
      }
      const V = window.__shotCam.position.constructor;
      window.__shotPose = { pos: new V(...shot.from), target: new V(...shot.target) };
      const f0 = v.scene.getFrameId(); while (v.scene.getFrameId() < f0 + 30) await new Promise((r) => setTimeout(r, 50));
    }, { shot, q: quality });
    const file = `${out}/${quality}-${vk}-${qk}.png`;
    await page.screenshot({ path: file });
    console.log(file);
  }
}
await browser.close();
