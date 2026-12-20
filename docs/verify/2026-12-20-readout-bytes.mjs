// The memory readout's texture estimate on st_johns (63 bots, High): main's rule (1 B a texel from 0x8000, else 4)
// against textureBytes.ts, by kind. node readout-cmp.mjs <url>
import { chromium } from 'playwright';
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
const page = await ctx.newPage();
await page.goto(`${process.argv[2]}/?offline=st_johns&bots=63&gamemode=core.tdm`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing', null, { timeout: 1800000, polling: 1000 });
await page.waitForTimeout(60000);
console.log(JSON.stringify(await page.evaluate(() => {
  const BPT = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };
  const g = {};
  for (const t of window.__cs.view.scene.getEngine().getLoadedTexturesCache()) {
    const k = /\/characters\//.test(t.url || '') ? 'characters' : 'everything else';
    const layers = t.isCube ? 6 : t.is3D || t.is2DArray ? Math.max(1, t.depth ?? 1) : 1;
    const m = t.width * t.height * layers * (t.generateMipMaps ? 4 / 3 : 1);
    const plain = t.type === 1 ? 16 : t.type === 2 ? 8 : 4;
    const r = (g[k] ??= { n: 0, oldMiB: 0, newMiB: 0, formats: {} });
    r.n++;
    r.oldMiB += (m * ((t.format ?? 0) >= 0x8000 ? 1 : plain)) / 1048576;
    r.newMiB += (m * (BPT[t.format ?? -1] ?? plain)) / 1048576;
    if ((t.format ?? 0) > 0x1000) r.formats['0x' + t.format.toString(16)] = (r.formats['0x' + t.format.toString(16)] ?? 0) + 1;
  }
  for (const r of Object.values(g)) { r.oldMiB = Math.round(r.oldMiB * 10) / 10; r.newMiB = Math.round(r.newMiB * 10) / 10; }
  return g;
})));
await browser.close();
