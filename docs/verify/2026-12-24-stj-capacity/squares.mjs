// Flowers and tufts in squares of 64 m, as the game has it, or of 256 m, as wide-squares.patch has it: draws and triangles at the same places in
// one page. The patch's rule is put in at run time (the game's own batch(), with a sector four times as wide for a plant with one level of
// detail), so both are counted in the same match, one after the other at each place, their batches made afresh both times.
//   [FACTOR=4] [ONLY='name;name'] node squares.mjs <built client (VITE_TEST_HOOKS=1)> <low|high> <out.json> <map id>[@<views.json>] …
// While it counts nothing is drawn (the browser's draw calls are empty; the engine counts them all the same), which makes a place a matter of
// seconds; at two places of each map it draws for real and must get the same numbers. Places without a views file: the four of
// tools/perf/client-perf.mjs, 14 starts, the six fullest beds from 9 m, three looks into the sun, two starts at water.
// TIME=1 takes the time of scene.render() instead, the browser's draw calls left empty (so: the engine's own work on the processor, not the
// graphics chip's), narrow and wide in turns, ten rounds of 80 pictures a place. Nothing else may run beside it.
// NAMES=1 counts each place once, as it is, and keeps the draws of every mesh by pass and name in <out.json> (kit-draws.mjs reads them).
// WHO=1 names what else differs between two readings of a place (things that move come and go by themselves).
// SHOTS=<folder> takes pictures instead: at each place as it is, with wide squares, and as it is again (what differs by itself), the wind held. LOOKS=now takes only the
// first of the three: enough, and three times as quick, where only the map is to be seen. LOST=1 then loses the graphics context, waits for it to come back and takes every place again.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, quality, out, ...maps] = process.argv.slice(2);
const PORT = process.env.PORT ?? '5571', URL0 = `http://localhost:${PORT}`, [W, H] = quality === 'low' ? [844, 390] : [1280, 720];
const FACTOR = +(process.env.FACTOR ?? 4); // (how many times as wide as the 64 m squares: 4 is the patch's)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort', '--outDir', dist], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 100 && !(await fetch(URL0).then((r) => r.ok, () => false)); i++) await sleep(200);
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

/** In the page: the counters, the camera held, nobody else there, and the switch between the two ways. */
function setUp(factor) {
  const view = window.__cs.view, scene = view.scene, engine = scene.getEngine(), m = window.__match, own = window.__cs.slot;
  const S = (window.__sq = { pose: null, frames: [], wide: false, all: new Set() });
  const clear = () => {
    for (const c of m.slots) if (c && c.slot !== own && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
    if (m.slots[own]) m.slots[own].health = 100;
    for (const [slot, a] of view.avatars ?? []) if (slot !== own) { a.root?.setEnabled(false); a.placeholder?.setEnabled(false); a.ragdoll?.root?.setEnabled?.(false); }
    view.clearCorpses?.();
  };
  let pass = 'view', now = {}, tris = {};
  const calls = engine._drawCalls, add = calls.addCount.bind(calls), points = scene._activeIndices, addPoints = points.addCount.bind(points);
  calls.addCount = (n, f) => { now[pass] = (now[pass] ?? 0) + n; return add(n, f); };
  points.addCount = (n, f) => { tris[pass] = (tris[pass] ?? 0) + n / 3; return addPoints(n, f); };
  // Which pass a draw belongs to: every render target's own render() names it (shadow map, depth, sun shafts, mirror).
  const patched = new Set();
  const passes = () => {
    const maps = [...scene.customRenderTargets, ...(scene.activeCamera?.customRenderTargets ?? []), ...scene.lights.map((l) => l.getShadowGenerator?.()?.getShadowMap()).filter(Boolean)];
    for (const t of maps) {
      if (patched.has(t)) continue;
      patched.add(t);
      const render = t.render;
      t.render = function (...a) { const was = pass; pass = t.name.replace(/[0-9]+/g, '#'); try { return render.apply(this, a); } finally { pass = was; } };
    }
  };
  // WHO=1: which mesh each draw belongs to, by pass (draws and triangles), for one picture.
  S.count = 0;
  let proc = Object.getPrototypeOf(scene.meshes.find((x) => x._processRendering && x.constructor.name.length && Object.prototype.hasOwnProperty.call(Object.getPrototypeOf(x), '_processRendering')) ?? {});
  if (proc._processRendering) {
    const real = proc._processRendering;
    proc._processRendering = function (...a) {
      if (!S.who) return real.apply(this, a);
      const d = Object.values(now).reduce((x, n) => x + n, 0), t = Object.values(tris).reduce((x, n) => x + n, 0), out = real.apply(this, a), k = `${pass} ${this.name}`, w = (S.who[k] ??= [0, 0]);
      w[0] += Object.values(now).reduce((x, n) => x + n, 0) - d;
      w[1] += Math.round(Object.values(tris).reduce((x, n) => x + n, 0) - t);
      return out;
    };
  }
  const setCamera = view.setCamera.bind(view);
  view.setCamera = (eye, yaw, pitch, fov, roll) => (S.pose ? setCamera(S.pose.eye, S.pose.yaw, S.pose.pitch, S.pose.fov, 0) : setCamera(eye, yaw, pitch, fov, roll));
  scene.particlesEnabled = false;
  scene.onBeforeRenderObservable.add(() => {
    clear();
    passes();
    for (const x of scene.meshes) if (x.isEnabled(false) && (x.renderingGroupId === 1 || /^(gv_|sc_flame)/.test(x.name))) x.setEnabled(false);
    now = {};
    tris = {};
    if (S.who) S.who = {};
  });
  scene.onAfterRenderObservable.add(() => {
    S.frames.push({ draws: Object.values(now).reduce((a, n) => a + n, 0), tris: scene.getActiveIndices() / 3, passes: now, by: tris });
    if (S.frames.length > 200) S.frames.splice(0, 100);
    S.count++;
    if (S.who) S.whoWas = S.who;
  });
  if (!view.environment) return;
  const proto = Object.getPrototypeOf(view.environment), { update, batch } = proto, one = (e, g) => e.loaded.get(g.file)?.levels.length === 1;
  proto.update = function (...a) { S.all.add(this); return update.apply(this, a); };
  proto.batch = function (g, level, c) {
    if (!S.wide || !one(this, g)) return batch.call(this, g, level, c);
    const s = this.sector;
    this.sector = factor * s;
    try { return batch.call(this, g, level, c); } finally { this.sector = s; }
  };
  S.swap = (wide) => {
    S.wide = wide;
    for (const e of S.all) {
      for (const b of e.batches.values()) for (const x of b.meshes) x.dispose();
      e.batches.clear();
      e.changed.length = 0;
      for (const g of e.groups) for (const c of g.copies) c.level = -1;
      e.lastX = Infinity;
    }
  };
  /** The plants with one level: how many stand, how many are drawn, in how many batches. */
  S.plants = () => [...S.all].map((e) => {
    const mine = e.groups.filter((g) => one(e, g)), files = new Set(mine.map((g) => g.file));
    const bs = [...e.batches].filter(([k]) => files.has(k.split('|')[0]) || (k.startsWith('looks:') && [...files].some((f) => k.includes(f))));
    return { own: e === view.environment, sector: e.sector, stand: mine.reduce((n, g) => n + g.copies.length, 0), drawn: bs.reduce((n, [, b]) => n + (b.meshes[0]?.isEnabled() ? b.meshes[0].thinInstanceCount : 0), 0), meshes: bs.reduce((n, [, b]) => n + b.meshes.length, 0), tris: Math.round(bs.reduce((n, [, b]) => n + b.meshes.reduce((k, x) => k + (x.thinInstanceCount * x.getTotalIndices()) / 3, 0), 0)) };
  });
}

/** In the page: places for this map, eyes 1.7 m over the ground. */
function places() {
  const m = window.__match, view = window.__cs.view, E = m.map.entities, spawns = E.filter((e) => e.kind === 'spawn').map((e) => ({ p: e.position, yaw: e.yaw ?? 0 }));
  const b = m.map.bounds, [x0, z0, x1, z1] = b ? [...b.min, ...b.max] : [0, 2].map((k) => Math.min(...spawns.map((s) => s.p[k])) - 4).concat([0, 2].map((k) => Math.max(...spawns.map((s) => s.p[k])) + 4));
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ys = spawns.map((s) => s.p[1]).sort((a, c) => a - c), mid = ys[ys.length >> 1], up = ys.at(-1) + Math.max(12, Math.min(60, Math.hypot(x1 - x0, z1 - z0) / 4));
  const flat = (a, c) => Math.hypot(a[0] - c[0], a[2] - c[2]), eye = (p) => [p[0], p[1] + 1.7, p[2]], far = [...spawns].sort((a, c) => flat(a.p, [cx, 0, cz]) - flat(c.p, [cx, 0, cz]));
  const corner = (fx, fz) => ({ eye: [x0 + (x1 - x0) * fx, up, z0 + (z1 - z0) * fz], target: [cx, mid, cz] });
  const list = [{ name: 'overview SW', ...corner(0.1, 0.1) }, { name: 'overview NE', ...corner(0.9, 0.9) }, { name: 'eye, middle spawn', eye: eye(far[0].p), target: eye(far.at(-1).p) }, { name: 'eye, far spawn', eye: eye(far.at(-1).p), target: [cx, mid + 1.7, cz] }];
  const picked = [far[0]];
  while (picked.length < Math.min(14, spawns.length)) picked.push(spawns.reduce((best, s) => { const d = Math.min(...picked.map((q) => flat(q.p, s.p))); return d > best[0] ? [d, s] : best; }, [-1, null])[1]);
  picked.forEach((s, i) => list.push({ name: `start ${i + 1}`, eye: eye(s.p), target: [s.p[0] + Math.sin(s.yaw) * 10, s.p[1] + 1.7, s.p[2] + Math.cos(s.yaw) * 10] }));
  const e = view.environment, cells = new Map();
  for (const g of e?.groups ?? []) if (e.loaded.get(g.file).levels.length === 1) for (const c of g.copies) { const k = `${Math.floor(c.x / 16)},${Math.floor(c.z / 16)}`; cells.set(k, [...(cells.get(k) ?? []), c]); }
  const beds = [];
  for (const cs of [...cells.values()].sort((a, c) => c.length - a.length)) {
    const p = ['x', 'y', 'z'].map((k) => cs.reduce((n, c) => n + c[k], 0) / cs.length);
    if (beds.length < 6 && beds.every((q) => flat(p, q) > 40)) beds.push(p);
  }
  beds.forEach((p, i) => {
    const s = spawns.reduce((a, c) => (flat(c.p, p) < flat(a.p, p) ? c : a)), d = flat(s.p, p) || 1, x = p[0] + ((s.p[0] - p[0]) / d) * 9, z = p[2] + ((s.p[2] - p[2]) / d) * 9;
    const down = m.physics.raycastWorld({ x, y: p[1] + 8, z }, { x: 0, y: -1, z: 0 }, 30);
    list.push({ name: `bed ${i + 1}`, eye: [x, down === null || down === undefined ? p[1] + 1.7 : p[1] + 8 - down + 1.7, z], target: p });
  });
  const sun = view.scene.getLightByName('sun')?.direction;
  if (sun) picked.slice(0, 3).forEach((s, i) => { const n = Math.hypot(sun.x, sun.y, sun.z), q = eye(s.p); list.push({ name: `into the sun ${i + 1}`, eye: q, target: [q[0] - (sun.x / n) * 10, q[1] - (sun.y / n) * 10, q[2] - (sun.z / n) * 10] }); });
  const water = (m.liquids ?? []).slice().sort((a, c) => (c.max.x - c.min.x) * (c.max.z - c.min.z) - (a.max.x - a.min.x) * (a.max.z - a.min.z))[0];
  if (water) { const c = [(water.min.x + water.max.x) / 2, water.max.y, (water.min.z + water.max.z) / 2]; [...spawns].sort((a, d) => flat(a.p, c) - flat(d.p, c)).slice(0, 2).forEach((s, i) => list.push({ name: `at the water ${i + 1}`, eye: eye(s.p), target: c })); }
  return list;
}

/** In the page: the camera put at a place. */
function look(v) {
  const [dx, dy, dz] = v.target.map((t, k) => t - v.eye[k]);
  window.__sq.pose = { eye: { x: v.eye[0], y: v.eye[1], z: v.eye[2] }, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov: v.fov ?? 1.35 };
}

const mean = (v) => v.reduce((a, n) => a + n, 0) / v.length, results = [];
for (const arg of maps) {
  const [id, file] = arg.split('@'), t0 = Date.now(), browser = await launch(); // (one browser a map: on High the last map's scene was still being put away when the next one asked for its page)
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try { for (const [k, v] of Object.entries({ 'tiletrigger.graphics': g, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.renderScale': 'sharp', 'tiletrigger.sim': 'main' })) localStorage.setItem(k, v); } catch {}
    window.__count = true;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.__count) real.apply(this, a); }; }
  }, quality);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${URL0}/?offline=${id}&test=1&god=1${process.env.PERFOFF ? `&perfoff=${process.env.PERFOFF}` : ''}`, { waitUntil: 'commit', timeout: 120000 }); // (PERFOFF=kitone: without a saving that has a switch)
  const playing = await page.waitForFunction((names) => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && (window.__cs.view.environment || (names && performance.now() - (window.__since ??= performance.now()) > 12000)), !!process.env.NAMES /* (a map with no plants at all, counted as it is) */, { timeout: +(process.env.WAIT ?? 400) * 1000 }).then(() => true, () => false);
  if (!playing) { // (a map that never comes to play here is named and left out, not the end of all the others)
    console.log(`${id}, ${quality}: NOT COUNTED, never came to play: ${await page.evaluate(() => JSON.stringify({ match: !!window.__match, phase: window.__cs?.phase?.(), things: window.__cs?.local?.inventory?.size, plants: !!window.__cs?.view?.environment, says: document.body.innerText.slice(0, 200) })).catch((e) => e.message)} ${errors.slice(0, 2).join(' | ')}`);
    process.exitCode = 1;
    await browser.close();
    continue;
  }
  await page.evaluate(setUp, FACTOR);
  await sleep(3000);
  const views = (file ? JSON.parse(readFileSync(file, 'utf8')) : await page.evaluate(places)).filter((v) => !process.env.ONLY || process.env.ONLY.split(';').includes(v.name)), rows = [], control = [], loaded = Date.now();
  /**
   * The middle of eight frames (two, drawn for real) that read as those before them. The sun shafts' pass gathers what may stand before the sun every 2 s only
   * (skyEffects.ts, OCCLUDER_REFRESH_MS): once the new batches stand it is told to look again, so nobody waits for its clock.
   */
  const read = (n = 8) => page.evaluate(async (n) => {
    const S = window.__sq, view = window.__cs.view, scene = view.scene, t = performance.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), mid = (f, k) => f.map((q) => q[k]).sort((a, c) => a - c)[f.length >> 1];
    S.frames.length = 0;
    while (performance.now() - t < 20000 && S.frames.length < 3) await wait(10);
    while (performance.now() - t < 20000 && (scene.isLoading || !scene.isReady())) await wait(100);
    view.skyEffects?.warmShafts?.(false);
    S.frames.length = 0;
    const waited = Math.round(performance.now() - t), t1 = performance.now();
    let read = 0;
    let ok = false;
    for (const s = performance.now(); !ok && performance.now() - s < (n < 8 ? 90000 : 30000); ) {
      await wait(30);
      const f = S.frames;
      read = f.length;
      if (f.length >= 2 * n) ok = ['draws', 'tris'].every((k) => Math.abs(mid(f.slice(-n), k) - mid(f.slice(-2 * n, -n), k)) <= (k === 'draws' ? 0 : 50));
    }
    const f = S.frames.slice(-n), names = [...new Set(f.flatMap((q) => Object.keys(q.passes)))];
    return { draws: mid(f, 'draws'), tris: Math.round(mid(f, 'tris')), ok, waited, frame: Math.round((performance.now() - t1) / Math.max(1, read)), ...Object.fromEntries(['passes', 'by'].map((k) => [k, Object.fromEntries(names.map((n) => [n, Math.round(f.map((q) => q[k][n] ?? 0).sort((a, c) => a - c)[f.length >> 1])]))])) };
  }, n);
  const plants = {};
  if (process.env.TIME) {
    await page.evaluate(() => { const scene = window.__cs.view.scene, render = scene.render.bind(scene); window.__ms = []; scene.render = (...a) => { const t = performance.now(); render(...a); window.__ms.push(performance.now() - t); }; });
    for (const v of views) {
      await page.evaluate(look, v);
      const times = [[], []], draws = [];
      for (let round = 0; round < 10; round++) {
        const wide = round % 2;
        await page.evaluate((w) => window.__sq.swap(w), !!wide);
        draws[wide] = (await read()).draws;
        times[wide].push(await page.evaluate(async () => { window.__ms.length = 0; while (window.__ms.length < 80) await new Promise((r) => setTimeout(r, 20)); return window.__ms.slice(0, 80).sort((a, b) => a - b)[40]; }));
      }
      const mid = (x) => [...x].sort((a, b) => a - b)[x.length >> 1], [a, b] = times.map(mid);
      rows.push({ name: v.name, draws, times });
      console.log(`${id}, ${quality}, ${v.name}: ${draws[0]} -> ${draws[1]} draws, the engine's work for one picture ${a.toFixed(2)} -> ${b.toFixed(2)} ms (five rounds each: ${times.map((x) => `${Math.min(...x).toFixed(2)} to ${Math.max(...x).toFixed(2)}`).join(', ')}); ${((1000 * (a - b)) / (draws[0] - draws[1] || 1)).toFixed(0)} microseconds a draw saved`);
    }
    results.push({ map: id, quality, rows });
    writeFileSync(out, JSON.stringify(results));
    await browser.close();
    continue;
  }
  /** Every draw of one picture by pass and mesh: [draws, triangles]. */
  const who = () => page.evaluate(() => new Promise((done) => { const S = window.__sq; S.who = {}; const n = S.count; const wait = () => (S.count > n + 1 ? (done(S.whoWas), (S.who = null)) : setTimeout(wait, 10)); wait(); }));
  if (process.env.NAMES) {
    for (const v of views) {
      await page.evaluate(look, v);
      rows.push({ name: v.name, now: await read(), who: await who() });
    }
    results.push({ map: id, quality, size: [W, H], rows, errors });
    writeFileSync(out, JSON.stringify(results));
    console.log(`${id}, ${quality}, ${rows.length} places: ${mean(rows.map((r) => r.now.draws)).toFixed(1)} draws, of them named ${mean(rows.map((r) => Object.values(r.who).reduce((n, [d]) => n + d, 0))).toFixed(1)}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    await browser.close();
    continue;
  }
  if (process.env.WHO) {
    for (const v of views) {
      await page.evaluate(look, v);
      const seen = [];
      for (const wide of [false, true, false]) {
        await page.evaluate((w) => window.__sq.swap(w), wide);
        const r = await read();
        seen.push({ r, who: await who() });
      }
      const sum = (who, flowers) => Object.entries(who).filter(([k]) => /flower|grass|fern|pebbles|agave|eelgrass/.test(k) === flowers).reduce((a, [, [d, n]]) => [a[0] + d, a[1] + n], [0, 0]);
      console.log(`${id}, ${quality}, ${v.name}: draws ${seen.map((s) => s.r.draws).join(' -> ')}, triangles ${seen.map((s) => s.r.tris).join(' -> ')} (narrow, wide, narrow again)`);
      console.log(`  flowers, tufts and ferns, set by hand or sown: ${seen.map((s) => sum(s.who, true).join(' draws, ')).join(' -> ')} triangles; all else: ${seen.map((s) => sum(s.who, false).join(' draws, ')).join(' -> ')}`);
      const keys = [...new Set(seen.flatMap((s) => Object.keys(s.who)))].filter((k) => !/flower|grass|fern|pebbles|agave|eelgrass/.test(k)), gap = (k) => Math.max(...seen.map((s) => s.who[k]?.[1] ?? 0)) - Math.min(...seen.map((s) => s.who[k]?.[1] ?? 0));
      for (const k of keys.filter((k) => gap(k) > 0).sort((a, b) => gap(b) - gap(a)).slice(0, 8)) console.log(`    else: ${k}: ${seen.map((s) => (s.who[k] ?? [0, 0]).join(' draws, ')).join(' -> ')}`);
    }
    await browser.close();
    continue;
  }
  if (process.env.SHOTS) {
    await page.addStyleTag({ content: '#hud, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast { display: none !important; }' });
    await page.evaluate(() => { for (const e of window.__sq.all) Object.defineProperty(e.materials.wind, 'time', { get: () => 0, set: () => {} }); window.__count = false; });
    for (const v of views) {
      await page.evaluate(look, v);
      for (const [n, wide] of [['now', false], ['wide', true], ['again', false]].filter(([n]) => !process.env.LOOKS || process.env.LOOKS.split(',').includes(n))) {
        await page.evaluate((w) => window.__sq.swap(w), wide);
        const r = await read(2);
        await page.screenshot({ path: `${process.env.SHOTS}/${id}-${quality}-${v.name.replace(/[^a-z0-9]+/gi, '_')}-${n}.png`, timeout: 180000 });
        console.log(`${id}, ${quality}, ${v.name}, ${n}: ${r.draws} draws, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      }
    }
    if (process.env.LOST) { // the graphics context lost and given back, as after a driver's reset, then every place once more
      const lost = await page.evaluate(async () => {
        const view = window.__cs.view, e = view.scene.getEngine(), ext = e._gl.getExtension('WEBGL_lose_context'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
        ext.loseContext();
        await wait(1500);
        const gone = e._gl.isContextLost();
        ext.restoreContext();
        for (let i = 0; i < 600 && (e._gl.isContextLost() || !view.scene.isReady() || view.contextState().restoring); i++) await wait(500);
        return { gone, back: !e._gl.isContextLost(), ...view.contextState() };
      });
      console.log(`${id}, ${quality}: context lost and given back ${JSON.stringify(lost)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      for (const v of views) {
        await page.evaluate(look, v);
        const r = await read(2);
        await page.screenshot({ path: `${process.env.SHOTS}/${id}-${quality}-${v.name.replace(/[^a-z0-9]+/gi, '_')}-lost.png`, timeout: 180000 });
        console.log(`${id}, ${quality}, ${v.name}, after the loss: ${r.draws} draws`);
      }
      if (errors.length) console.log(`${id}, ${quality}: page errors ${errors.slice(0, 5).join('; ')}`);
    }
    await browser.close();
    continue;
  }
  for (const [i, v] of views.entries()) {
    await page.evaluate(look, v);
    const row = { name: v.name };
    for (const wide of [false, true]) {
      await page.evaluate((w) => window.__sq.swap(w), wide);
      row[wide ? 'wide' : 'now'] = await read();
      if (!i) plants[wide ? 'wide' : 'now'] = await page.evaluate(() => window.__sq.plants());
      if (i === 1 || i === 6) {
        await page.evaluate(() => { const e = window.__cs.view.scene.getEngine(); window.__fine = e.getHardwareScalingLevel(); e.setHardwareScalingLevel(4 * window.__fine); window.__count = false; }); // (a sixteenth of the points: the count is the same, the software picture takes seconds)
        const real = await read(2);
        control.push([v.name, wide, real.draws, row[wide ? 'wide' : 'now'].draws, real.tris, row[wide ? 'wide' : 'now'].tris, real.passes, row[wide ? 'wide' : 'now'].passes]);
        await page.evaluate(() => { window.__count = true; window.__cs.view.scene.getEngine().setHardwareScalingLevel(window.__fine); });
      }
    }
    rows.push(row);
    if (process.env.TIMES) console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s ${v.name}: ${row.now.draws} -> ${row.wide.draws}, waited ${row.now.waited} + ${row.wide.waited} ms, a frame ${row.now.frame} ms`);
  }
  await browser.close();
  const d = rows.map((r) => r.wide.draws - r.now.draws), t = rows.map((r) => r.wide.tris - r.now.tris), m = (k, f) => mean(rows.map((r) => r[k][f])), worst = d.indexOf(Math.max(...d)), heavy = t.indexOf(Math.max(...t));
  results.push({ map: id, quality, size: [W, H], plants, control, rows, errors });
  writeFileSync(out, JSON.stringify(results));
  const names = [...new Set(rows.flatMap((r) => [...Object.keys(r.now.passes), ...Object.keys(r.wide.passes)]))];
  console.log(`${id}, ${quality}, ${rows.length} places: draws ${m('now', 'draws').toFixed(1)} -> ${m('wide', 'draws').toFixed(1)}; fewer at ${d.filter((x) => x < 0).length}, more at ${d.filter((x) => x > 0).length}; best ${Math.min(...d)}, worst ${d[worst] > 0 ? `+${d[worst]} (${rows[worst].name})` : d[worst]}; triangles ${(m('now', 'tris') / 1e6).toFixed(3)} -> ${(m('wide', 'tris') / 1e6).toFixed(3)} M, at most ${t[heavy] > 0 ? '+' : ''}${t[heavy]} (${rows[heavy].name})`);
  const by = (k, f, n) => mean(rows.map((r) => r[k][f][n] ?? 0));
  console.log(`  by pass, draws and thousand triangles: ${names.map((n) => `${n} ${by('now', 'passes', n).toFixed(1)} -> ${by('wide', 'passes', n).toFixed(1)}, ${(by('now', 'by', n) / 1000).toFixed(1)} -> ${(by('wide', 'by', n) / 1000).toFixed(1)}`).join('; ')}`);
  console.log(`  plants with one level: ${plants.now.map((p, i) => `${p.own ? 'set by hand' : `scenery outside, squares of ${p.sector} m`}: ${p.stand} stand, drawn ${p.drawn} / ${plants.wide[i]?.drawn}, batches ${p.meshes} -> ${plants.wide[i]?.meshes}, ${p.tris} triangles in all`).join('; ')}`);
  console.log(`  drawn for real, counted: ${control.map(([n, w, a, b, c, e, p, q]) => `${n}${w ? ', wide' : ''} ${a} / ${b} draws, ${c} / ${e} triangles${a === b ? '' : ` (${Object.keys(q).filter((k) => p[k] !== q[k]).map((k) => `${k} ${p[k]} / ${q[k]}`).join(', ')})`}`).join('; ')}; unsettled ${rows.filter((r) => !r.now.ok || !r.wide.ok).length}, loaded in ${((loaded - t0) / 1000).toFixed(0)} s${errors.length ? `; page errors: ${errors.slice(0, 3).join(' | ')}` : ''}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
process.exit(0);
