// The sun's shafts, probed in a running match: from the spawn you are turned to face the sun (both yaw senses, pitch up
// and down), and a picture is saved for each, with the number of meshes in the shafts' occluder picture.
//   PROBE_PORT=4898 node tools/perf/shafts-probe.mjs <dir for pictures>     (after `pnpm build`; CHROMIUM=<path>)
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = Number(process.env.PROBE_PORT ?? 4898), OUT = process.argv[2];
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
try {
  await sleep(5000);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?offline=st_johns&gamemode=core.tdm&bots=0&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await sleep(20000);
  const sun = await page.evaluate(() => {
    const l = window.__cs.view.scene.lights.find((x) => x.direction && x.getClassName() === 'DirectionalLight');
    const me = window.__match.slots[window.__cs.slot]; const p = { ...me.move.pos };
    setInterval(() => { me.health = 100; me.move.pos.x = p.x; me.move.pos.z = p.z; }, 30);
    return l ? [-l.direction.x, -l.direction.y, -l.direction.z] : null;
  });
  console.log('to the sun', JSON.stringify(sun));
  const el = Math.asin(sun[1] / Math.hypot(...sun));
  let k = 0;
  for (const yaw of [Math.atan2(sun[0], sun[2]), Math.atan2(-sun[0], -sun[2]), Math.atan2(sun[0], -sun[2]), Math.atan2(-sun[0], sun[2])]) for (const pitch of [el * 0.7, -el * 0.7]) {
    await page.evaluate(([yaw, pitch]) => { window.__cs.input.yaw = yaw; window.__cs.input.pitch = pitch; }, [yaw, pitch]);
    await sleep(8000);
    const n = await page.evaluate(() => {
      const s = window.__cs.view.scene; const out = [];
      for (const t of s.textures) if (t.name === 'volumetricLightScatteringMap') out.push(t.renderList?.length ?? -1);
      return out;
    });
    console.log(`view ${k}: yaw ${yaw.toFixed(2)} pitch ${pitch.toFixed(2)}, occluder list ${JSON.stringify(n)}`);
    await page.screenshot({ path: `${OUT}/view${k++}.png`, timeout: 120000 }).catch((e) => console.log('no picture', e.message));
  }
  await browser.close();
} finally { try { process.kill(-server.pid); } catch {} }
