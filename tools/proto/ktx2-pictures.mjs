// Prototype (never merged): before/after pictures of a model with its maps as shipped and as each variant of
// tools/proto/ktx2-model-proto.mjs, drawn by the game's own loader in the asset viewer (`?mode=assets`), plus what the
// card got (format and bytes of each texture) and how long the transcoder took for each KTX2 map.
//
//   node tools/proto/ktx2-pictures.mjs <variants dir> <out dir>
//
// Starts a vite dev server of this checkout on a free port (stopped by its PID at the end), one browser, one page at
// a time. The model's file is answered from <variants dir>/<variant>/<file> (the shipped one from public/).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(ROOT, 'packages/client/public');
const [VARIANTS, OUT] = process.argv.slice(2).map((p) => resolve(p));
mkdirSync(OUT, { recursive: true });

const MODELS = [
  // shots: [alpha, beta, radius as a share of the model's size, target offset as a share of its size (x, y, z)].
  // `hand`: the whole model across the picture (a gun about as large as in your hands on a 1440p screen); `near`: 2.5x
  // closer; `texel`: 8x closer than `hand`, further in than the game ever shows it, to see the codec itself.
  { id: 'combat_knife', file: 'models/guns/combat_knife.high.glb', set: 'models', filter: 'guns/combat_knife.high.glb', shots: { hand: [0, 1.45, 0.8, [0, 0, 0]], near: [0, 1.45, 0.32, [0, 0, 0.1]], texel: [0, 1.45, 0.1, [0, 0, -0.2]] } },
  { id: 'glock19', file: 'models/guns/glock19.high.glb', set: 'models', filter: 'guns/glock19.high.glb', shots: { hand: [0, 1.45, 0.8, [0, 0, 0]], near: [0, 1.45, 0.32, [0, 0.1, 0.05]], texel: [0, 1.45, 0.1, [0, 0.12, 0]] } },
  { id: 'weapons_cache', file: 'props/weapons_cache.glb', set: 'props', filter: 'weapons_cache.glb', shots: { hand: [0.97, 1.2, 1.0, [0, 0, 0]], near: [0.97, 1.25, 0.4, [0, 0.08, 0]], texel: [0.97, 1.25, 0.125, [0, 0.1, 0]] } },
];
const only = process.env.ONLY?.split(',');
const VARIANT_NAMES = (process.env.VARIANTS ?? 'shipped,ours,ours-ormu,uastc,cap1024,cap-ours').split(',');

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

/** The KTX2 images inside a GLB. */
function ktx2Images(glb) {
  const n = glb.readUInt32LE(12);
  const json = JSON.parse(glb.subarray(20, 20 + n).toString('utf8'));
  const bin = glb.subarray(20 + n + 8);
  return (json.images ?? []).map((img, i) => ({ i, img })).filter(({ img }) => img.mimeType === 'image/ktx2').map(({ i, img }) => { const v = json.bufferViews[img.bufferView]; return { image: i, bytes: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }; });
}

const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
try {
  for (const m of MODELS) {
    if (only && !only.includes(m.id)) continue;
    for (const variant of VARIANT_NAMES) {
      const path = variant === 'shipped' ? join(PUBLIC, m.file) : join(VARIANTS, variant, m.file);
      if (!existsSync(path)) continue;
      const glb = readFileSync(path);
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.route(`**/${m.file}*`, (route) => route.fulfill({ body: glb, contentType: 'model/gltf-binary' }));
      const t0 = Date.now();
      await page.goto(`${base}/?mode=assets&set=${m.set}&filter=${m.filter}&test=1`, { waitUntil: 'domcontentloaded', timeout: 600_000 });
      await page.waitForFunction(() => window.__assetsReady, null, { timeout: 600_000 });
      await page.waitForFunction(() => window.__assetScene.isReady() && window.__assetScene.textures.every((t) => t.isReady()), null, { timeout: 300_000 });
      const loadMs = Date.now() - t0;
      await page.evaluate(() => { document.getElementById('asset-panel')?.remove(); window.__assetScene.getEngine().resize(); for (const mesh of window.__assetScene.meshes) if (/^(grid|fwd_)/.test(mesh.name)) mesh.setEnabled(false); });
      const card = await page.evaluate(() => {
        const e = window.__assetScene.getEngine();
        const BPT = { 37492: 0.5, 37496: 1, 36196: 0.5, 37808: 1, 36492: 1, 33776: 0.5, 33779: 1 };
        return { caps: { astc: !!e.getCaps().astc, bptc: !!e.getCaps().bptc, s3tc: !!e.getCaps().s3tc, etc2: !!e.getCaps().etc2 }, textures: e.getLoadedTexturesCache().filter((t) => /#image\d+$/.test(t.url || '')).map((t) => ({ image: Number(t.url.match(/#image(\d+)$/)[1]), width: t.width, height: t.height, format: t.format, mips: t.generateMipMaps, bytes: Math.round(t.width * t.height * (BPT[t.format] ?? 4) * (t.generateMipMaps ? 4 / 3 : 1)) })) };
      });
      // The transcoder alone, each KTX2 map three times (the first includes the worker's and the wasm's start).
      const transcode = [];
      for (const k of ktx2Images(glb)) {
        const runs = [];
        for (let r = 0; r < 3; r++) runs.push(await page.evaluate(async (b64) => window.__ktx2Decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), k.bytes.toString('base64')));
        transcode.push({ image: k.image, fileBytes: k.bytes.length, format: runs[0].format, levels: runs[0].levels, cardBytes: runs[0].bytes, ms: runs.map((r) => Math.round(r.ms)) });
      }
      for (const [shot, [alpha, beta, radius, off]] of Object.entries(m.shots)) {
        await page.evaluate(([alpha, beta, radius, off]) => {
          const { min, max } = window.__assetRoots[0].getHierarchyBoundingVectors(true);
          const size = max.subtract(min).length();
          const cam = window.__assetCam;
          cam.lowerRadiusLimit = 0.001;
          cam.minZ = size * 0.005;
          cam.target = min.add(max).scale(0.5).addInPlaceFromFloats(off[0] * size, off[1] * size, off[2] * size);
          cam.alpha = alpha; cam.beta = beta; cam.radius = radius * size;
        }, [alpha, beta, radius, off]);
        await page.evaluate(() => new Promise((ok) => { let n = 0; const s = window.__assetScene; const o = s.onAfterRenderObservable.add(() => { if (++n >= 4) { s.onAfterRenderObservable.remove(o); ok(); } }); }));
        await page.locator('canvas').first().screenshot({ path: join(OUT, `${m.id}-${shot}-${variant}.png`) });
      }
      results.push({ model: m.id, variant, fileBytes: glb.length, loadMs, card, transcode, errors });
      console.log(JSON.stringify(results.at(-1)));
      await page.close();
    }
    // Side by side: one sheet per shot, the variants in a row, labelled; and a 3x crop of the middle for the close shots.
    for (const shot of Object.keys(m.shots)) {
      const have = VARIANT_NAMES.filter((v) => existsSync(join(OUT, `${m.id}-${shot}-${v}.png`)));
      if (!have.length) continue;
      const [W, H] = [640, 400];
      const tiles = await Promise.all(have.map(async (v) => {
        const img = sharp(join(OUT, `${m.id}-${shot}-${v}.png`));
        // The middle of the picture, pixel for pixel (texel: its middle quarter at 2x, nearest), never scaled down.
        const tile = shot === 'texel' ? await img.extract({ left: 480, top: 300, width: 320, height: 200 }).resize(W, H, { kernel: 'nearest' }).png().toBuffer() : await img.extract({ left: 320, top: 200, width: W, height: H }).png().toBuffer();
        const label = Buffer.from(`<svg width="${W}" height="28"><rect width="100%" height="100%" fill="#000" fill-opacity="0.6"/><text x="8" y="20" font-family="sans-serif" font-size="16" fill="#fff">${m.id} ${shot}: ${v}${shot === 'texel' ? ' (middle, 2x)' : ' (middle, 1:1)'}</text></svg>`);
        return sharp(tile).composite([{ input: label, left: 0, top: 0 }]).png().toBuffer();
      }));
      const cols = 3;
      const rows = Math.ceil(tiles.length / cols);
      await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#222' } }).composite(tiles.map((input, i) => ({ input, left: (i % cols) * W, top: Math.floor(i / cols) * H }))).jpeg({ quality: 92 }).toFile(join(OUT, `sheet-${m.id}-${shot}.jpg`));
    }
  }
} finally {
  writeFileSync(join(OUT, 'pictures.json'), JSON.stringify(results, null, 1));
  await browser.close();
  stop();
}
process.exit(0);
