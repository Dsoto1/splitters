// PROTO AS-B5-WEAR (lane B core-feel, never merged): the cost and readability of lane A's damp and salt Trim bands
// (wip/art03-weathering dc4d8cdb9) on the 4 × 2-bay fixture (tools/proto/asb5-fixture.mjs on: maps asb5_clean and
// asb5_wear, the same two houses, plaster and sandstone, without and with the bands). Software rendering (SwiftShader).
//   node tools/proto/asb5-fixture.mjs on && pnpm build
//   CHROMIUM=<full chromium> node tools/proto/asb5-measure.mjs <out dir> [--only low,medium,high] [--seats 1,2]
// Per quality, per map, solo and two seats (both orders: seat 1 at the plaster house and seat 2 at the sandstone one,
// then swapped): the level's boxes and trim boxes, ms to build its geometry (buildMapGeometry) and its meshes
// (view.buildMap), programs compiled, texture and geometry memory, and per stop the draws per frame and the
// triangles drawn; for each house's 6 m and 18 m stops (solo) a picture and the readability numbers: the wall foot
// (0.05–0.35 m) against the wall above the bands (0.75–0.95 m), as a contrast (1 − foot/wall), and the salt line's
// row (0.6–0.7 m) edge energy.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const OUT = args[0];
const opt = (k) => { const i = args.indexOf(`--${k}`); return i > 0 ? args[i + 1] : null; };
const QUALITIES = (opt('only') ?? 'low,medium,high').split(',');
const SEATS = (opt('seats') ?? '1,2').split(',').map(Number);
const MAPS = ['asb5_wear', 'asb5_clean'];
// --same: one map id for both (the scenery and backdrop are seeded from the map, so two ids give two sceneries): the
// built asb5_wear chunk is served worn or, with the clean styles' names swapped in, clean, before each load.
const SAME = args.includes('--same');
const ASSETS = new URL('../../packages/client/dist/assets/', import.meta.url).pathname;
const CHUNK = SAME ? ASSETS + readdirSync(ASSETS).find((f) => /^asb5_wear-.*\.js$/.test(f)) : null;
const WORN = SAME ? readFileSync(CHUNK, 'utf8') : null;
const CLEAN = SAME ? WORN.replaceAll('proto_b5_p1', 'proto_b5_p0').replaceAll('proto_b5_s1', 'proto_b5_s0') : null;
if (SAME && (WORN === CLEAN || !WORN.includes('proto_b5_p1'))) throw new Error('--same: the worn chunk has no worn styles');
process.on('exit', () => { if (SAME) writeFileSync(CHUNK, WORN); });
mkdirSync(OUT, { recursive: true });
const ROOT = new URL('../../', import.meta.url).pathname;
const STOPS = JSON.parse(readFileSync(`${ROOT}tools/proto/asb5-out/stops-asb5_wear.json`, 'utf8'));
const PORT = 4337;
const web = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-web.pid, 'SIGTERM'); } catch {} });
await sleep(5000);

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

/** The south-wall regions of each house, from the worn map's damp boxes (the maps differ only in their styles). */
async function pageRegions() {
  const g = window.__asb5decor ?? [];
  const trim = g.filter((b) => b.kind === 'trim' && !b.yaw);
  // The front (south) face: the lowest z of the trim near each house; the longest run of damp boxes along it.
  const houses = {};
  for (const b of trim) {
    const key = b.min[0] < 20 ? 'p' : 's';
    (houses[key] ??= []).push(b);
  }
  const out = {};
  for (const [k, bs] of Object.entries(houses)) {
    const z = Math.min(...bs.map((b) => b.min[2]));
    const front = bs.filter((b) => b.min[2] < z + 0.05 && b.max[0] - b.min[0] > 0.9 && b.max[1] - b.min[1] > 0.1);
    let best = null;
    for (const b of front) if (!best || b.max[0] - b.min[0] > best.max[0] - best.min[0]) best = b;
    const ground = -0.05; // the fixture's flat ground, 5 cm under the floors (the damp starts below it)
    out[k] = best ? { x0: best.min[0] + 0.3, x1: best.max[0] - 0.3, z: z - 0.002, ground, boxes: bs.length } : null;
  }
  return out;
}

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
    return { id: b.id, px: [w, h], mean: r3(s / L.length), edgeX: r3(ex / Math.max(1, h * (w - 1))), edgeY: r3(ey / Math.max(1, (h - 1) * w)) };
  });
}

/** Programs, texture and geometry memory. */
async function pageCost() {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  let tex = 0;
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 };
    const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1;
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
  return { byName, programs, textureMiB: r2(tex / 1048576), geometryMiB: r2(geo / 1048576), vertices: verts, indices: idx, meshes: sc.meshes.length, materials: sc.materials.length, ...window.__asb5 };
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
const results = [];
let regions = null;
const stop = (h, name) => STOPS[h].find((s) => s.name === name);
for (const q of QUALITIES) for (const seats of SEATS) for (const [rep, map] of (seats === 1 ? ['asb5_wear', 'asb5_clean', 'asb5_clean', 'asb5_wear'] : MAPS).entries()) {
  if (SAME) writeFileSync(CHUNK, map === 'asb5_wear' ? WORN : CLEAN);
  const served = SAME ? 'asb5_wear' : map;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript((g) => { try { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); localStorage.setItem('tiletrigger.setup', '1'); } catch {} }, q);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  const log = (m) => console.log(`[${map} ${q} seats ${seats} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  await page.goto(`http://127.0.0.1:${PORT}/?test=1&seed=1&god=1&offline=${served}&gamemode=core.tdm&bots=1${seats > 1 ? `&seats=${seats}` : ''}`);
  await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), seats, { timeout: 900000, polling: 1000 });
  const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
  await page.evaluate((keep) => window.__sim.eval(((m, _me, k) => { for (const c of m.slots) if (c && !k.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); for (const s of k) if (m.slots[s]) m.slots[s].invulnerable = true; return 1; }).toString(), keep), keep);
  await page.waitForFunction(() => window.__cs.view.prewarmed !== false, null, { timeout: 300000, polling: 1000 }).catch(() => log('warm-up not done in 5 min'));
  await page.evaluate((q) => { const v = window.__cs.view; v.setWeather?.({ fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, q); v.scene.onBeforeRenderObservable.add(() => { for (const m of v.scene.meshes) if (m.skeleton && m.isVisible) m.isVisible = false; for (const cam of v.scene.cameras) for (const m of cam.getChildMeshes(false)) if (m.isVisible) m.isVisible = false; }); }, q);
  await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, #fight-hint, #minimap, #killfeed, #scorebar, #mode-status, #chat { visibility: hidden !important; }' });
  await sleep(3000);
  if (!regions && map === 'asb5_wear') regions = await page.evaluate(pageRegions);
  const programsAtStart = (await page.evaluate(pageCost)).programs;
  log(`in play; regions ${JSON.stringify(regions)}`);
  const views = [];
  const places = seats === 1
    ? [['p', 'near'], ['p', 'far'], ['p', 'foot'], ['s', 'near'], ['s', 'far'], ['s', 'foot']].map(([h, n]) => ({ name: `${h}-${n}`, at: [[h, n]] }))
    : [{ name: 'p-near|s-far', at: [['p', 'near'], ['s', 'far']] }, { name: 's-near|p-far', at: [['s', 'near'], ['p', 'far']] }];
  for (const pl of places) {
    for (const [i, [h, n]] of pl.at.entries()) await page.evaluate(pagePlace, [i, stop(h, n)]);
    await sleep(2500);
    await page.evaluate(frames, 4);
    const d = await page.evaluate(pageDraws, 10);
    const row = { stop: pl.name, ...d };
    if (seats === 1 && regions) {
      const [h] = pl.at[0];
      const r = regions[h];
      if (r) {
        const rects = [
          { id: 'foot', x0: r.x0, x1: r.x1, y0: r.ground + 0.05, y1: r.ground + 0.35, z: r.z },
          { id: 'salt', x0: r.x0, x1: r.x1, y0: r.ground + 0.6, y1: r.ground + 0.7, z: r.z },
          { id: 'wall', x0: r.x0, x1: r.x1, y0: r.ground + 0.75, y1: r.ground + 0.95, z: r.z },
        ];
        const boxes = await page.evaluate(pageBoxes, rects);
        const png = await page.screenshot({ type: 'png' });
        if (rep < 2) writeFileSync(`${OUT}/${q}-${map}-${pl.name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 90 }));
        const st = await stats(png, boxes);
        const by = Object.fromEntries(st.map((s) => [s.id, s]));
        row.read = { foot: by.foot, salt: by.salt, wall: by.wall, contrast: by.foot?.mean && by.wall?.mean ? Math.round((1 - by.foot.mean / by.wall.mean) * 1000) / 1000 : null };
      }
    } else if (seats > 1) writeFileSync(`${OUT}/${q}-${map}-split-${pl.name.replace('|', '_')}.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
    views.push(row);
    log(`${pl.name} ${JSON.stringify(row)}`);
  }
  const cost = await page.evaluate(pageCost);
  const r = { map, same: SAME, rep, quality: q, seats, cost: { ...cost, programsAtStart }, views };
  results.push(r);
  log(`cost ${JSON.stringify(r.cost)}`);
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
  await ctx.close();
}
await browser.close();
process.exit(0);
