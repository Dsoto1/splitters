// Non-character model maps on St. Jasper's (63 bots, High, one view): how many, what size, and how many reach the card
// after the match is in play (the ones a KTX2 conversion would upload unspread today). Sampled every 250 ms.
//   CHROMIUM=... node ktx-arrivals.mjs <url> <seconds after play>
import { chromium } from 'playwright';
const [base, after = '90'] = process.argv.slice(2);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  try { localStorage.setItem('tiletrigger.graphics', 'high'); } catch {}
  const seen = (window.__ktxSeen = new Map());
  const t0 = performance.now();
  const tick = () => {
    const e = window.__cs?.view?.scene?.getEngine?.();
    if (e) {
      const phase = window.__cs.phase?.();
      for (const t of e.getLoadedTexturesCache()) if (!seen.has(t)) seen.set(t, { at: Math.round(performance.now() - t0), phase });
    }
    setTimeout(tick, 250);
  };
  tick();
});
const page = await ctx.newPage();
await page.goto(`${base}/?offline=st_johns&bots=63&gamemode=core.tdm`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing', null, { timeout: 1800000, polling: 1000 });
const playAt = await page.evaluate(() => performance.now());
await page.waitForTimeout(Number(after) * 1000);
const out = await page.evaluate((playAt) => {
  const kind = (u) => (/\/characters\//.test(u) ? 'character' : /\.glb/.test(u) ? 'model:' + (u.match(/models\/([a-z_]+)\//)?.[1] ?? u.match(/\/([a-z_]+)\/[^/]*\.glb/)?.[1] ?? '?') : u ? 'file' : 'made');
  const g = {};
  const pool = window.BABYLON?.KhronosTextureContainer2?.DefaultNumWorkers;
  const live = new Set(window.__cs.view.scene.getEngine().getLoadedTexturesCache());
  const ex = {};
  for (const [t, s0] of window.__ktxSeen) {
    if (!live.has(t)) continue;
    const s = { ...s0, url: t.url || '', w: t.width, h: t.height, mips: t.generateMipMaps };
    const k = kind(s.url);
    const r = (g[k] ??= { n: 0, inPlay: 0, bySide: {}, texelsMip: 0, files: new Set() });
    r.n++;
    (ex[k] ??= []).length < 3 && ex[k].push(s.url.slice(0, 90));
    if (s.phase === 'playing') r.inPlay++;
    const side = Math.max(s.w, s.h);
    r.bySide[side] = (r.bySide[side] ?? 0) + 1;
    r.texelsMip += s.w * s.h * (s.mips ? 4 / 3 : 1);
    r.files.add(s.url.replace(/#image\d+$/, ''));
  }
  for (const r of Object.values(g)) { r.files = r.files.size; r.rgbaMiB = Math.round((r.texelsMip * 4) / 1048576); r.etc1sMacMiB = Math.round((r.texelsMip * 0.5) / 1048576); r.uastcMiB = Math.round(r.texelsMip / 1048576); delete r.texelsMip; }
  return { ex, cores: navigator.hardwareConcurrency, pool, groups: g, lateImages: window.__cs?.lateImagesStats?.() ?? null };
}, playAt);
console.log(JSON.stringify(out, null, 1));
await browser.close();
