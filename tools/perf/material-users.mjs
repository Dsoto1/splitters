// Who uses a material: every mesh in a running match drawn with a material whose name matches, by mesh name, with what
// the freezing rule reads (game/meshSelection.ts neverChangesMaterial): root, frozen world matrix, skinned, switched on.
//   node tools/perf/material-users.mjs 'env_env\.(bark|leaf)$|^kit_stone$' [map]     (after `pnpm build`; CHROMIUM=<path>)
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = Number(process.env.PROBE_PORT ?? 4894), RE = process.argv[2], MAP = process.argv[3] ?? 'st_johns';
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
try {
  await sleep(5000);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('page error', e.message));
  await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.tdm&bots=${process.env.PROBE_BOTS ?? 8}&test=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 1500000, polling: 1000 });
  const f0 = await page.evaluate(() => window.__cs.view.scene.getFrameId());
  await page.waitForFunction((f0) => window.__cs.view.scene.getFrameId() > f0 + 400, f0, { timeout: 1500000, polling: 2000 });
  const rows = await page.evaluate((src) => {
    const re = new RegExp(src); const s = window.__cs.view.scene; const by = new Map();
    for (const m of s.meshes) {
      const mats = m.material?.subMaterials ?? [m.material];
      for (const mat of mats) {
        if (!mat || !re.test(mat.name)) continue;
        let root = m; while (root.parent) root = root.parent;
        const k = `${mat.name} #${mat.uniqueId} ${mat.isFrozen ? 'frozen' : 'LIVE'} <- ${m.name.replace(/-?\d+/g, '#').slice(0, 50)} | root ${root.name.replace(/-?\d+/g, '#').slice(0, 30)} | ${m.getClassName()}${m.isWorldMatrixFrozen ? ' worldFrozen' : ''}${m.skeleton ? ' skinned' : ''}${m.isEnabled() ? '' : ' off'}${m.material?.subMaterials ? ' (multi)' : ''}`;
        by.set(k, (by.get(k) ?? 0) + 1);
      }
    }
    return [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, RE);
  for (const [k, n] of rows) console.log(String(n).padStart(4), k);
  await browser.close();
} finally { try { process.kill(-server.pid); } catch {} }
