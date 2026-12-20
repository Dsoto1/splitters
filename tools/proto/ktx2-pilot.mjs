// Prototype (never merged): the KTX2 pilot's measurements (docs/perf/2026-12-20-ktx2-pilot.md). Six assets, three
// variants each: `shipped` (JPEG/PNG in the GLB, from public/), `uastc` (every map UASTC) and `etc1s` (colour and
// emissive ETC1S, normal and metal/roughness UASTC: `ours-ormu` of tools/proto/ktx2-model-proto.mjs).
//
//   VARIANTS=ours-ormu,uastc node tools/proto/ktx2-model-proto.mjs --out <variants dir> <the six files>
//   PHASE=bytes|time|pictures|sheets node tools/proto/ktx2-pilot.mjs <variants dir> <out dir>
//
// `bytes`: file, gzip and brotli sizes. `time`: first use in the asset viewer (cold: a new browser; warm: the same model
// again in that page after it was freed), with the transcoder's time in its workers, the texture calls' time on the
// main thread and the longest main-thread task. `pictures`: each asset, each variant, same pose and light, the guns in
// first person on the sight sheet (`?mode=sights`, the game's own placement, arms and gun finish), everything at set
// distances in the asset viewer; `sheets` lays them side by side and computes the difference of each crop to shipped.
// BASE=<url> uses a running vite dev server; otherwise one is started on a free port and stopped by its PID.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(ROOT, 'packages/client/public');
const [VARIANTS, OUT] = process.argv.slice(2).map((p) => resolve(p));
const PHASE = process.env.PHASE ?? 'bytes';
mkdirSync(OUT, { recursive: true });

// `at`: [alpha, beta] of the viewer's camera; `shots`: name → distance in metres from the model's middle (the game's
// field of view, 1.35 rad); `hand`: the weapon whose world copy is answered with this file on the sight sheet;
// `crop`: per shot, [left, top, width, height] of the 2560 x 1440 picture shown 1:1 on the sheet (x`zoom`, nearest).
export const ASSETS = [
  { id: 'plasma_rifle_high', file: 'models/guns/plasma_rifle_orange.high.glb', set: 'models', budget: 9_000_000, tier: 'heldHero', hand: { weapon: 'core.plasma', world: 'models/guns/plasma_rifle_orange.glb' }, at: [0, 1.35], shots: { m5: 5 }, crop: { hand: [1460, 780, 1000, 640, 1], m5: [1180, 660, 200, 128, 5] } },
  { id: 'scrapfire_high', file: 'models/guns/scrapfire.high.glb', set: 'models', budget: 4_500_000, tier: 'held', hand: { weapon: 'core.nailgun', world: 'models/guns/scrapfire.glb' }, at: [0, 1.35], shots: { m5: 5 }, crop: { hand: [1460, 780, 1000, 640, 1], m5: [1180, 660, 200, 128, 5] } },
  { id: 'glock19_world', file: 'models/guns/glock19.glb', set: 'models', budget: 1_600_000, tier: 'hero', at: [0, 1.35], shots: { m1: 1, m5: 5 }, crop: { m1: [1130, 624, 300, 192, 3.3], m5: [1230, 688, 100, 64, 10] } },
  { id: 'weapons_cache', file: 'props/weapons_cache.glb', set: 'props', budget: 1_600_000, tier: 'hero (props)', at: [0.97, 1.2], shots: { m1: 1.5, m5: 5 }, crop: { m1: [860, 560, 1000, 640, 1], m5: [1030, 560, 500, 320, 2] } },
  { id: 'sf_wall_astra', file: 'props/sf_wall_astra.glb', set: 'props', budget: 400_000, tier: 'default (props)', at: [Math.PI / 2 - 0.5, 1.4], shots: { m1: 2, m5: 5 }, crop: { m1: [780, 400, 1000, 640, 1], m5: [1030, 560, 500, 320, 2] } },
  { id: 'airliner_shell', file: 'props/airliner_shell.glb', set: 'props', budget: 1_600_000, tier: 'hero (props)', at: [0.3, 1.3], shots: { m5: 15, far: 80 }, crop: { m5: [780, 400, 1000, 640, 1], far: [780, 400, 1000, 640, 1] } },
];
const VARIANT_DIRS = { shipped: null, uastc: 'uastc', etc1s: 'ours-ormu' };
const only = process.env.ONLY?.split(',');
const assets = ASSETS.filter((a) => !only || only.includes(a.id));
const variants = (process.env.V ?? 'shipped,uastc,etc1s').split(',');
const pathOf = (a, v) => (VARIANT_DIRS[v] ? join(VARIANTS, VARIANT_DIRS[v], a.file) : join(PUBLIC, a.file));

if (PHASE === 'bytes') {
  const rows = [];
  for (const a of assets) for (const v of variants) {
    const b = readFileSync(pathOf(a, v));
    // gzip 6 and brotli 5: about what a CDN compresses with on the fly.
    rows.push({ asset: a.id, file: a.file, variant: v, budget: a.budget, tier: a.tier, bytes: b.length, gzip: gzipSync(b, { level: 6 }).length, brotli: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length });
    console.log(JSON.stringify(rows.at(-1)));
  }
  writeFileSync(join(OUT, 'bytes.json'), JSON.stringify(rows, null, 1));
  process.exit(0);
}

const psnr = (a, b) => { let e = 0; for (let i = 0; i < a.length; i++) e += (a[i] - b[i]) ** 2; return +(10 * Math.log10((255 * 255) / Math.max(e / a.length, 1e-9))).toFixed(1); };
/** Mean SSIM of two grey pictures (8 x 8 windows, step 4). */
function ssim(a, b, w, h) {
  const [C1, C2] = [6.5025, 58.5225];
  let [sum, n] = [0, 0];
  for (let y = 0; y + 8 <= h; y += 4) for (let x = 0; x + 8 <= w; x += 4) {
    let [ma, mb, saa, sbb, sab] = [0, 0, 0, 0, 0];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const p = a[(y + j) * w + x + i], q = b[(y + j) * w + x + i]; ma += p; mb += q; saa += p * p; sbb += q * q; sab += p * q; }
    ma /= 64; mb /= 64;
    const [va, vb, cov] = [saa / 64 - ma * ma, sbb / 64 - mb * mb, sab / 64 - ma * mb];
    sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
    n++;
  }
  return +(sum / n).toFixed(4);
}

if (PHASE === 'sheets') {
  const diffs = [];
  for (const a of assets) {
    const shots = [...(a.hand ? ['hand'] : []), ...Object.keys(a.shots)];
    const tiles = [];
    const [W, H] = [1000, 640];
    for (const shot of shots) {
      const [l, t, w, h, zoom] = a.crop[shot];
      const cut = (v) => sharp(join(OUT, `${a.id}-${shot}-${v}.png`)).extract({ left: l, top: t, width: w, height: h });
      const ref = await cut('shipped').removeAlpha().raw().toBuffer();
      const refGrey = await cut('shipped').greyscale().raw().toBuffer();
      for (const v of variants) {
        if (!existsSync(join(OUT, `${a.id}-${shot}-${v}.png`))) continue;
        let note = '';
        if (v !== 'shipped') {
          const d = { asset: a.id, shot, variant: v, psnr: psnr(ref, await cut(v).removeAlpha().raw().toBuffer()), ssim: ssim(refGrey, await cut(v).greyscale().raw().toBuffer(), w, h) };
          diffs.push(d);
          console.log(JSON.stringify(d));
          note = ` · ${d.psnr} dB, SSIM ${d.ssim} to shipped`;
        }
        const name = { shipped: 'shipped (JPEG)', uastc: 'UASTC, every map', etc1s: 'ETC1S colour, UASTC normal and metal/roughness' }[v];
        const dist = shot === 'hand' ? 'in the hand (first person)' : `${a.shots[shot]} m`;
        const label = Buffer.from(`<svg width="${W}" height="34"><rect width="100%" height="100%" fill="#000" fill-opacity="0.65"/><text x="8" y="23" font-family="sans-serif" font-size="18" fill="#fff">${a.id} · ${dist}${zoom > 1 ? ` (x${zoom})` : ' (1:1)'} · ${name}${note}</text></svg>`);
        tiles.push(await sharp(await cut(v).resize(W, H, { kernel: 'nearest' }).png().toBuffer()).composite([{ input: label, left: 0, top: 0 }]).png().toBuffer());
      }
    }
    const cols = variants.length;
    await sharp({ create: { width: W * cols, height: H * Math.ceil(tiles.length / cols), channels: 3, background: '#222' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).jpeg({ quality: 93, chromaSubsampling: '4:4:4' }).toFile(join(OUT, `ktx2-pilot-${a.id}.jpg`));
  }
  writeFileSync(join(OUT, 'rendered-diff.json'), JSON.stringify(diffs, null, 1));
  process.exit(0);
}

const freePort = () => new Promise((ok) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const port = process.env.PORT ?? (await freePort());
const base = process.env.BASE ?? `http://127.0.0.1:${port}`;
let server = null;
if (!process.env.BASE) {
  server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore', detached: true });
  for (let i = 0; i < 240; i++) { try { if ((await fetch(base)).ok) break; } catch { /* not up yet */ } await sleep(500); }
}
const stop = () => { try { if (server) process.kill(-server.pid); } catch { /* gone */ } };
process.on('exit', stop);
const launch = () => chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** In the page before anything runs: what the main thread, the texture calls and the transcoder's workers spend. */
const PROBE = () => {
  const p = (window.__probe = { gl: {}, longtasks: [], gaps: [], decodes: [], workerInits: [], workers: 0, since: 0, reset() { this.gl = {}; this.gaps = []; this.decodes = []; this.since = performance.now(); } });
  for (const name of ['texImage2D', 'texSubImage2D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'texStorage2D', 'generateMipmap']) {
    const real = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...args) {
      const t = performance.now();
      const r = real.apply(this, args);
      const ms = performance.now() - t;
      const g = (p.gl[name] ??= { calls: 0, ms: 0, max: 0 });
      g.calls++; g.ms += ms; g.max = Math.max(g.max, ms);
      return r;
    };
  }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) p.longtasks.push({ start: e.startTime, ms: e.duration }); }).observe({ entryTypes: ['longtask'] }); } catch { /* none */ }
  let last = 0;
  const tick = (t) => { if (last) p.gaps.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  const Real = window.Worker;
  window.Worker = class extends Real {
    constructor(...a) {
      super(...a);
      p.workers++;
      const sent = [];
      let init = 0;
      const post = this.postMessage.bind(this);
      this.postMessage = (m, ...rest) => { if (m?.action === 'decode') sent.push(performance.now()); if (m?.action === 'init') init = performance.now(); return post(m, ...rest); };
      this.addEventListener('message', (e) => { if (e.data?.action === 'decoded') p.decodes.push(performance.now() - sent.shift()); if (e.data?.action === 'init' && init) p.workerInits.push(performance.now() - init); });
    }
  };
};
const read = () => { const p = window.__probe; const tasks = p.longtasks.filter((t) => t.start >= p.since).map((t) => t.ms); const sum = (o) => Object.values(o).reduce((s, g) => s + g.ms, 0); const sorted = [...p.gaps].sort((a, b) => a - b); return { glMs: +sum(p.gl).toFixed(1), glMaxCall: +Math.max(0, ...Object.values(p.gl).map((g) => g.max)).toFixed(1), gl: Object.fromEntries(Object.entries(p.gl).map(([k, g]) => [k, { calls: g.calls, ms: +g.ms.toFixed(1), max: +g.max.toFixed(1) }])), longestTask: Math.round(Math.max(0, ...tasks)), longTasks: tasks.map(Math.round), longestGap: Math.round(Math.max(0, ...p.gaps)), medianGap: Math.round(sorted[sorted.length >> 1] ?? 0), decodes: p.decodes.map(Math.round), workerInits: p.workerInits.map(Math.round), workers: p.workers }; };

if (PHASE === 'time') {
  const RUNS = Number(process.env.RUNS ?? 3);
  const rows = [];
  for (const a of assets) for (const v of variants) {
    const glb = readFileSync(pathOf(a, v));
    for (let run = 0; run < RUNS; run++) {
      // A new browser each run: no cached file, no compiled wasm, no worker.
      const browser = await launch();
      try {
        const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.addInitScript(PROBE);
        await page.route(`**/${a.file}*`, (route) => route.fulfill({ body: glb, contentType: 'model/gltf-binary' }));
        // The viewer with nothing in it (no model matches), settled; then the one model.
        await page.goto(`${base}/?mode=assets&set=${a.set}&filter=__none__&test=1`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
        await page.waitForFunction(() => window.__assetsReady && window.__protoLoad, null, { timeout: 600_000 });
        await page.evaluate(() => new Promise((ok) => { let n = 0; const s = window.__assetScene; const o = s.onAfterRenderObservable.add(() => { if (++n >= 30) { s.onAfterRenderObservable.remove(o); ok(); } }); }));
        const path = a.set === 'models' ? a.file.replace(/^models\//, '') : a.file;
        const once = async () => { await page.evaluate(() => window.__probe.reset()); const t = await page.evaluate((p) => window.__protoLoad(p), path); await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)))); return { ...t, ...(await page.evaluate(read)) }; };
        const idle = await page.evaluate(read);
        const cold = await once();
        await page.evaluate(() => window.__protoFree());
        await page.evaluate(() => new Promise((ok) => { let n = 0; const s = window.__assetScene; const o = s.onAfterRenderObservable.add(() => { if (++n >= 10) { s.onAfterRenderObservable.remove(o); ok(); } }); }));
        const warm = await once();
        const brief = (t) => ({ loaded: Math.round(t.loaded), ready: Math.round(t.ready), shown: Math.round(t.shown), finish: Math.round(t.finish), glMs: t.glMs, glMaxCall: t.glMaxCall, longestTask: t.longestTask, longestGap: t.longestGap, medianGap: t.medianGap, decodes: t.decodes, workerInits: t.workerInits, workers: t.workers, gl: t.gl });
        rows.push({ asset: a.id, variant: v, run, idleMedianGap: idle.medianGap, cold: brief(cold), warm: brief(warm), card: cold.textures, cardBytes: cold.textures.reduce((s, t) => s + t.bytes, 0), errors });
        console.log(JSON.stringify(rows.at(-1)));
      } finally {
        await browser.close();
      }
    }
  }
  writeFileSync(join(OUT, `time${only ? `-${only.join('_')}` : ''}.json`), JSON.stringify(rows, null, 1));
}

if (PHASE === 'pictures') {
  const browser = await launch();
  try {
    for (const a of assets) for (const v of variants) {
      const glb = readFileSync(pathOf(a, v));
      const errors = [];
      if (a.hand) {
        // First person, as the game places it: the weapon's model answered with this file (the held High copy stands in for the world copy the sheet asks for).
        const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
        page.on('pageerror', (e) => errors.push(e.message));
        await page.route(`**/${a.hand.world}*`, (route) => route.fulfill({ body: glb, contentType: 'model/gltf-binary' }));
        await page.goto(`${base}/?mode=sights&test=1&w=${a.hand.weapon}`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
        await page.waitForFunction(() => window.__sights, null, { timeout: 600_000 });
        await page.evaluate(() => window.__sights.marks(false, false));
        await page.evaluate((w) => window.__sights.show(w, { ads: 0 }), a.hand.weapon);
        await page.screenshot({ path: join(OUT, `${a.id}-hand-${v}.png`), type: 'png' });
        await page.close();
      }
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route(`**/${a.file}*`, (route) => route.fulfill({ body: glb, contentType: 'model/gltf-binary' }));
      await page.goto(`${base}/?mode=assets&set=${a.set}&filter=${a.file.replace(/^(models|props)\//, '')}&test=1`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
      await page.waitForFunction(() => window.__assetsReady, null, { timeout: 600_000 });
      await page.waitForFunction(() => window.__assetRoots.length === 1 && window.__assetScene.isReady() && window.__assetScene.textures.every((t) => t.isReady()), null, { timeout: 300_000 });
      await page.evaluate(() => { document.getElementById('asset-panel')?.remove(); window.__assetScene.getEngine().resize(); for (const mesh of window.__assetScene.meshes) if (/^(grid|fwd_)/.test(mesh.name)) mesh.setEnabled(false); });
      for (const [shot, metres] of Object.entries(a.shots)) {
        await page.evaluate(([alpha, beta, metres]) => {
          const { min, max } = window.__assetRoots[0].getHierarchyBoundingVectors(true);
          const cam = window.__assetCam;
          cam.lowerRadiusLimit = 0.001;
          cam.minZ = 0.05; cam.maxZ = 2000; cam.fov = 1.35;
          cam.target = min.add(max).scale(0.5);
          cam.alpha = alpha; cam.beta = beta; cam.radius = metres;
        }, [...a.at, metres]);
        await page.evaluate(() => new Promise((ok) => { let n = 0; const s = window.__assetScene; const o = s.onAfterRenderObservable.add(() => { if (++n >= 4) { s.onAfterRenderObservable.remove(o); ok(); } }); }));
        await page.locator('canvas').first().screenshot({ path: join(OUT, `${a.id}-${shot}-${v}.png`) });
      }
      await page.close();
      console.log(JSON.stringify({ asset: a.id, variant: v, errors }));
    }
  } finally {
    await browser.close();
  }
}
stop();
process.exit(0);
