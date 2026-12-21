// GPT repro (AS-B6 gap 3 = SS-SEAT2-SHADOW, gaps 1-2 = WX-SHELTER) on one build. TEST=wall|shelter, GFX, SEATS, TAG.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const { CLIENT, TEST, GFX = 'high', TAG, OUT } = process.env;
const SEATS = +(process.env.SEATS ?? 2);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.addInitScript((g) => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.graphics', g); }, GFX);
await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=${process.env.MAP ?? 'qasr_medina'}&gamemode=core.tdm${SEATS > 1 ? `&seats=${SEATS}` : ''}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 240000 });
const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
const second = SEATS > 1 ? await page.evaluate(() => window.__couch.seats[0].slot) : null;
await sim((m) => { for (const c of m.combatants()) { if (!c.bot) continue; c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; if (c.queue.held) continue; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; } });
const put = (who, at) => sim((m, me, [who, at]) => void ((who === null ? me : m.slots[who]).move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
const look = (i, yaw, pitch) => page.evaluate(([i, yaw, pitch]) => void Object.assign(i ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw, pitch }), [i, yaw, pitch]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = async (fn) => { for (let k = 0; k < 30; k++) { await fn(); await sleep(100); } };
const { PNG } = await import('pngjs');
const halves = async (name) => {
  const buf = await page.screenshot(); writeFileSync(`${OUT}/${TAG}-${name}.png`, buf);
  const png = PNG.sync.read(buf); const h = png.height / 2;
  const mean = (y0, y1) => { let s = 0, n = 0; for (let y = Math.round(y0); y < y1; y += 2) for (let x = Math.round(png.width * 0.3); x < png.width * 0.62; x += 2) { const i = (y * png.width + x) * 4; s += png.data[i] + png.data[i + 1] + png.data[i + 2]; n++; } return +(s / (n * 3)).toFixed(1); };
  return SEATS > 1 ? { top: mean(h * 0.3, h * 0.75), bottom: mean(h * 1.3, h * 1.75) } : { view: mean(png.height * 0.3, png.height * 0.75) };
};
const spawn = await page.evaluate(() => { const p = window.__cs.local.state.pos; return [p.x, p.y, p.z]; });
const out = { tag: TAG, test: TEST, gfx: GFX, seats: SEATS, spawn, cases: [] };
if (TEST === 'wall') {
  const A = spawn, B = [spawn[0] + 1, spawn[1], spawn[2]];
  for (const [name, p1, p2] of [['same-eye-A', A, A], ['same-eye-B', B, B], ['p1-A_p2-B', A, B], ['p1-B_p2-A', B, A]]) for (const yaw of [0, Math.PI / 2]) {
    await put(null, p1); await put(second, p2);
    await settle(async () => { await look(0, yaw, -0.1); await look(1, yaw, -0.1); });
    const r = await halves(`${name}-yaw${yaw.toFixed(2)}`);
    out.cases.push({ order: name, yaw: +yaw.toFixed(2), ...r }); console.log(JSON.stringify(out.cases.at(-1)));
  }
} else {
  // A covered stand (the weather's own roof test at eye height) and an open one within 30 m, on the navmesh near spawn.
  const spots = await page.evaluate((spawn) => {
    const W = window.__cs.view.weather;
    if (!W.roofOver) return null;
    const cov = [], open = [];
    for (let dx = -90; dx <= 90; dx += 3) for (let dz = -90; dz <= 90; dz += 3) {
      const x = spawn[0] + dx, z = spawn[2] + dz, y = spawn[1] + 1.6;
      (W.roofOver({ x, y, z }) ? cov : open).push([x, spawn[1], z, Math.hypot(dx, dz)]);
    }
    return { cov: cov.sort((a, b) => a[3] - b[3]).slice(0, 120), open: open.sort((a, b) => a[3] - b[3]).slice(0, 40) };
  }, spawn);
  const onNav = await sim((m, me, pts) => pts.map((p) => { const q = m.nav.closestPoint({ x: p[0], y: p[1], z: p[2] }, { x: 0.5, y: 1.5, z: 0.5 }); return q ? [q.x, q.y + 0.05, q.z] : null; }), spots ? [...spots.cov, ...spots.open] : []);
  const covN = onNav.slice(0, spots.cov.length).filter(Boolean), openN = onNav.slice(spots.cov.length).filter(Boolean);
  const eyeRoof = async (at) => { await put(null, at); for (let k = 0; k < 8; k++) await sleep(100); return page.evaluate(() => { const v = window.__cs.view; const c = v.seats?.length ? v.seats[0].camera : v.scene.activeCamera; return !!v.weather.roofOver?.(c.globalPosition); }); };
  let COV = null, OPEN = null;
  for (const c of covN) if (await eyeRoof(c)) { COV = c; break; }
  for (const o of openN) if (COV && Math.hypot(o[0] - COV[0], o[2] - COV[2]) > 6 && !(await eyeRoof(o))) { OPEN = o; break; }
  if (!COV || !OPEN) { console.log(JSON.stringify({ noSpots: true, covN: covN.length, openN: openN.length })); await browser.close(); process.exit(1); }
  out.spots = { COV, OPEN };
  const read = (cams) => page.evaluate(async () => {
    const v = window.__cs.view, W = v.weather, sc = v.scene;
    const cams = v.seats?.length ? v.seats.map((s) => s.camera) : [sc.activeCamera];
    const per = cams.map(() => ({ draws: 0, fallShown: 0 })), heard = [];
    const o1 = sc.onAfterCameraRenderObservable.add((cam) => { const i = cams.indexOf(cam); if (i < 0) return; per[i].draws++; if (W.fall?.isVisible) per[i].fallShown++; });
    const o2 = sc.onBeforeRenderObservable.add(() => heard.push(typeof v.listenerShelter === 'function' ? v.listenerShelter() : W.stats.shelter));
    await new Promise((r) => setTimeout(r, 2500));
    sc.onAfterCameraRenderObservable.remove(o1); sc.onBeforeRenderObservable.remove(o2);
    const roof = cams.map((c) => !!W.roofOver?.(c.globalPosition));
    return { roof, rainShownPerView: per.map((p) => +(p.fallShown / Math.max(1, p.draws)).toFixed(2)), hasFallMesh: !!W.fall, soundShelter: +(heard.reduce((s, x) => s + x, 0) / Math.max(1, heard.length)).toFixed(2), particles: W.stats.particles };
  });
  const W = { clear: { fall: 'none', amount: 0, wind: 0, fog: 0, clouds: 0 }, rain: { fall: 'rain', amount: 0.45, wind: 0.2, fog: 0.15, clouds: 0 } };
  const cases = SEATS > 1 ? [['p1-cover_p2-open', COV, OPEN], ['p1-open_p2-cover', OPEN, COV]] : [['solo-cover', COV], ['solo-open', OPEN]];
  for (const [wn, w] of Object.entries(W)) {
    await page.evaluate((w) => window.__cs.view.setWeather(w), w);
    for (const [name, a, b] of cases) {
      await put(null, a); if (b) await put(second, b);
      await settle(async () => { await look(0, 0, 0.2); if (b) await look(1, 0, 0.2); });
      const r = await read();
      await page.screenshot({ path: `${OUT}/${TAG}-${wn}-${name}.png` });
      out.cases.push({ weather: wn, order: name, ...r }); console.log(JSON.stringify(out.cases.at(-1)));
    }
  }
}
out.errs = errs;
writeFileSync(`${OUT}/${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
