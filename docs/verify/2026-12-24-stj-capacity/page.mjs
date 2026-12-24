// (Not run yet: it waits for the browser to be free. Until this line is gone, trust no number from it.)
// What the page itself pays for a copy: how long from opening it to playing, the script memory it holds then, the vertex and index
// bytes it has handed to the graphics card, and the models it fetched. In turns, a fresh browser each time, Low at a phone's size.
//   node page.mjs <rounds> <name>=<finished client with the copy in it> …        (draws.sh leaves those as <out>/dist-<name>)
// Drawn in software on this machine: the times compare two copies, they say nothing about a phone. The bytes are the real ones.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
const [rounds, ...copies] = process.argv.slice(2);
const root = resolve(import.meta.dirname, '../../..');
const PORT = Number(process.env.PORT ?? 4391);
const rows = new Map(copies.map((c) => [c.split('=')[0], []]));
async function once(name, dist) {
  const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--outDir', resolve(dist)], { cwd: `${root}/packages/client`, stdio: 'ignore' });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  try {
    for (let i = 0; i < 100; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => setTimeout(r, 100));
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript((graphics) => {
      for (const [k, v] of Object.entries({ 'tiletrigger.sim': 'main', 'tiletrigger.graphics': graphics, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.renderScale': 'sharp' })) localStorage.setItem(k, v);
      performance.setResourceTimingBufferSize(9000);
      // Every buffer's size as the graphics card gets it, taken off again when it is deleted.
      const held = (window.__held = new Map());
      const P = WebGL2RenderingContext.prototype;
      const [bind, data, del] = [P.bindBuffer, P.bufferData, P.deleteBuffer];
      const bound = new WeakMap();
      P.bindBuffer = function (t, b) { let m = bound.get(this); if (!m) bound.set(this, (m = {})); m[t] = b; return bind.call(this, t, b); };
      P.bufferData = function (t, d, ...rest) {
        const b = bound.get(this)?.[t];
        if (b && (t === 34962 || t === 34963)) held.set(b, { t, n: typeof d === 'number' ? d : d ? (rest.length > 2 && rest[2] ? rest[2] * (d.BYTES_PER_ELEMENT ?? 1) : d.byteLength) : 0 });
        return data.call(this, t, d, ...rest);
      };
      P.deleteBuffer = function (b) { held.delete(b); return del.call(this, b); };
    }, process.env.GRAPHICS ?? 'low');
    const page = await ctx.newPage();
    const t0 = performance.now();
    await page.goto(`http://localhost:${PORT}/?offline=${process.env.MAP ?? 'st_johns'}&test=1&god=1`);
    await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 240000, polling: 100 });
    const playing = (performance.now() - t0) / 1000;
    await page.evaluate(() => window.__cs.view.propBatches?.settled?.());
    await page.waitForFunction(() => window.__cs.view.scene.isReady() && !window.__cs.view.scene.isLoading, null, { timeout: 60000, polling: 250 }).catch(() => {});
    const cdp = await ctx.newCDPSession(page);
    for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
    const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    const seen = await page.evaluate(() => {
      const sum = (t) => [...window.__held.values()].reduce((n, b) => n + (b.t === t ? b.n : 0), 0);
      const models = performance.getEntriesByType('resource').filter((r) => /\.glb/.test(r.name));
      const scene = window.__cs.view.scene;
      return { vertex: sum(34962), index: sum(34963), models: models.length, modelBytes: models.reduce((n, r) => n + (r.decodedBodySize || r.encodedBodySize), 0), meshes: scene.meshes.length, nodes: scene.transformNodes.length, props: window.__cs.view.propBatches?.stats?.() };
    });
    rows.get(name).push({ playing, heap, ...seen });
  } finally {
    await browser.close();
    server.kill();
    await new Promise((r) => server.once('exit', r));
  }
}
for (let i = 0; i < Number(rounds); i++) for (const c of i % 2 ? [...copies].reverse() : copies) await once(...c.split('='));
const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
const MB = (n) => (n / 1048576).toFixed(1);
console.log('| Copy | Opened to playing, s | Script memory, MB | Vertices; indices on the card, MB | Models fetched | Meshes, nodes | Props in batches; merged |\n|---|---|---|---|---|---|---|');
for (const [name, r] of rows) {
  const p = r[0].props ?? {};
  console.log(`| ${name} | ${mid(r.map((x) => x.playing)).toFixed(1)} (${r.map((x) => x.playing.toFixed(1)).join(', ')}) | ${MB(mid(r.map((x) => x.heap)))} (${r.map((x) => MB(x.heap)).join(', ')}) | ${MB(mid(r.map((x) => x.vertex)))}; ${MB(mid(r.map((x) => x.index)))} | ${r[0].models}, ${MB(r[0].modelBytes)} MB | ${r[0].meshes}, ${r[0].nodes} | ${p.copies} copies of ${p.models} models in ${p.meshes} meshes; ${p.merged ?? 0} merged in ${p.mergedMeshes ?? 0} |`);
}
