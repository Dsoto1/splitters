// SG-MEASURE probe (docs/perf/2026-12-20-held-tiers-measure.md): what your own gun's held copy costs at Low, Medium
// and High. Five guns with the heaviest held copies, each given in turn on Canyon (no bots, god mode), and read:
// the copy in your hands (its path, triangles and texture bytes), the whole page's texture bytes and vertex count,
// the triangles drawn and draw calls on that frame, and frame times with that gun shown (a short sample: frame time
// in software GL here is not the GPU's; see the doc).
// Usage: CHROMIUM=<path> node heldprobe.mjs <client dir with dist> <port> [qualities, e.g. low,medium,high]
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
const [dir, PORT = '4792', QS = 'low,medium,high'] = process.argv.slice(2);
const GUNS = ['core.singularity', 'core.swarm', 'core.lmg', 'core.frost_bore', 'core.flechette_launcher'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { cwd: dir, stdio: 'ignore', detached: true });
const kill = () => { try { process.kill(-server.pid); } catch {} };
process.on('exit', kill);
for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}`)).ok) break; } catch {} await sleep(500); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
// Read in the page. Texture bytes as textureBytes.ts counts them (compressed formats at their size, mips 4/3).
const reading = (id) => {
  const BPT = { 0x93b0: 1, 0x93d0: 1, 0x8e8c: 1, 0x8e8d: 1, 0x83f0: 0.5, 0x83f1: 0.5, 0x83f3: 1, 0x9274: 0.5, 0x9275: 0.5, 0x9278: 1, 0x9279: 1, 0x8d64: 0.5, 0x8c00: 0.5, 0x8c02: 0.5 };
  const bytes = (t) => t.width * t.height * (BPT[t.format ?? -1] ?? (t.type === 1 ? 16 : t.type === 2 ? 8 : 4)) * (t.isCube ? 6 : 1) * (t.generateMipMaps ? 4 / 3 : 1);
  const v = window.__cs.view;
  const engine = v.scene.getEngine();
  let texAll = 0;
  for (const t of engine.getLoadedTexturesCache()) texAll += bytes(t);
  const vm = v.viewmodels.get(id);
  let tris = 0;
  const own = new Set();
  for (const m of vm?.node.getChildMeshes(false) ?? []) {
    tris += (m.getTotalIndices?.() ?? 0) / 3;
    for (const t of m.material?.getActiveTextures?.() ?? []) if (t?._texture) own.add(t._texture);
  }
  let texOwn = 0;
  for (const t of own) texOwn += bytes(t);
  let verts = 0;
  for (const g of v.scene.geometries) verts += g.getTotalVertices();
  const paths = [...v.viewmodelPaths.entries()];
  return { path: v.viewmodelPaths.get(id) ?? null, shown: !!vm?.node.isEnabled(), tris: Math.round(tris), texOwnMB: +(texOwn / 1048576).toFixed(2), texAllMB: +(texAll / 1048576).toFixed(1), textures: engine.getLoadedTexturesCache().length, geomVertsK: Math.round(verts / 1000), heldPaths: paths.filter(([, p]) => /\.(medium|high)\.glb$/.test(p)).length, quality: v.atmosphere.quality, heldTier: v.heldTier, activeTrisK: Math.round(v.scene.getActiveIndices() / 3000), drawCalls: engine._drawCalls?.current ?? null };
};
const frames = (n) => new Promise((done) => { const out = []; let last = 0; const f = (t) => { if (last) out.push(t - last); last = t; if (out.length < n) requestAnimationFrame(f); else done(out); }; requestAnimationFrame(f); });
const stats = (a) => { const s = [...a].sort((x, y) => x - y); const q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1); return { median: q(0.5), p95: q(0.95), worst: +s[s.length - 1].toFixed(1) }; };
for (const quality of QS.split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  await ctx.addInitScript((q) => localStorage.setItem('tiletrigger.graphics', q), quality);
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/?offline=canyon&weapons=standard&test=1&god=1&bots=0&gamemode=core.tdm`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown' && window.__give, null, { timeout: 240000 });
  await sleep(10000);
  const start = await page.evaluate(() => ({ quality: window.__cs.view.atmosphere.quality, heldTier: window.__cs.view.heldTier }));
  const base = await page.evaluate(frames, 40);
  console.log(JSON.stringify({ quality, start, idleFrames: stats(base) }));
  for (const id of GUNS) {
    const t0 = Date.now();
    await page.evaluate((g) => window.__give(g), id);
    // Its held copy for this tier (def.view.held[tier]) once it has swapped in, else the plain model on Low.
    await page.waitForFunction((g) => { const v = window.__cs.view; const vm = v.viewmodels.get(g); return !!vm && vm.node.isEnabled(); }, id, { timeout: 120000 }).catch(() => {});
    // Wait for the swap to the sharper copy (Medium and High), up to 60 s.
    await page.waitForFunction((g) => { const v = window.__cs.view; return v.heldTier === 'low' || /\.(medium|high)\.glb$/.test(v.viewmodelPaths.get(g) ?? ''); }, id, { timeout: 60000 }).catch(() => {});
    const swapS = +((Date.now() - t0) / 1000).toFixed(1);
    await sleep(3000);
    const r = await page.evaluate(reading, id);
    const f = await page.evaluate(frames, 40);
    console.log(JSON.stringify({ quality, gun: id, swapS, ...r, frames: stats(f) }));
  }
  // After all five: the page's textures again (copies of guns no longer held should be gone).
  await sleep(5000);
  console.log(JSON.stringify({ quality, after: await page.evaluate(reading, GUNS[GUNS.length - 1]) }));
  await ctx.close();
}
await browser.close();
kill();
process.exit(0);
