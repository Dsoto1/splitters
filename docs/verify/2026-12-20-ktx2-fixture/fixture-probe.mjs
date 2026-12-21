// The loader's non-character KTX2 path in a match (GPT MASTER KTX-P1-B): the in-house fixture
// (packages/client/test/fixtures/ktx2-probe/ktx2-probe.glb on wip/ktx2-fixture-probe) served in place of the first
// N gun models, st_johns, 63 bots, High, one view, beside characters. Reads the build's opt-in trace
// (window.__ktx2Trace, content/characterTextures.ts), the Workers the page makes, the fixture's textures on the card and
// the memory readout's rule for them, then a lost WebGL context and its restore.
//   CHROMIUM=... node fixture-probe.mjs <url> <fixture.glb> [texcap: off|1024] [N guns] [seconds after play] [weapons to give in play, a,b,c]
// Given weapons (one every 2 s, then 45 s) load their held copies in play: the in-play rules run on those.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [base, fixturePath, texcap = 'off', N = '12', AFTER = '60', GIVE = ''] = process.argv.slice(2);
const fixture = readFileSync(fixturePath);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
const routed = new Set();
await ctx.route(/\/models\/guns\/[^?#]+\.glb/, (route) => {
  const u = route.request().url();
  if (routed.has(u) || routed.size < Number(N)) {
    routed.add(u);
    return route.fulfill({ body: fixture, contentType: 'model/gltf-binary' });
  }
  return route.continue();
});
await ctx.addInitScript(() => {
  try { localStorage.setItem('tiletrigger.graphics', 'high'); localStorage.setItem('cs.mapVote', '0'); } catch {}
  window.__ktx2Trace = [];
  const W = window.Worker;
  const list = (window.__workers = []);
  window.Worker = class extends W {
    constructor(u, o) {
      super(u, o);
      const rec = { url: String(u).slice(0, 48), t: Math.round(performance.now()), end: null };
      list.push(rec);
      const term = this.terminate.bind(this);
      this.terminate = () => { rec.end = Math.round(performance.now()); term(); };
    }
  };
  const tick = () => { if (window.__cs?.phase?.() === 'playing' && window.__playAt === undefined) window.__playAt = Math.round(performance.now()); setTimeout(tick, 200); };
  tick();
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(`${base}/?offline=st_johns&bots=63&gamemode=core.tdm${texcap === 'off' ? '' : `&texcap=${texcap}`}`);
await page.waitForFunction(() => window.__playAt !== undefined, null, { timeout: 1800000, polling: 1000 });
await page.waitForFunction((s) => performance.now() - window.__playAt > s * 1000, Number(AFTER), { timeout: 1800000, polling: 1000 });

const cardState = () => page.evaluate(() => {
  const BPT = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };
  const urls = new Set(window.__ktx2Trace.filter((e) => e[0] === 'in' && e[3] === 'o').map((e) => e[2]));
  const out = [];
  for (const t of window.__cs.view.scene.getEngine().getLoadedTexturesCache()) {
    if (!urls.has(t.url)) continue;
    const bpt = BPT[t.format ?? -1];
    // The readout's rule (textureBytes.ts): width × height × bytes a texel × 4/3 with mips.
    const readout = t.width * t.height * (bpt ?? 4) * (t.generateMipMaps ? 4 / 3 : 1);
    // The card's own size: every level, in 4×4 blocks.
    let [w, h, exact] = [t.width, t.height, 0];
    for (;;) { exact += Math.ceil(w / 4) * Math.ceil(h / 4) * 16 * (bpt ?? 4); if (!t.generateMipMaps || (w === 1 && h === 1)) break; [w, h] = [Math.max(1, w >> 1), Math.max(1, h >> 1)]; }
    out.push({ url: t.url.replace(/^.*\/models\//, ''), w: t.width, h: t.height, format: '0x' + (t.format ?? 0).toString(16), inTable: bpt !== undefined, mips: t.generateMipMaps, ready: t.isReady, readout: Math.round(readout), exact });
  }
  return out;
});
const given = [];
for (const id of GIVE.split(',').filter(Boolean)) {
  given.push([id, await page.evaluate((w) => { try { window.__give(w); return Math.round(performance.now()); } catch (e) { return String(e.message); } }, id)]);
  await page.waitForTimeout(2000);
}
if (given.length) await page.waitForTimeout(45000);
const before = await cardState();
const state = await page.evaluate(() => ({ playAt: window.__playAt, cores: navigator.hardwareConcurrency, workers: window.__workers.slice(), trace: window.__ktx2Trace.slice() }));

// A lost context and its restore (as the arsenal flow does it).
const mark = await page.evaluate(() => window.__ktx2Trace.length);
const lost = await page.evaluate(() => { const ext = window.__cs.view.scene.getEngine()._gl?.getExtension('WEBGL_lose_context'); window.__loseCtx = ext; ext?.loseContext(); return !!ext; });
let restore = { lost };
if (lost) {
  const wentAway = await page.waitForFunction(() => window.__cs.view.scene.getEngine()._contextWasLost, null, { timeout: 60000 }).then(() => true, () => false);
  const t0 = await page.evaluate(() => Math.round(performance.now()));
  await page.evaluate(() => window.__loseCtx.restoreContext());
  const back = await page.waitForFunction(() => !window.__cs.view.scene.getEngine()._contextWasLost, null, { timeout: 120000 }).then(() => true, () => false);
  const redrawn = back && (await page.waitForFunction(() => !window.__cs.view.contextState().restoring, null, { timeout: 600000, polling: 1000 }).then(() => true, () => false));
  const after = await cardState();
  const tr = await page.evaluate((m) => window.__ktx2Trace.slice(m), mark);
  restore = { lost, wentAway, back, redrawn, restoreAt: t0, contextState: await page.evaluate(() => { const s = window.__cs.view.contextState(); return { bodies: s.bodies, rebuilding: s.rebuilding, line: s.line }; }), after, trace: tr };
}
console.log(JSON.stringify({ texcap, given, routed: [...routed].map((u) => u.replace(/^.*\/models\//, '')), errors, ...state, card: before, restore }));
await browser.close();
