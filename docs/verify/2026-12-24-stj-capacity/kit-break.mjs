// What a break costs in the frame it shows in, with our own kit's surfaces as nine materials and as one (KIT-ONE-MATERIAL): in the square with the most furniture that can break, one piece and ten
// pieces off and on again, 60 times each, the ways in turns; the time of the game's own two calls (`shown`, `stepBroken`), the lists set and their bytes. Real buffers, software drawing.
//   node kit-break.mjs <built client (VITE_TEST_HOOKS=1)> <low|medium|high> <out.json> <map id> …
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, quality, out, ...maps] = process.argv.slice(2), PORT = process.env.PORT ?? '5577', URL0 = `http://localhost:${PORT}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort', '--outDir', dist], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 100 && !(await fetch(URL0).then((r) => r.ok, () => false)); i++) await sleep(200);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const results = [];
for (const id of maps) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript((g) => {
    try { for (const [k, v] of Object.entries({ 'tiletrigger.graphics': g, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.sim': 'main' })) localStorage.setItem(k, v); } catch {}
    const up = (window.__up = { lists: 0, bytes: 0 }), P = WebGL2RenderingContext.prototype, data = P.bufferData;
    P.bufferData = function (t, d, ...a) { if (t === this.ELEMENT_ARRAY_BUFFER) { up.lists++; up.bytes += d?.byteLength ?? d ?? 0; } return data.call(this, t, d, ...a); };
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) P[f] = function () {};
  }, quality);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${URL0}/?offline=${id}&test=1&god=1`, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__cs.view.propBatches?.live, null, { timeout: 400000 });
  await sleep(3000);
  const r = await page.evaluate(async () => {
    const view = window.__cs.view, pb = view.propBatches, engine = view.scene.getEngine(), up = window.__up, mid = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
    engine.stopRenderLoop();
    const kit = [...pb.byRoot.values()].map((x) => x.copy).filter((c) => c.merged && c.breakable && c.cell && c.root.isEnabled() && /^kit\//.test(c.group.model.path));
    if (!kit.length) return null;
    const by = new Map();
    for (const c of kit) by.set(c.cell, [...(by.get(c.cell) ?? []), c]);
    const [cell, all] = [...by].sort((a, b) => b[1].length - a[1].length)[0];
    // The camera in the middle of them, so they are drawn at full detail.
    const at = new view.camera.position.constructor(all.reduce((n, c) => n + c.x, 0) / all.length, all.reduce((n, c) => n + c.y, 0) / all.length + 1, all.reduce((n, c) => n + c.z, 0) / all.length);
    const near = [...all].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)), got = {};
    const make = (one) => { pb.kitOne = one; for (const g of pb.groups.values()) g.stale = true; pb.lastX = Infinity; pb.update(at); };
    for (let round = 0; round < 6; round++) for (const one of [false, true]) {
      make(one);
      for (const n of [1, 10]) {
        const pick = near.slice(0, n), row = ((got[one ? 'one' : 'nine'] ??= {})[n] ??= { ms: [], lists: [], bytes: [], pieces: pick.length });
        for (let k = 0; k < 20; k++) {
          const on = k % 2 === 1;
          for (const c of pick) c.root.setEnabled(on);
          up.lists = up.bytes = 0;
          const t = performance.now();
          for (const c of pick) pb.shown(c.root);
          pb.stepBroken();
          row.ms.push(performance.now() - t); row.lists.push(up.lists); row.bytes.push(up.bytes);
          await new Promise((r) => setTimeout(r, 2));
        }
      }
    }
    const meshes = cell.meshes.filter((m) => /_kit_/.test(m.mesh.name)).length, said = {};
    for (const [way, by] of Object.entries(got)) for (const [n, r] of Object.entries(by)) (said[way] ??= {})[n] = { pieces: r.pieces, ms: +mid(r.ms).toFixed(2), longest: +Math.max(...r.ms).toFixed(2), lists: mid(r.lists), kB: Math.round(mid(r.bytes) / 1024) };
    return { pieces: all.length, copies: cell.copies?.length ?? null, meshes, said };
  });
  results.push({ map: id, quality, ...r, errors });
  if (!r) console.log(`${id}: no kit furniture that can break in a merged square`);
  else for (const n of [1, 10]) console.log(`${id}, ${quality}, the square with ${r.pieces} pieces that can break, ${r.said.nine[n].pieces} at once: ${['nine', 'one'].map((w) => `${w} ${r.said[w][n].ms} ms (longest ${r.said[w][n].longest}), ${r.said[w][n].lists} lists, ${r.said[w][n].kB} kB`).join(' -> ')}${errors.length ? `; page errors: ${errors.join(' | ')}` : ''}`);
  await ctx.close();
}
writeFileSync(out, JSON.stringify(results));
await browser.close();
process.exit(results.some((r) => r.errors.length) ? 1 : 0); // (the server beside it would keep it waiting)
