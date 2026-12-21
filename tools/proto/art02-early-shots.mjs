// PROTO (proto/art02-early-b, never merged): matched views of lane A's first ART02 finishes on maps/art02_early.json
// (and its all-plaster control art02_ctrl), Low/Medium/High at 1280×720, solo, software rendering (SwiftShader).
//   node tools/proto/art02-early-shots.mjs <out dir> [--only low,medium,high] [--maps art02_early,art02_ctrl]
// Needs a built client (packages/client/dist); serves it with vite preview on 127.0.0.1:4331.
// Per view: a JPEG, and per band its screen box's greyscale mean, sd, edge energy (mean |ΔL| between neighbours,
// across and up) and the band's row profile range (how far its rules stand from the field). A strafe at 18 m:
// 31 frames, 4 cm apart sideways, each band's mean and sd per frame (shimmer: how much they pulse), and a strip.
// The page's textures (count, bytes with mips, array layers) and draw calls at the 18 m view.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const OUT = args[0];
const opt = (k) => { const i = args.indexOf(`--${k}`); return i > 0 ? args[i + 1] : null; };
const QUALITIES = (opt('only') ?? 'low,medium,high').split(',');
const MAPS = (opt('maps') ?? 'art02_early,art02_ctrl').split(',');
mkdirSync(OUT, { recursive: true });
const ROOT = new URL('../../', import.meta.url).pathname;
const PORT = 4331;
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);

const FACE = 9.7 - 0.1; // the bands' front face
const BANDS = [
  { id: 'A inlay 3.0', x: -14, y: 3.0, h: 0.5, w: 6 },
  { id: 'B jade 3.0', x: -7, y: 3.0, h: 0.5, w: 6 },
  { id: 'C jade 3.2', x: 0, y: 3.2, h: 0.5, w: 6 },
  { id: 'D lapis 3.0', x: 7, y: 3.0, h: 0.5, w: 6 },
  { id: 'E1 jade wall', x: 12.5, y: 0.5, h: 3, w: 3 },
  { id: 'E2 lapis wall', x: 15.5, y: 0.5, h: 3, w: 3 },
  { id: 'P plaster', x: -7, y: 1.2, h: 1.2, w: 5, face: 9.4 },
];
const look = (pos, at) => ({ pos, yaw: Math.atan2(at[0] - pos[0], at[2] - pos[2]), pitch: Math.atan2(at[1] - (pos[1] + 1.6), Math.hypot(at[0] - pos[0], at[2] - pos[2])) });
const STOPS = [
  { name: 'B-6m', ...look([-7, 0, 3.7], [-7, 2.6, 9.7]) },
  { name: 'C-6m', ...look([0, 0, 3.7], [0, 2.8, 9.7]) },
  { name: 'D-6m', ...look([7, 0, 3.7], [7, 2.6, 9.7]) },
  { name: 'E-6m', ...look([14, 0, 3.7], [14, 2.0, 9.7]) },
  { name: 'all-15m', ...look([0, 0, -5.3], [0, 2.4, 9.7]) },
  { name: 'all-20m', ...look([0, 0, -10.3], [0, 2.4, 9.7]) },
];

async function pagePlace([s, hold]) {
  const slot = window.__cs.slot;
  const set = () => window.__sim.eval(((m, _me, a) => { const c = m.slots[a.slot]; if (c) { c.move = { ...c.move, pos: { x: a.p[0], y: a.p[1], z: a.p[2] }, velY: 0, grounded: true }; c.health = 100; } return 1; }).toString(), { slot, p: s.pos });
  await set();
  window.__cs.input.yaw = s.yaw;
  window.__cs.input.pitch = s.pitch;
  if (window.__hold) clearInterval(window.__hold);
  window.__hold = hold ? setInterval(() => void set(), 100) : null;
  return 1;
}
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });

/** Screen boxes of the bands (CSS px), from the active camera. */
async function pageBoxes(bands) {
  const v = window.__cs.view;
  const cam = v.scene.activeCamera ?? v.seats[0].camera;
  const V = cam.position.constructor;
  const M = cam.getWorldMatrix().constructor;
  const eng = v.scene.getEngine();
  const w = eng.getRenderWidth(), h = eng.getRenderHeight();
  const vp = cam.viewport.toGlobal(w, h);
  const sx = innerWidth / w, sy = innerHeight / h;
  const tm = v.scene.getTransformMatrix();
  return bands.map((b) => {
    const z = b.face ?? 9.6;
    const pts = [[b.x - b.w / 2 + 0.25, b.y + 0.04], [b.x + b.w / 2 - 0.25, b.y + 0.04], [b.x - b.w / 2 + 0.25, b.y + b.h - 0.04], [b.x + b.w / 2 - 0.25, b.y + b.h - 0.04]].map(([x, y]) => V.Project(new V(x, y, z), M.Identity(), tm, vp));
    const xs = pts.map((p) => p.x * sx), ys = pts.map((p) => p.y * sy);
    const behind = pts.some((p) => p.z < 0 || p.z > 1);
    return { id: b.id, x0: Math.max(0, Math.min(...xs)), x1: Math.min(innerWidth, Math.max(...xs)), y0: Math.max(0, Math.min(...ys)), y1: Math.min(innerHeight, Math.max(...ys)), behind };
  });
}

/** Region statistics on a screenshot (in a page of its own). */
async function pageStats([b64, boxes]) {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return boxes.map((b) => {
    const x0 = Math.round(b.x0), y0 = Math.round(b.y0), w = Math.round(b.x1 - b.x0), h = Math.round(b.y1 - b.y0);
    if (b.behind || w < 4 || h < 2) return { id: b.id, px: [w, h], off: true };
    const d = g.getImageData(x0, y0, w, h).data;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]) / 255;
    let s = 0, s2 = 0, ex = 0, ey = 0;
    for (let i = 0; i < L.length; i++) { s += L[i]; s2 += L[i] * L[i]; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) ex += Math.abs(L[y * w + x + 1] - L[y * w + x]);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) ey += Math.abs(L[(y + 1) * w + x] - L[y * w + x]);
    const mean = s / L.length;
    const rows = [];
    for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) r += L[y * w + x]; rows.push(r / w); }
    const r3 = (v) => Math.round(v * 1000) / 1000;
    return { id: b.id, px: [w, h], mean: r3(mean), sd: r3(Math.sqrt(Math.max(0, s2 / L.length - mean * mean))), edgeX: r3(ex / Math.max(1, h * (w - 1))), edgeY: r3(ey / Math.max(1, (h - 1) * w)), rowRange: r3(Math.max(...rows) - Math.min(...rows)) };
  });
}

async function pageCost() {
  const v = window.__cs.view;
  const sc = v.scene;
  const eng = sc.getEngine();
  let bytes = 0, layers = 0, n = 0, pat = [];
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 };
    const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1;
    const mips = it?.generateMipMaps === false ? 1 : 4 / 3;
    const b = s.width * s.height * 4 * depth * mips;
    bytes += b; n++;
    if (depth > 1) layers += depth;
    if (/pat|pattern|atlas|layer/i.test(t.name ?? '')) pat.push(`${t.name} ${s.width}x${s.height}x${depth}`);
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const draws = eng._drawCalls?.current ?? eng.drawCalls ?? null;
  return { textures: n, mib: Math.round((bytes / 1048576) * 100) / 100, arrayLayers: layers, patternTextures: pat.slice(0, 12), draws, active: sc.getActiveMeshes().length, materials: sc.materials.length };
}

const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const statsCtx = await browser.newContext();
const statsPage = await statsCtx.newPage();
const stats = (png, boxes) => statsPage.evaluate(pageStats, [png.toString('base64'), boxes]);
const results = [];
for (const map of MAPS) for (const q of QUALITIES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.firstPerson', 'arms'); } catch {} }, q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  const log = (m) => console.log(`[${map} ${q} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=${map}&gamemode=core.tdm&bots=1`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  await page.evaluate(() => window.__sim.eval(((m, me) => { for (const c of m.slots) if (c && c.slot !== me.slot && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); return 1; }).toString()));
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => log('warm-up not done in 5 min'));
  await page.addStyleTag({ content: '#hud, #crosshair, #message, #killfeed, #minimap, .hud, #scorebar, #mode-status, #chat { visibility: hidden !important; }' });
  await page.evaluate(() => { const v = window.__cs.view; v.scene.onBeforeRenderObservable.add(() => { for (const a of v.avatars?.values?.() ?? []) if (a.root?.isEnabled()) a.root.setEnabled(false); }); });
  log('in play');
  const views = [];
  for (const s of STOPS) {
    await page.evaluate(pagePlace, [s, true]);
    await sleep(2500);
    await page.evaluate(frames, 3);
    const boxes = await page.evaluate(pageBoxes, BANDS);
    const png = await page.screenshot({ type: 'png' });
    writeFileSync(`${OUT}/${map}-${q}-${s.name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 88 }));
    views.push({ stop: s.name, bands: await stats(png, boxes) });
    log(s.name);
  }
  // Cost, at the 20 m view (everything in sight).
  await page.evaluate(pagePlace, [STOPS.find((s) => s.name === 'all-20m'), true]);
  await sleep(1500);
  const cost = await page.evaluate(pageCost);
  // The strafe: 18 m back, 31 frames 4 cm apart.
  const strafe = [];
  const s0 = look([-0.6, 0, -8.3], [-0.6, 2.4, 9.7]);
  let union = null;
  const crops = [];
  for (let k = 0; k <= 30; k++) {
    const s = { ...s0, pos: [-0.6 + k * 0.04, 0, -8.3] };
    await page.evaluate(pagePlace, [s, true]);
    await sleep(350);
    await page.evaluate(frames, 2);
    const boxes = await page.evaluate(pageBoxes, BANDS.slice(0, 4));
    if (!union) union = { x: Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x0))) - 4), y: Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y0))) - 6), x1: Math.ceil(Math.max(...boxes.map((b) => b.x1))) + 4, y1: Math.ceil(Math.max(...boxes.map((b) => b.y1))) + 6 };
    const png = await page.screenshot({ type: 'png' });
    strafe.push(await stats(png, boxes));
    if (k % 3 === 0) crops.push((await page.screenshot({ type: 'png', clip: { x: union.x, y: union.y, width: union.x1 - union.x, height: union.y1 - union.y } })).toString('base64'));
  }
  // The strip: every third frame stacked, written as one JPEG.
  const strip = await statsPage.evaluate(async (list) => {
    const imgs = await Promise.all(list.map(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); return i; }));
    const c = document.createElement('canvas');
    c.width = imgs[0].width; c.height = imgs.reduce((a, i) => a + i.height + 2, 0);
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    let y = 0;
    for (const i of imgs) { g.drawImage(i, 0, y); y += i.height + 2; }
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, crops);
  writeFileSync(`${OUT}/${map}-${q}-strafe-strip.jpg`, Buffer.from(strip, 'base64'));
  const pulse = BANDS.slice(0, 4).map((b, i) => {
    const ms = strafe.map((f) => f[i].mean).filter((v) => v !== undefined);
    const ss = strafe.map((f) => f[i].sd).filter((v) => v !== undefined);
    const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
    const step = ms.slice(1).map((v, j) => Math.abs(v - ms[j]));
    const r4 = (v) => Math.round(v * 10000) / 10000;
    return { id: b.id, frames: ms.length, meanOfMean: r4(ms.reduce((x, y) => x + y, 0) / ms.length), sdOfMean: r4(sd(ms)), sdOfSd: r4(sd(ss)), maxStep: r4(Math.max(...step)), maxStepAfterFirst: r4(Math.max(0, ...step.slice(1))), series: ms.map(r4), px: strafe[0][i].px };
  });
  results.push({ map, quality: q, views, cost, strafe: pulse });
  log(`cost ${JSON.stringify(cost)}`);
  log(`strafe ${JSON.stringify(pulse)}`);
  await ctx.close();
}
writeFileSync(`${OUT}/readout.json`, JSON.stringify(results, null, 1));
await browser.close();
process.exit(0);
