// Which drawn materials are frozen (game/meshSelection.ts freezeStaticMaterials) and which are worked out again on every
// draw: the meshes the camera draws in a running match, grouped by material name, with frozen or not.
//   PROBE_BOTS=64 node tools/perf/frozen-census.mjs [map]     (after `pnpm build`; CHROMIUM=<path>)
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = Number(process.env.PROBE_PORT ?? 4895), MAP = process.argv[2] ?? 'st_johns', BOTS = process.env.PROBE_BOTS ?? '64';
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
try {
  await sleep(5000);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=${BOTS}&test=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 1500000, polling: 1000 });
  const f0 = await page.evaluate(() => window.__cs.view.scene.getFrameId());
  // Materials freeze 120 frames after their meshes come, looked at every 60: wait 400 frames.
  await page.waitForFunction((f0) => window.__cs.view.scene.getFrameId() > f0 + 400, f0, { timeout: 1500000, polling: 2000 });
  const out = await page.evaluate(() => {
    const s = window.__cs.view.scene; const act = s.getActiveMeshes(); const by = new Map();
    for (let i = 0; i < act.length; i++) {
      const m = act.data[i]; const mats = m.material?.subMaterials ?? [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        const k = `${mat.isFrozen ? 'frozen' : 'LIVE'} ${mat.getClassName()} ${mat.name.replace(/\d+/g, '#').slice(0, 44)} <- ${m.name.replace(/-?\d+/g, '#').slice(0, 40)}`;
        by.set(k, (by.get(k) ?? 0) + 1);
      }
    }
    const rows = [...by].sort((a, b) => b[1] - a[1]); let fr = 0, live = 0;
    for (const [k, n] of rows) k.startsWith('frozen') ? (fr += n) : (live += n);
    return { active: act.length, frozen: fr, live, liveRows: rows.filter(([k]) => k.startsWith('LIVE')).slice(0, 60), frozenRows: rows.filter(([k]) => k.startsWith('frozen')).slice(0, 12) };
  });
  console.log(`active meshes ${out.active}: frozen materials on ${out.frozen}, worked out every draw on ${out.live}`);
  for (const [k, n] of out.liveRows) console.log(String(n).padStart(4), k);
  console.log('frozen, most used:'); for (const [k, n] of out.frozenRows) console.log(String(n).padStart(4), k);
  await browser.close();
} finally { try { process.kill(-server.pid); } catch {} }
