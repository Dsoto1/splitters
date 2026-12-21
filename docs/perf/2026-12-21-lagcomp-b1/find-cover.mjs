// LAGCOMP-ROUND B1 prototype (proto/lagcomp-b1, never merges): find a cover edge on Iron Compound for cover.mjs.
// A target running along +x from `from`, seen by a shooter standing at `shooter`: where along the run its head and chest
// stop being in the shooter's sight (the match's own physics ray). Prints, per candidate lane, the open run before the
// first blocked point and how long it stays blocked.
//   CLIENT=http://127.0.0.1:<port> CHROMIUM=<chrome> node docs/perf/2026-12-21-lagcomp-b1/find-cover.mjs
import { createRequire } from 'node:module';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { CLIENT } = process.env;
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 300000 });
const out = await page.evaluate(() =>
  window.__sim.eval(
    ((m) => {
      const ph = m.physics;
      const clear = (a, b) => {
        const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
        const len = Math.hypot(d.x, d.y, d.z);
        const hit = ph.raycastNormal(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len);
        return !hit || hit.dist >= len - 0.05;
      };
      // Ground: a ray down from 6 m.
      const ground = (x, z) => { const h = ph.raycastNormal({ x, y: 6, z }, { x: 0, y: -1, z: 0 }, 8); return h ? 6 - h.dist : null; };
      const found = [];
      for (let z = -36; z <= 76; z += 3)
        for (let x0 = -12; x0 <= 60; x0 += 3) {
          const g0 = ground(x0, z);
          if (g0 === null || Math.abs(g0) > 0.3) continue;
          for (const [sx, sz] of [[x0 + 14, z - 9], [x0 + 14, z + 9]]) {
            const gs = ground(sx, sz);
            if (gs === null || Math.abs(gs) > 0.3) continue;
            const eye = { x: sx, y: gs + 1.6, z: sz };
            const prof = [];
            let flat = true;
            for (let i = 0; i <= 100; i++) {
              const x = x0 + i * 0.1;
              const g = ground(x, z);
              if (g === null || Math.abs(g - g0) > 0.15) { flat = false; break; }
              prof.push(clear(eye, { x, y: g + 1.65, z }) ? 1 : 0);
            }
            if (!flat) continue;
            const firstBlocked = prof.indexOf(0);
            if (firstBlocked < 50) continue;
            let n = 0;
            while (firstBlocked + n < prof.length && prof[firstBlocked + n] === 0) n++;
            if (n < 15) continue;
            found.push({ from: [x0, +g0.toFixed(2), z], shooter: [sx, +gs.toFixed(2), sz], openM: firstBlocked / 10, blockedM: n / 10 });
          }
        }
      return found;
    }).toString(),
    null,
  ),
);
console.log(JSON.stringify(out.slice(0, 40), null, 0));
console.log(`${out.length} candidates`);
await browser.close();
