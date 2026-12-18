// Texture units used by each built program, and the level's merged array textures and blend borders, on one map once
// the loading gate's warm-up is done (ART budget B1-B5). From the repo root, after `pnpm build`:
//   MAP=step_temple GFX=high CHROMIUM=<chrome> node docs/perf/2026-12-18-art-budget/samplers.mjs > out.json
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = '4894', CLIENT = `http://127.0.0.1:${PORT}`, MAP = process.env.MAP ?? 'step_temple';
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', 'dist', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 120; i++) { try { if ((await fetch(CLIENT)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); } catch {} }, process.env.GFX ?? 'high');
const page = await ctx.newPage();
await page.goto(`${CLIENT}/?offline=${MAP}&test=1&bots=0`);
await page.waitForFunction(() => window.__cs?.view?.prewarmed, null, { timeout: 400000, polling: 1000 });
const r = await page.evaluate(() => {
  const v = window.__cs.view, scene = v.scene, eng = scene.getEngine();
  const progs = [];
  for (const [key, e] of Object.entries(eng._compiledEffects ?? {})) {
    const s = e._samplerList ?? e.getSamplers?.() ?? [];
    progs.push({ n: s.length, name: key.split('@')[0].slice(0, 60), s: s.join(',') });
  }
  progs.sort((a, b) => b.n - a.n);
  const arrays = scene.textures.filter((t) => /^level(Colors|Normals)_/.test(t.name)).map((t) => ({ name: t.name, size: t.getSize().width, layers: t.depth ?? t._depth ?? t.getInternalTexture()?.depth }));
  const merged = scene.meshes.filter((m) => /_merged_/.test(m.name)).length;
  const blends = scene.meshes.filter((m) => /_terrainblend_/.test(m.name)).map((m) => m.name);
  const maxU = eng._gl.getParameter(eng._gl.MAX_TEXTURE_IMAGE_UNITS);
  return { maxU, top: progs.slice(0, 8), levelProgs: progs.filter((p) => /levelColors/.test(p.s)).map((p) => p.n + ' ' + p.s), arrays, merged, blends };
});
console.log(JSON.stringify(r, null, 1));
await browser.close(); process.exit(0);
