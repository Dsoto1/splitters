// AS-B6 with ART02's finishes (jade band, lapis fan) in split screen: per view, do the bands stay readable at
// Low/Medium/High, do they shimmer, and what do texture memory and draws per view cost, against solo.
// On the study map from core-feel's tools/proto/finish-study.mjs (`map --tag art02 --finishes core.jade_band,core.lapis_fan`,
// unchanged; proto/art02-early-b 7e3389110). Same bays, stops, band statistics and strafe as that tool's `shots`.
// Software rendering (SwiftShader through ANGLE), headless: the figures are relative, not a GPU's frame cost.
// WT=<worktree with e2e/run.mjs> OUT=<dir> PORT=<served build> QUALITIES=low,medium,high MODES=split,solo
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const WT = process.env.WT; const OUT = process.env.OUT; mkdirSync(OUT, { recursive: true });
const QUALITIES = (process.env.QUALITIES ?? 'low,medium,high').split(',');
const MODES = (process.env.MODES ?? 'split,solo').split(',');
const require = createRequire(`${WT}/e2e/`); const { chromium } = require('playwright');
const src = readFileSync(`${WT}/e2e/run.mjs`, 'utf8');
const grab = (n) => { const s = src.indexOf(`async function ${n}(`); const e = src.indexOf('\nasync function ', s + 10); return src.slice(s, e); };
const CLIENT = `http://127.0.0.1:${process.env.PORT ?? 4399}`; const T = (ms) => ms * 2; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
async function simWait(page, fn, arg, ms) { const until = Date.now() + ms; while (Date.now() < until) { if (await sim(page, fn, arg).catch(() => false)) return true; await sleep(100); } return false; }
// The tool's page settings (frame cap off, sharp render scale), and a day cycle of a real day so the hour holds still.
const SETTINGS = "localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp')";
const body = [grab('splitRide').replace('&seats=2', '&daycycle=96&seats=2').replace("(g) => localStorage.setItem('tiletrigger.graphics', g)", `(g) => { ${SETTINGS}; }`), grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const H = new Function('CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide, holdBots, playWithoutMouse };`)(CLIENT, T, new Set(), sim, simWait, sleep, () => {});

// ---- the study's layout (finish-study.mjs layout(), defaults: band 0.6 m at y 0)
const BAND = 0.6, Y = 0, WZ = 10, FACE = WZ - 0.3;
const BAYS = [
  { id: 'P plaster', x: -14, y: Y, h: BAND, w: 6, finish: 'core.plaster' },
  { id: 'F1 jade_band', x: -7, y: Y, h: BAND, w: 6, finish: 'core.jade_band' },
  { id: 'F2 lapis_fan', x: 0, y: Y, h: BAND, w: 6, finish: 'core.lapis_fan' },
  { id: "F1' jade_band +0.2", x: 7, y: Y + 0.2, h: BAND, w: 6, finish: 'core.jade_band' },
  { id: 'W1 jade_band wall', x: 12.5, y: 0.5, h: 3, w: 3, finish: 'core.jade_band', panel: true },
  { id: 'W2 lapis_fan wall', x: 15.5, y: 0.5, h: 3, w: 3, finish: 'core.lapis_fan', panel: true },
];
const BANDS = BAYS.map((b) => ({ ...b, face: FACE - 0.1 }));
const STRIPED = BANDS.filter((b) => !b.panel);
const midY = Y + BAND / 2;
const look = (pos, at) => ({ pos, yaw: Math.atan2(at[0] - pos[0], at[2] - pos[2]), pitch: Math.atan2(at[1] - (pos[1] + 1.6), Math.hypot(at[0] - pos[0], at[2] - pos[2])) });
const STOP = {
  'F1-6m': look([-7, 0, FACE - 6], [-7, Y + BAND / 2, FACE]),
  'F2-6m': look([0, 0, FACE - 6], [0, Y + BAND / 2, FACE]),
  'W-6m': look([14, 0, FACE - 6], [14, 2.0, FACE]),
  'all-15m': look([0.8, 0, FACE - 15], [0.8, Math.max(1.2, midY), FACE]),
  'all-20m': look([0, 0, FACE - 20], [0, Math.max(1.2, midY), FACE]),
};
// A view near a band, the other at 20 m (the Low bar's distance); then the seats swap (both seat orders).
const PAIRS = [['F1-6m', 'all-20m'], ['F2-6m', 'all-15m'], ['W-6m', 'all-20m']];
// The AS-B6 states: the sky's day, dusk and night on the map's cycle, and the rain preset AS-B6 used.
const CLEAR = { fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 };
const RAIN = { fall: 'rain', amount: 0.45, wind: 0.2, fog: 0.15, clouds: 0 };
const STATES = [['noon', 12.5, CLEAR], ['noon-rain', 12.5, RAIN], ['dusk', 19.6, CLEAR], ['night', 1.0, CLEAR]];
// STATES=noon,night to run some; BLOOM=full gives a split page the one view's bloom back (the view budget halves it).
const ONLY_STATES = process.env.STATES?.split(',');
if (ONLY_STATES) STATES.splice(0, STATES.length, ...STATES.filter(([n]) => ONLY_STATES.includes(n)));

// ---- page functions
async function pageState([hour, w]) {
  const v = window.__cs.view; const d = v.dayCycle;
  v.setWeather(w);
  if (!d) return { cycle: false };
  const per = (d.minutes * 60) / 24;
  const now = d.sunHours;
  d.offsetSeconds += ((((hour - now) % 24) + 24) % 24) * per;
  d.snapNext = true;
  await new Promise((r) => { let k = 0; const f = () => (++k >= 30 ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  return { cycle: true, minutes: d.minutes, sun: +d.sunHours.toFixed(2), look: +d.lookHours.toFixed(2), lights: d.lights };
}
async function pagePlace(places) {
  // places: [{ slot, seat (0 the page's player, 1 seat 2), pos, yaw, pitch }]; held every 100 ms.
  const set = () => window.__sim.eval(((m, _me, list) => { for (const a of list) { const c = m.slots[a.slot]; if (c) { c.move = { ...c.move, pos: { x: a.pos[0], y: a.pos[1], z: a.pos[2] }, velY: 0, grounded: true }; c.health = 100; } } return 1; }).toString(), places);
  await set();
  for (const p of places) Object.assign(p.seat ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: p.yaw, pitch: p.pitch });
  if (window.__hold) clearInterval(window.__hold);
  window.__hold = setInterval(() => { void set(); for (const p of places) Object.assign(p.seat ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: p.yaw, pitch: p.pitch }); }, 100);
  return 1;
}
const frames = (n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r(1) : requestAnimationFrame(f)); requestAnimationFrame(f); });
/** Each view's camera: its screen rectangle (CSS px, top-left origin) and the bands' boxes in it. */
async function pageViews(bands) {
  const v = window.__cs.view; const sc = v.scene; const eng = sc.getEngine();
  const cams = sc.activeCameras?.length ? [...sc.activeCameras] : [sc.activeCamera];
  const W = innerWidth, Hh = innerHeight;
  return cams.map((cam, i) => {
    const V = cam.position.constructor; const M = cam.getWorldMatrix().constructor; const VP = cam.viewport.constructor;
    const r = { x: cam.viewport.x * W, y: (1 - cam.viewport.y - cam.viewport.height) * Hh, w: cam.viewport.width * W, h: cam.viewport.height * Hh };
    const tm = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
    const full = new VP(0, 0, r.w, r.h);
    const P = (x, y, z) => { const p = V.Project(new V(x, y, z), M.Identity(), tm, full); return { x: r.x + p.x, y: r.y + p.y, z: p.z }; };
    const boxes = bands.map((b) => {
      const z = b.face; const inset = Math.min(0.25, b.w / 8), lip = Math.min(0.04, b.h / 8);
      const pts = [[b.x - b.w / 2 + inset, b.y + lip], [b.x + b.w / 2 - inset, b.y + lip], [b.x - b.w / 2 + inset, b.y + b.h - lip], [b.x + b.w / 2 - inset, b.y + b.h - lip]].map(([x, y]) => P(x, y, z));
      const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
      const behind = pts.some((p) => p.z < 0 || p.z > 1);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const outside = x0 < r.x || x1 > r.x + r.w || y0 < r.y || y1 > r.y + r.h;
      return { id: b.id, x0: Math.max(r.x, x0), x1: Math.min(r.x + r.w, x1), y0: Math.max(r.y, y0), y1: Math.min(r.y + r.h, y1), behind: behind || outside };
    });
    const e = cam.globalPosition;
    return { view: i, rect: r, eye: [e.x, e.y, e.z].map((n) => +n.toFixed(2)), fov: +cam.fov.toFixed(3), render: [eng.getRenderWidth(), eng.getRenderHeight()], boxes };
  });
}
async function pageStats([b64, boxes]) {
  const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return boxes.map((b) => {
    const x0 = Math.round(b.x0), y0 = Math.round(b.y0), w = Math.round(b.x1 - b.x0), h = Math.round(b.y1 - b.y0);
    if (b.behind || w < 4 || h < 2) return { id: b.id, px: [w, h], off: true };
    const d = g.getImageData(x0, y0, w, h).data; const L = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = (0.2126 * d[4 * i] + 0.7152 * d[4 * i + 1] + 0.0722 * d[4 * i + 2]) / 255;
    let s = 0, s2 = 0, ex = 0, ey = 0;
    for (let i = 0; i < L.length; i++) { s += L[i]; s2 += L[i] * L[i]; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) ex += Math.abs(L[y * w + x + 1] - L[y * w + x]);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) ey += Math.abs(L[(y + 1) * w + x] - L[y * w + x]);
    const mean = s / L.length; const r3 = (v) => Math.round(v * 1000) / 1000;
    return { id: b.id, px: [w, h], mean: r3(mean), sd: r3(Math.sqrt(Math.max(0, s2 / L.length - mean * mean))), edgeX: r3(ex / Math.max(1, h * (w - 1))), edgeY: r3(ey / Math.max(1, (h - 1) * w)) };
  });
}
async function pageMemory() {
  const sc = window.__cs.view.scene; let bytes = 0, layers = 0, n = 0, rtt = 0, rttBytes = 0;
  for (const t of sc.textures) {
    const s = t.getSize?.() ?? { width: 0, height: 0 }; const it = t._texture ?? t.getInternalTexture?.();
    const depth = it?.depth || it?.baseDepth || 1; const b = s.width * s.height * 4 * depth * (it?.generateMipMaps === false ? 1 : 4 / 3);
    bytes += b; n++; if (depth > 1) layers += depth;
    if (t.getClassName?.().includes('RenderTarget') || t.renderList !== undefined) { rtt++; rttBytes += b; }
  }
  const m = (b) => Math.round((b / 1048576) * 100) / 100;
  return { textures: n, mib: m(bytes), renderTargets: rtt, renderTargetMib: m(rttBytes), arrayLayers: layers, materials: sc.materials.length };
}
/** Draw calls per frame over `n` frames, by view (the camera being drawn; 'pre' before the first camera) and pass. */
async function pageDraws(n) {
  const sc = window.__cs.view.scene, eng = sc.getEngine();
  const cams = sc.activeCameras?.length ? [...sc.activeCameras] : [sc.activeCamera];
  let view = 'pre', frame = 0; const counts = {}; const active = {};
  const o1 = sc.onBeforeCameraRenderObservable.add((c) => { const i = cams.indexOf(c); view = i < 0 ? 'other' : `view${i + 1}`; });
  const o2 = sc.onAfterCameraRenderObservable.add((c) => { const i = cams.indexOf(c); if (frame > 0 && i >= 0) active[`view${i + 1}`] = (active[`view${i + 1}`] ?? 0) + sc.getActiveMeshes().length; });
  const o3 = sc.onBeforeRenderObservable.add(() => { view = 'pre'; });
  const wrap = (name) => { const o = eng[name]; if (!o) return null; eng[name] = function (...a) { if (frame > 0) { const t = eng._currentRenderTarget; const pass = t ? 'rtt' : 'main'; const k = `${view} ${pass}`; counts[k] = (counts[k] ?? 0) + 1; } return o.apply(this, a); }; return () => { eng[name] = o; }; };
  const un = ['drawElementsType', 'drawArraysType', 'drawUnIndexed', 'draw'].map(wrap).filter(Boolean);
  await new Promise((r) => { const f = () => { frame++; if (frame > n) r(1); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  un.forEach((u) => u()); sc.onBeforeCameraRenderObservable.remove(o1); sc.onAfterCameraRenderObservable.remove(o2); sc.onBeforeRenderObservable.remove(o3);
  const per = Object.fromEntries(Object.entries(counts).map(([k, c]) => [k, Math.round((c / n) * 10) / 10]));
  const total = Object.values(per).reduce((a, b) => a + b, 0);
  return { perFrame: Math.round(total * 10) / 10, by: per, activeMeshes: Object.fromEntries(Object.entries(active).map(([k, c]) => [k, Math.round(c / n)])) };
}

// ---- run
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const statsPage = await (await browser.newContext()).newPage();
const stats = (png, boxes) => statsPage.evaluate(pageStats, [png.toString('base64'), boxes]);
const r4 = (v) => Math.round(v * 10000) / 10000;
const sdOf = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
for (const mode of MODES) for (const q of QUALITIES) {
  const t0 = Date.now(); const log = (m) => console.log(`[${mode} ${q} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  let page, second = null;
  if (mode === 'split') ({ page, second } = await H.splitRide(browser, 'art02_study', { assist: 'off', graphics: q }));
  else {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }); page = await ctx.newPage();
    await page.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.frameCap', '0'); localStorage.setItem('tiletrigger.renderScale', 'sharp'); }, q);
    await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=art02_study&gamemode=core.tdm&daycycle=96&seats=1`);
    await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 900000, polling: 1000 });
    await H.holdBots(page); await H.playWithoutMouse(page).catch(() => {});
  }
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  const me = await page.evaluate(() => window.__cs.slot);
  await sim(page, (m, _me, keep) => { for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); return 1; }, [me, second]);
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => log('warm-up not done in 5 min'));
  await page.addStyleTag({ content: '#hud, #crosshair, #message, #killfeed, #minimap, .hud, #scorebar, #mode-status, #chat, .seat-hud, [class*="seat-hud"], [class*="crosshair"] { visibility: hidden !important; }' });
  await page.evaluate(() => { const v = window.__cs.view; v.scene.onBeforeRenderObservable.add(() => { for (const a of v.avatars?.values?.() ?? []) if (a.root?.isEnabled()) a.root.setEnabled(false); }); });
  if (process.env.BLOOM === 'full') log(`bloom ${JSON.stringify(await page.evaluate(() => { const a = window.__cs.view.atmosphere; const p = a.pipeline; if (!p || !a.oneView) return null; const was = p.bloomWeight; p.bloomEnabled = true; p.bloomWeight = a.oneView.bloom; return { was, now: p.bloomWeight }; }))}`);
  log('in play');
  const placeAt = (a, b) => page.evaluate(pagePlace, [{ slot: me, seat: 0, ...a }, ...(b && second !== null ? [{ slot: second, seat: 1, ...b }] : [])]);
  const shots = [];
  for (const [state, hour, w] of STATES) {
    const st = await page.evaluate(pageState, [hour, w]);
    log(`${state} ${JSON.stringify(st)}`);
    const orders = mode === 'split' ? PAIRS.flatMap(([n, f]) => [[n, f], [f, n]]) : Object.keys(STOP).map((k) => [k]);
    // (The night, dusk and rain states take the 20 m pairs only: the readability question; noon takes them all.)
    const list = state === 'noon' ? orders : orders.filter((o) => o.includes('all-20m') && !o.includes('W-6m'));
    for (const o of list) {
      await placeAt(STOP[o[0]], o[1] ? STOP[o[1]] : null);
      await sleep(2500); await page.evaluate(frames, 3);
      const views = await page.evaluate(pageViews, BANDS);
      const png = await page.screenshot({ type: 'png' });
      const name = `${mode}-${q}-${state}-${o.join('_')}`;
      writeFileSync(`${OUT}/${name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 85 }));
      const per = [];
      for (const v of views) per.push({ view: v.view, stop: o[v.view], rect: v.rect, eye: v.eye, bands: await stats(png, v.boxes) });
      shots.push({ state, order: o, views: per });
    }
  }
  // Memory and draws at noon, each view at 20 m (split: both; solo: the one).
  await page.evaluate(pageState, [12.5, CLEAR]);
  await placeAt(STOP['all-20m'], { ...STOP['all-20m'], pos: [3, 0, FACE - 20] });
  await sleep(2500); await page.evaluate(frames, 3);
  const memory = await page.evaluate(pageMemory);
  const draws = await page.evaluate(pageDraws, 10);
  log(`memory ${JSON.stringify(memory)} draws ${JSON.stringify(draws)}`);
  // The strafe at 18 m, every view at once (seat 2 1.5 m behind seat 1, clear of its body): the bands' mean and sd
  // frame to frame, with each view's eye (a jump in the series with the eye still is the picture's, not the place's).
  const strafe = []; const crops = []; const eyes = [];
  for (let k = 0; k <= 30; k++) {
    const s1 = { ...look([-0.6 + k * 0.04, 0, FACE - 18], [-0.6 + k * 0.04, Math.max(1.2, midY), FACE]) };
    const s2 = { ...look([-0.6 + k * 0.04, 0, FACE - 19.5], [-0.6 + k * 0.04, Math.max(1.2, midY), FACE]) };
    await placeAt(s1, s2); await sleep(350); await page.evaluate(frames, 2);
    const views = await page.evaluate(pageViews, STRIPED);
    eyes.push(views.map((v) => v.eye));
    const png = await page.screenshot({ type: 'png' });
    const row = []; for (const v of views) row.push(await stats(png, v.boxes));
    strafe.push(row);
    if (k % 6 === 0) crops.push(png.toString('base64'));
  }
  const strip = await statsPage.evaluate(async (list) => {
    const imgs = await Promise.all(list.map(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); return i; }));
    const sw = imgs[0].width / 2, sh = imgs[0].height / 2;
    const c = document.createElement('canvas'); c.width = sw; c.height = imgs.length * (sh + 2);
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    imgs.forEach((i, k) => g.drawImage(i, 0, k * (sh + 2), sw, sh));
    return c.toDataURL('image/jpeg', 0.88).split(',')[1];
  }, crops);
  writeFileSync(`${OUT}/${mode}-${q}-strafe-strip.jpg`, Buffer.from(strip, 'base64'));
  const shimmer = strafe[0].map((_, vi) => STRIPED.map((b, i) => {
    const fr = strafe.map((row) => row[vi][i]).filter((f) => f && !f.off);
    if (!fr.length) return { id: b.id, frames: 0 };
    const ms = fr.map((f) => f.mean), ss = fr.map((f) => f.sd); const step = ms.slice(1).map((v, j) => Math.abs(v - ms[j]));
    return { id: b.id, frames: fr.length, px: fr[0].px, series: ms.map((v) => Math.round(v * 1000) / 1000), meanOfMean: r4(ms.reduce((x, y) => x + y, 0) / ms.length), sdOfMean: r4(sdOf(ms)), sdOfSd: r4(sdOf(ss)), maxStep: r4(Math.max(0, ...step)) };
  }));
  // The Low bar's screen side per view: at 20 m, each band's sd against the plaster band's (≥ 2 to pass).
  const ratios = shots.filter((s) => s.order.includes('all-20m')).flatMap((s) => s.views.filter((v) => v.stop === 'all-20m').map((v) => {
    const p = v.bands.find((b) => b.id.startsWith('P '))?.sd;
    return { state: s.state, order: s.order.join('/'), view: v.view + 1, bands: Object.fromEntries(v.bands.filter((b) => !b.id.startsWith('P ') && !b.off).map((b) => [b.id, { px: b.px[1], sd: b.sd, ratio: p ? Math.round((b.sd / p) * 100) / 100 : null }])) };
  }));
  writeFileSync(`${OUT}/${mode}-${q}${process.env.BLOOM ? `-bloom-${process.env.BLOOM}` : ''}.json`, JSON.stringify({ mode, quality: q, software: 'SwiftShader (ANGLE), headless', memory, draws, shimmer, strafeEyes: eyes, ratios, shots, errors: errs }, null, 1));
  log(`ratios ${JSON.stringify(ratios.filter((r) => r.state === 'noon').map((r) => [r.order, r.view, Object.values(r.bands).map((b) => b.ratio)]))}`);
  log(`shimmer ${JSON.stringify(shimmer.map((v) => v.map((b) => [b.id.split(' ')[0], b.sdOfMean, b.maxStep])))}`);
  await page.context().close();
}
await browser.close();
process.exit(0);
