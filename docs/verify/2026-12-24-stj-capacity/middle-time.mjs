// What squares about the map's middle cost and save in time and memory (MIDDLE-SQUARES, `?perfoff=middlesquares`): the page loaded in turns with and without them, and in
// each load, picture by picture: the places stood at, then a walk past the trees, whose batches are made and filled again as their levels of detail change.
//   [ROUNDS=4] [STEP=0.117] [REAL=3] node middle-time.mjs <built client (VITE_TEST_HOOKS=1)> <low|high> <out.json> <map id> "<place>=x,y,z>x,y,z" … "<walk>=x,y,z;x,y,z…" …
// (a place: the eye and what it looks at.) The browser's draw calls are empty, so these are the page's own times on this processor, not a phone's and not a graphics chip's.
// REAL=n: at each place n pictures drawn for real too, by software, waited out with a pixel read back: there triangles and points cost far more than on any graphics chip.
// SWITCH=kitone times another saving with a switch, off ("zero") and on ("middle"), in the same way.
// WAYS="<name>=<built client>;<name>=<built client>…" times other builds (the same client with other maps) in turns instead of the switch off and on.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, quality, out, id, ...what] = process.argv.slice(2), ROUNDS = +(process.env.ROUNDS ?? 4), STEP = +(process.env.STEP ?? 0.117), REAL = +(process.env.REAL ?? 3);
const PORT = +(process.env.PORT ?? 5574), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const serve = async (dir, port) => {
  const url = `http://localhost:${port}`, server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort', '--outDir', dir], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
  process.on('exit', () => server.kill());
  for (let i = 0; i < 100 && !(await fetch(url).then((r) => r.ok, () => false)); i++) await sleep(200);
  return url;
};
/** Every way's page: the switch off and on in one build, or a build each. */
const WAYS = {};
if (process.env.WAYS) for (const [i, w] of process.env.WAYS.split(';').entries()) WAYS[w.split('=')[0]] = `${await serve(w.split('=')[1], PORT + i)}/?offline=${id}&test=1&god=1`;
else { const u = `${await serve(dist, PORT)}/?offline=${id}&test=1&god=1`; WAYS.zero = `${u}&perfoff=${process.env.SWITCH ?? 'middlesquares'}`; WAYS.middle = u; }
const NAMES = Object.keys(WAYS);
const xyz = (s) => s.split(',').map(Number), places = [], walks = [];
for (const w of what) {
  const [name, line] = w.split('=');
  if (line.includes('>')) places.push({ name, eye: xyz(line.split('>')[0]), target: xyz(line.split('>')[1]) });
  else walks.push({ name, points: line.split(';').map(xyz) });
}
const [W, H] = quality === 'low' ? [844, 390] : [1280, 720], t0 = Date.now(), loads = [], errors = [];
for (let round = 0; round < ROUNDS; round++) for (const way of round % 2 ? [...NAMES].reverse() : NAMES) {
  const tl = Date.now(), browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--js-flags=--expose-gc'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript((g) => {
    try { for (const [k, v] of Object.entries({ 'tiletrigger.graphics': g, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.renderScale': 'sharp', 'tiletrigger.sim': 'main' })) localStorage.setItem(k, v); } catch {}
    const G = WebGL2RenderingContext.prototype, bound = {}, size = new Map(), card = (window.__card = { bytes: 0, up: 0 });
    window.__empty = true;
    for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = G[f]; G[f] = function (...a) { if (!window.__empty) real.apply(this, a); }; }
    const bind = G.bindBuffer, data = G.bufferData, sub = G.bufferSubData, del = G.deleteBuffer;
    G.bindBuffer = function (t, b) { bound[t] = b; bind.call(this, t, b); };
    G.bufferData = function (...a) { const n = typeof a[1] === 'number' ? a[1] : a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : a[1]?.byteLength ?? 0, b = bound[a[0]]; card.bytes += n - (size.get(b) ?? 0); size.set(b, n); card.up += n; data.apply(this, a); };
    G.bufferSubData = function (...a) { card.up += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2]?.byteLength ?? 0; sub.apply(this, a); };
    G.deleteBuffer = function (b) { card.bytes -= size.get(b) ?? 0; size.delete(b); del.call(this, b); };
  }, quality);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(WAYS[way], { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__cs.view.environment && window.__cs.view.propBatches?.live, null, { timeout: 400000 });
  await sleep(4000);
  const ready = Date.now() - tl, got = await page.evaluate(async ({ places, walks, STEP, REAL }) => {
    const view = window.__cs.view, scene = view.scene, engine = scene.getEngine(), env = view.environment, own = window.__cs.slot, wait = (ms) => new Promise((q) => setTimeout(q, ms));
    engine.stopRenderLoop();
    for (const c of window.__match.slots) if (c && c.slot !== own && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
    for (const [slot, a] of view.avatars ?? []) if (slot !== own) { a.root?.setEnabled(false); a.placeholder?.setEnabled(false); }
    scene.particlesEnabled = false;
    for (const x of scene.meshes) if (x.isEnabled(false) && (x.renderingGroupId === 1 || /^(gv_|sc_flame)/.test(x.name))) x.setEnabled(false);
    let trees = 0, drawn = 0;
    const real = env.update.bind(env), calls = engine._drawCalls, add = calls.addCount.bind(calls);
    env.update = (...a) => { const t = performance.now(); real(...a); trees += performance.now() - t; };
    calls.addCount = (n, f) => { drawn += n; return add(n, f); };
    const frame = ([x, y, z], yaw, pitch) => {
      trees = drawn = 0;
      const up = window.__card.up;
      engine.beginFrame();
      const t = performance.now();
      view.setCamera({ x, y, z }, yaw, pitch, 1.35, 0); // (it brings the trees' levels up to date)
      view.render();
      const all = performance.now() - t;
      engine.endFrame();
      return [all, trees, drawn, window.__card.up - up];
    };
    const settle = async (...f) => { const t = performance.now(); for (let i = 0; i < 40 || (!scene.isReady() && performance.now() - t < 30000); i++) { frame(...f); await wait(i < 40 ? 5 : 50); } globalThis.gc?.(); await wait(200); };
    const mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1], res = { places: [], walks: [], batches: 0, card: 0, took: [] }, t0 = performance.now(), took = (n) => res.took.push(`${n} ${((performance.now() - t0) / 1000).toFixed(0)}`);
    window.__empty = true;
    for (const p of places) {
      const d = p.target.map((v, i) => v - p.eye[i]), f = [p.eye, Math.atan2(d[0], d[2]), Math.atan2(-d[1], Math.hypot(d[0], d[2]))];
      await settle(...f);
      took('stood');
      const rows = [];
      for (let i = 0; i < 150; i++) { rows.push(frame(...f)); if (i % 60 === 59) await wait(0); }
      took('timed');
      const ms = [];
      if (REAL) {
        const gl = engine._gl, px = new Uint8Array(4);
        window.__empty = false;
        for (let i = 0; i <= REAL; i++) { const t = performance.now(); frame(...f); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i) ms.push(performance.now() - t); await wait(0); }
        window.__empty = true;
      }
      res.places.push({ name: p.name, ms: mid(rows.map((r) => r[0])), draws: mid(rows.map((r) => r[2])), real: ms.length ? mid(ms) : null });
    }
    for (const w of walks) {
      const way = [];
      for (let i = 0; i + 1 < w.points.length; i++) {
        const [a, b] = [w.points[i], w.points[i + 1]], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / STEP), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
        for (let k = 0; k < n; k++) way.push([a.map((v, j) => v + ((b[j] - v) * k) / n), yaw, 0]);
      }
      took('drawn');
      await settle(...way[0]);
      const rows = [];
      for (let i = 0; i < way.length; i++) { rows.push(frame(...way[i])); if (i % 60 === 59) await wait(0); }
      res.walks.push({ name: w.name, rows });
    }
    took('walked');
    res.batches = env.batches.size; res.card = window.__card.bytes;
    return res;
  }, { places, walks, STEP, REAL });
  loads.push({ way, round, ...got });
  console.log(`  load ${loads.length}, ${way}: in the match after ${(ready / 1000).toFixed(0)} s, then ${got.took.join(', ')} s; ${got.places.map((p) => `${p.ms.toFixed(2)} ms`).join(', ')}`);
  await browser.close();
}
const mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1], mean = (v) => v.reduce((a, n) => a + n, 0) / v.length, of = (way) => loads.filter((l) => l.way === way), span = (v) => `${Math.min(...v).toFixed(2)} to ${Math.max(...v).toFixed(2)}`;
console.log(`${id}, ${quality}, ${ROUNDS} loads each way in turns, ${((Date.now() - t0) / 1000).toFixed(0)} s; page errors: ${errors.length ? errors.slice(0, 3).join(' | ') : 'none'}`);
for (const [i, p] of places.entries()) for (const way of NAMES) {
  const g = of(way).map((l) => l.places[i]);
  console.log(`  ${p.name}, ${way}: ${mid(g.map((x) => x.draws))} draws, ${mid(g.map((x) => x.ms)).toFixed(2)} ms a picture (loads ${span(g.map((x) => x.ms))})${REAL ? `; drawn by software ${mid(g.map((x) => x.real)).toFixed(0)} ms (${span(g.map((x) => x.real))})` : ''}`);
}
for (const [i, w] of walks.entries()) for (const way of NAMES) {
  // picture k of every load does the same work: the middle of the loads is what it costs
  const g = of(way).map((l) => l.walks[i].rows), F = g[0].map((_, k) => [0, 1, 2, 3].map((c) => mid(g.map((r) => r[k][c])))), top = (c) => [...F].map((f) => f[c]).sort((a, b) => b - a).slice(0, 3).map((v) => v.toFixed(2)).join(', ');
  console.log(`  ${w.name}, ${way}: ${F.length} pictures, ${mean(F.map((f) => f[2])).toFixed(1)} draws, ${mean(F.map((f) => f[0])).toFixed(2)} ms a picture, longest ${top(0)}; of it the trees' batches ${mean(F.map((f) => f[1])).toFixed(3)} ms, longest ${top(1)}; sent to the card at most ${(Math.max(...F.map((f) => f[3])) / 1000).toFixed(0)} kB in one`);
}
for (const way of NAMES) console.log(`  ${way}: ${mid(of(way).map((l) => l.batches))} batches of trees after the walk, ${(mid(of(way).map((l) => l.card)) / 1e6).toFixed(2)} MB of vertices, lists and copies on the card`);
writeFileSync(out, JSON.stringify({ map: id, quality, loads: loads.map((l) => ({ ...l, walks: l.walks.map((w) => ({ ...w, rows: w.rows.map((r) => r.map((v) => +v.toFixed(3))) })) })), errors }));
process.exit(errors.length ? 1 : 0);
