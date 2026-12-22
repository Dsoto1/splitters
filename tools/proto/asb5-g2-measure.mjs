// PROTO AS-B5-WEAR-G2 (lane B core-feel, never merged): weathering (damp, salt) and friezes together
// (tools/proto/asb5-g2-fixture.mjs on; maps/asb5_g2.json): AS-B5-WEAR's controls, ochre plaster (p) and sandstone (s),
// p's twin on a 3.2 m terrace (u: the frieze's foot at 6.20 m), and lane A's G3 houses, Jade Empire (j) and Sunken
// Dynasty (k). One map id: the built map chunk is served with every house's style clean (c), weathered (w), with its
// frieze (f), both (b), or both with a cornice (e). Software (SwiftShader).
//   node tools/proto/asb5-g2-fixture.mjs on && pnpm build
//   (--order cb: those versions, once each, in place of the balanced order; --below: the band 6.20 m up from the ground)
//   CHROMIUM=<chromium> node tools/proto/asb5-g2-measure.mjs <out> [--only low,medium,high] [--seats 1,2] [--strafe]
// Solo loads go c b w f f w b c, then e (each of the four version at the same mean place); two seats in both orders, the versions rotated by
// quality. --strafe: only the shimmer pass (18 m, 24 steps of 4 cm: each region's mean and sd, step by step).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const OUT = args[0];
const opt = (k) => { const i = args.indexOf(`--${k}`); return i > 0 ? args[i + 1] : null; };
const STRAFE = args.includes('--strafe');
const BELOW = args.includes('--below'); // (needs the fixture and the build made with BELOW=1)
const QUALITIES = (opt('only') ?? 'low,medium,high').split(',');
const SEATS = STRAFE || BELOW ? [1] : (opt('seats') ?? '1,2').split(',').map(Number);
const ROOT = new URL('../../', import.meta.url).pathname;
const ASSETS = `${ROOT}packages/client/dist/assets/`;
const CHUNK = ASSETS + readdirSync(ASSETS).find((f) => /^asb5_g2-.*\.js$/.test(f));
const BOTH = readFileSync(CHUNK, 'utf8');
const serve = (v) => writeFileSync(CHUNK, BOTH.replace(/proto_g2x_([psjk])_[cwfbe]/g, `proto_g2x_$1_${v}`));
if ((BOTH.match(/proto_g2x_[psjk]_b/g) ?? []).length !== 5) throw new Error('the map chunk does not hold the five houses');
process.on('exit', () => writeFileSync(CHUNK, BOTH));
process.on('SIGTERM', () => process.exit(143));
mkdirSync(OUT, { recursive: true });
const STOPS = JSON.parse(readFileSync(`${ROOT}tools/proto/asb5-out/stops-asb5_g2.json`, 'utf8'));
const REGIONS = JSON.parse(readFileSync(`${ROOT}tools/proto/asb5-out/regions-asb5_g2.json`, 'utf8'));
const PORT = 4339;
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);
/** The wall regions of house k, m over its floor: x between the openings, z the bands' own faces. */
const rects = (k) => {
  const r = REGIONS[k];
  const at = (id, y0, y1) => ({ id, x0: r.x0, x1: r.x1, y0: r.lift + y0, y1: r.lift + y1, z: r.z - 0.002 });
  return [at('foot', 0, 0.3), at('salt', 0.6, 0.65), at('wall', 0.75, 0.95), at('mid', 1.4, 2.4), at('under', 2.6, 2.95), at('frieze', 3.02, 3.48)];
};

/** Puts seat `i` (0: the first, 1: the couch's second) on a stop and holds it there. */
async function pagePlace([i, s]) {
  const seat = i === 0 ? { slot: window.__cs.slot, input: window.__cs.input } : { slot: window.__couch.seats[i - 1].seat.slot, input: window.__couch.seats[i - 1].seat.input };
  const set = () => window.__sim.eval(((m, _me, a) => { const c = m.slots[a.slot]; if (c) { c.move = { ...c.move, pos: { x: a.p[0], y: a.p[1], z: a.p[2] }, velY: 0, grounded: true }; c.health = 100; } return 1; }).toString(), { slot: seat.slot, p: s.pos });
  await set();
  seat.input.yaw = s.yaw;
  seat.input.pitch = s.pitch;
  window.__holds ??= {};
  if (window.__holds[i]) clearInterval(window.__holds[i]);
  window.__holds[i] = setInterval(() => void set(), 100);
  return 1;
}
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });

/** Screen boxes (CSS px) of world rectangles on a wall face, from the first view's camera. */
async function pageBoxes(rects) {
  const v = window.__cs.view;
  const cam = v.scene.activeCameras?.[0] ?? v.scene.activeCamera;
  const V = cam.position.constructor;
  const M = cam.getWorldMatrix().constructor;
  const eng = v.scene.getEngine();
  const w = eng.getRenderWidth(), h = eng.getRenderHeight();
  const vp = cam.viewport.toGlobal(w, h);
  const sx = innerWidth / w, sy = innerHeight / h;
  const tm = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
  return rects.map((r) => {
    const pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].map(([x, y]) => V.Project(new V(x, y, r.z), M.Identity(), tm, vp));
    const xs = pts.map((p) => p.x * sx), ys = pts.map((p) => p.y * sy);
    return { id: r.id, x0: Math.max(0, Math.min(...xs)), x1: Math.min(innerWidth, Math.max(...xs)), y0: Math.max(0, Math.min(...ys)), y1: Math.min(innerHeight, Math.max(...ys)), behind: pts.some((p) => p.z < 0 || p.z > 1) };
  });
}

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
    if (b.behind || w < 4 || h < 1) return { id: b.id, px: [w, h], off: true };
    const d = g.getImageData(x0, y0, w, h).data;
    const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]) / 255;
    let s = 0, ex = 0, ey = 0;
    for (let i = 0; i < L.length; i++) s += L[i];
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) ex += Math.abs(L[y * w + x + 1] - L[y * w + x]);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) ey += Math.abs(L[(y + 1) * w + x] - L[y * w + x]);
    const r3 = (v) => Math.round(v * 1000) / 1000;
    let v = 0; for (let i = 0; i < L.length; i++) v += (L[i] - s / L.length) ** 2;
    return { id: b.id, px: [w, h], mean: r3(s / L.length), sd: r3(Math.sqrt(v / L.length)), edgeX: r3(ex / Math.max(1, h * (w - 1))), edgeY: r3(ey / Math.max(1, (h - 1) * w)) };
  });
}

/** Programs, texture and geometry memory. */
async function pageCost() {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let tex = 0; const arrays = [];
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 };
    const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1;
    if (depth > 1 && !t.isCube) arrays.push(`${s.width}x${s.height}x${depth}`);
    tex += s.width * s.height * 4 * depth * (it?.generateMipMaps === false ? 1 : 4 / 3);
  }
  let geo = 0, verts = 0, idx = 0;
  const byName = {};
  for (const m of sc.meshes) { const g = m.geometry; if (!g) continue; const k = m.name.replace(/[_\s-]?\d+$/, '').slice(0, 40); const e = (byName[k] ??= { meshes: 0, vertices: 0, indices: 0 }); e.meshes++; e.vertices += g.getTotalVertices?.() ?? 0; e.indices += g.getTotalIndices?.() ?? 0; }
  for (const gm of sc.geometries ?? []) {
    for (const kind of gm.getVerticesDataKinds?.() ?? []) { try { const d = gm.getVertexBuffer(kind)?.getData(); if (d) geo += d.byteLength ?? d.length * 4; } catch {} }
    verts += gm.getTotalVertices?.() ?? 0;
    const i = gm.getIndices?.(false, false); if (i) { geo += i.length * (i instanceof Uint16Array ? 2 : 4); idx += i.length; }
  }
  const programs = Object.keys(eng._compiledEffects ?? {}).length;
  const r2 = (v) => Math.round(v * 100) / 100;
  return { byName, arrays: arrays.sort(), textures: sc.textures.length, programs, textureMiB: r2(tex / 1048576), geometryMiB: r2(geo / 1048576), vertices: verts, indices: idx, meshes: sc.meshes.length, materials: sc.materials.length, ...window.__asb5 };
}

/** Draws per frame over n frames, and the triangles drawn (active indices / 3, per frame). */
async function pageDraws(n) {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let frame = 0; const per = [], tris = [];
  const wrap = (name) => {
    const o = eng[name];
    if (!o) return null;
    eng[name] = function (...a) { if (frame > 0) per[frame - 1] = (per[frame - 1] ?? 0) + 1; return o.apply(this, a); };
    return () => { eng[name] = o; };
  };
  const un = ['drawElementsType', 'drawArraysType', 'drawUnIndexed', 'draw'].map(wrap).filter(Boolean);
  const obs = sc.onAfterRenderObservable.add(() => { if (frame > 0) tris[frame - 1] = (tris[frame - 1] ?? 0) + sc.getActiveIndices() / 3; });
  await new Promise((r) => { const f = () => { frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u());
  sc.onAfterRenderObservable.remove(obs);
  const avg = (a) => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  return { draws: avg(per), triangles: avg(tris) };
}


const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const statsPage = await (await browser.newContext()).newPage();
const stats = (png, boxes) => statsPage.evaluate(pageStats, [png.toString('base64'), boxes]);
const FILE = `${OUT}/${STRAFE ? 'strafe' : BELOW ? 'below' : 'results'}-${QUALITIES.join('_')}-${SEATS.join('')}${opt('order') ? `-${opt('order')}` : ''}.json`;
const results = [];
const stop = (h, name) => STOPS[h].find((s) => s.name === name);
const SPLIT = { low: 'cwfb', medium: 'bfwc', high: 'wcbf' };
for (const q of QUALITIES) for (const seats of SEATS) for (const [rep, v] of [...(opt('order') ? opt('order') : STRAFE ? 'cb' : BELOW ? 'cfb' : seats === 1 ? 'cbwffwbce' : SPLIT[q])].entries()) {
  serve(v);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} }, q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  const log = (m) => console.log(`[${v} ${q} seats ${seats} rep ${rep} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=asb5_g2&gamemode=core.tdm&bots=1${seats > 1 ? `&seats=${seats}` : ''}`);
  await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), seats, { timeout: 900000, polling: 500 });
  const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
  await page.evaluate((keep) => window.__sim.eval(((m, _me, k) => { for (const c of m.slots) if (c && !k.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); for (const s of k) if (m.slots[s]) m.slots[s].invulnerable = true; return 1; }).toString(), keep), keep);
  await page.waitForFunction(() => window.__cs.view.prewarmed !== false, null, { timeout: 300000, polling: 500 }).catch(() => log('warm-up not done in 5 min'));
  await page.evaluate((q) => { const v = window.__cs.view; v.setWeather?.({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q); v.scene.onBeforeRenderObservable.add(() => { for (const m of v.scene.meshes) if (m.skeleton && m.isVisible) m.isVisible = false; for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false; }); }, q);
  await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, #fight-hint, #minimap, #killfeed, #scorebar, #mode-status, #chat { visibility: hidden !important; }' });
  await sleep(2000);
  const views = [];
  const read = async (h) => stats(await page.screenshot({ type: 'png' }), await page.evaluate(pageBoxes, rects(h)));
  if (STRAFE) {
    for (const h of ['p', 'k']) {
      const s = stop(h, 'far'), steps = [];
      for (let k = 0; k < 24; k++) {
        await page.evaluate(pagePlace, [0, { ...s, pos: [s.pos[0] - 0.46 + k * 0.04, s.pos[1], s.pos[2]] }]);
        await sleep(k ? 250 : 2000);
        await page.evaluate(frames, 3);
        steps.push(Object.fromEntries((await read(h)).map((r) => [r.id, [r.mean, r.sd, r.px?.[1]]])));
        if (k < 3) writeFileSync(`${OUT}/strafe-${q}-${v}-${h}-${k}.png`, await page.screenshot({ type: 'png' }));
      }
      views.push({ stop: h, steps });
    }
    results.push({ v, quality: q, views });
    writeFileSync(FILE, JSON.stringify(results, null, 1));
    log('strafe done');
    await ctx.close();
    continue;
  }
  const places = seats === 1
    ? (BELOW ? ['u'] : Object.keys(STOPS)).flatMap((h) => STOPS[h].map((s) => ({ name: `${h}-${s.name}`, at: [[h, s.name]] })))
    : [{ name: 'j-near_k-far', at: [['j', 'near'], ['k', 'far']] }, { name: 'k-near_j-far', at: [['k', 'near'], ['j', 'far']] }];
  for (const pl of places) {
    for (const [i, [h, n]] of pl.at.entries()) await page.evaluate(pagePlace, [i, stop(h, n)]);
    await sleep(2000);
    await page.evaluate(frames, 4);
    const row = { stop: pl.name, ...(await page.evaluate(pageDraws, 8)) };
    if (seats === 1 && pl.at[0][1] !== 'inside') row.read = Object.fromEntries((await read(pl.at[0][0])).map((r) => [r.id, r]));
    if (rep < 4 || v === 'e') writeFileSync(`${OUT}/${q}-${v}-${seats > 1 ? 'split-' : ''}${pl.name}.png`, await page.screenshot({ type: 'png' }));
    views.push(row);
    log(`${pl.name} draws ${row.draws} tris ${row.triangles}`);
  }
  const cost = await page.evaluate(pageCost);
  results.push({ v, rep, quality: q, seats, cost, views });
  const { byName, ...c } = cost;
  log(`cost ${JSON.stringify(c)}`);
  writeFileSync(FILE, JSON.stringify(results, null, 1));
  await ctx.close();
}
await browser.close();
process.exit(0);
