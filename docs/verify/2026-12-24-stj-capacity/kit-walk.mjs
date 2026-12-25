// A walk past the furniture, frame by frame, with our own kit's surfaces as nine materials and as one (KIT-ONE-MATERIAL, `?perfoff=kitone`): how long each picture takes,
// and what goes to the graphics card for the squares' index lists. Both ways in one page and in turns, on the same places at the same moments of the batches' own clock,
// so picture 700 of one round does what picture 700 of every other round does: the middle of the rounds is what the work costs, the rest is noise.
//   [ROUNDS=3] [STEP=0.117] [SLOW=4] node kit-walk.mjs <built client (VITE_TEST_HOOKS=1)> <low|medium|high> <out.json> <map id> "<name>=x,y,z;x,y,z…" …
// STEP is how far a picture is from the last (0.117 m: a sprint of 7 m/s at 60 pictures a second), SLOW a processor so many times slower (the browser's own brake).
// The browser's draw calls are empty (software drawing would hide everything else); its buffers are written for real. So: the page's own work on this processor, not a phone's.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, quality, out, id, ...paths] = process.argv.slice(2), ROUNDS = +(process.env.ROUNDS ?? 3), STEP = +(process.env.STEP ?? 0.117), SLOW = +(process.env.SLOW ?? 1);
const PORT = process.env.PORT ?? '5573', URL0 = `http://localhost:${PORT}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort', '--outDir', dist], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 100 && !(await fetch(URL0).then((r) => r.ok, () => false)); i++) await sleep(200);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update', '--js-flags=--expose-gc'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
await ctx.addInitScript((g) => {
  try { for (const [k, v] of Object.entries({ 'tiletrigger.graphics': g, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.renderScale': 'sharp', 'tiletrigger.sim': 'main' })) localStorage.setItem(k, v); } catch {}
  const G = WebGL2RenderingContext.prototype, up = (window.__up = { lists: 0, bytes: 0, vertices: 0 });
  window.__empty = false;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = G[f]; G[f] = function (...a) { if (!window.__empty) real.apply(this, a); }; }
  for (const f of ['bufferData', 'bufferSubData']) { const real = G[f]; G[f] = function (...a) { const d = f === 'bufferData' ? a[1] : a[2], n = typeof d === 'number' ? 0 : d?.byteLength ?? 0; if (a[0] === 34963) { up.lists++; up.bytes += n; } else if (a[0] === 34962) up.vertices += n; return real.apply(this, a); }; }
}, quality);
const page = await ctx.newPage(), errors = [], t0 = Date.now();
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${URL0}/?offline=${id}&test=1&god=1`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__cs.view.environment && window.__cs.view.propBatches?.live, null, { timeout: 400000 });
await sleep(4000);
await page.evaluate(() => {
  const view = window.__cs.view, scene = view.scene, engine = scene.getEngine(), pb = view.propBatches, own = window.__cs.slot, m = window.__match;
  const loops = [...engine._activeRenderLoops];
  engine.stopRenderLoop();
  for (const c of m.slots) if (c && c.slot !== own && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
  for (const [slot, a] of view.avatars ?? []) if (slot !== own) { a.root?.setEnabled(false); a.placeholder?.setEnabled(false); }
  scene.particlesEnabled = false;
  for (const x of scene.meshes) if (x.isEnabled(false) && (x.renderingGroupId === 1 || /^(gv_|sc_flame)/.test(x.name))) x.setEnabled(false);
  window.__empty = true;
  const W = (window.__walk = { clock: performance.now() + 1e6, t: 0, loops: loops.length }), real = pb.update.bind(pb);
  pb.update = (cam, _now, eyes) => { const t = performance.now(); real(cam, W.clock, eyes); W.t = performance.now() - t; };
  let drawn = 0;
  const calls = engine._drawCalls, add = calls.addCount.bind(calls);
  calls.addCount = (n, f) => { drawn += n; return add(n, f); };
  const kit = (x) => /_merged_\d+_kit_/.test(x.mesh.name);
  W.frame = (eye, yaw) => {
    W.clock += 1000 / 60.1; // (not a whole share of a fade: whether it ends in its 18th picture or its 19th must not hang on a rounding)
    view.setCamera(eye, yaw, 0, 1.35, 0);
    const up = window.__up; up.lists = up.bytes = up.vertices = 0;
    drawn = 0;
    engine.beginFrame();
    const t = performance.now();
    view.render();
    const all = performance.now() - t;
    engine.endFrame();
    return [W.t, all, up.lists, up.bytes, drawn];
  };
  W.way = (points, step) => {
    const list = [];
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b] = [points[i], points[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(d / step), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      for (let k = 0; k < n; k++) list.push([{ x: a[0] + ((b[0] - a[0]) * k) / n, y: a[1] + ((b[1] - a[1]) * k) / n, z: a[2] + ((b[2] - a[2]) * k) / n }, yaw]);
    }
    return list;
  };
  /** The squares made again as nine materials or as one, and what they then take: on the card (vertices, lists) and in the page (the full lists kept to make the next ones). */
  W.make = (one) => {
    pb.kitOne = one;
    // Everything placed again, as at the start of a match: no copy remembers the level it had where the last round ended.
    for (const g of pb.groups.values()) g.stale = true;
    pb.lastX = Infinity;
    const t = performance.now();
    pb.update(new view.camera.position.constructor(0, 5, 0));
    return performance.now() - t;
  };
  W.memory = () => [...pb.cells].map(([key, c]) => {
    const mine = c.meshes.filter(kit), g = (x) => x.mesh.geometry, bytes = (x) => Object.values(g(x)._vertexBuffers).reduce((n, b) => n + b.byteStride * g(x).getTotalVertices(), 0);
    return { key, meshes: mine.length, vertices: mine.reduce((n, x) => n + g(x).getTotalVertices(), 0), triangles: mine.reduce((n, x) => n + x.indices.length / 3, 0), shown: mine.reduce((n, x) => n + (x.mesh.isEnabled() ? x.mesh.getTotalIndices() / 3 : 0), 0), card: mine.reduce((n, x) => n + bytes(x), 0), list: mine.reduce((n, x) => n + (x.mesh.isEnabled() ? x.mesh.getTotalIndices() * 4 : 0), 0), page: mine.reduce((n, x) => n + x.indices.byteLength + x.ranges.byteLength, 0), kinds: [...new Set(mine.flatMap((x) => Object.keys(g(x)._vertexBuffers)))].join(' ') };
  }).filter((c) => c.meshes);
});
const cdp = await ctx.newCDPSession(page);
if (SLOW > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
const mid = (v) => [...v].sort((a, b) => a - b)[v.length >> 1], mean = (v) => v.reduce((a, n) => a + n, 0) / v.length, result = { map: id, quality, step: STEP, rounds: ROUNDS, slow: SLOW, walks: [], made: {}, memory: {} };
for (const p of paths) {
  const [name, line] = p.split('='), points = line.split(';').map((q) => q.split(',').map(Number)), rounds = { nine: [], one: [] };
  for (let r = 0; r < ROUNDS; r++) for (const way of r % 2 ? ['one', 'nine'] : ['nine', 'one']) {
    const got = await page.evaluate(async ({ points, step, one }) => {
      const W = window.__walk, way = W.way(points, step), scene = window.__cs.view.scene, wait = (ms) => new Promise((q) => setTimeout(q, ms));
      const made = W.make(one), t = performance.now();
      for (let i = 0; i < 40 || (!scene.isReady() && performance.now() - t < 30000); i++) { W.frame(...way[0]); await wait(i < 40 ? 5 : 50); }
      globalThis.gc?.();
      await wait(200);
      const rows = [];
      for (let i = 0; i < way.length; i++) { rows.push(W.frame(...way[i])); if (i % 60 === 59) await wait(0); }
      return { rows, made, memory: W.memory() };
    }, { points, step: STEP, one: way === 'one' });
    rounds[way].push(got.rows);
    (result.made[way] ??= []).push(+got.made.toFixed(1));
    result.memory[way] ??= got.memory;
  }
  const walk = { name, pictures: rounds.nine[0].length, metres: Math.round(rounds.nine[0].length * STEP) };
  for (const way of ['nine', 'one']) {
    const R = rounds[way], at = (i, k) => mid(R.map((rows) => rows[i][k])), F = R[0].map((_, i) => [0, 1, 2, 3, 4].map((k) => at(i, k)));
    const top = (k) => F.map((f, i) => [f[k], i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([v, i]) => [+v.toFixed(2), i, F[i][2], Math.round(F[i][3] / 1000)]);
    const set = F.filter((f) => f[2] > 0), other = F.filter((_, i) => R.some((rows) => rows[i][2] !== R[0][i][2] || rows[i][3] !== R[0][i][3])).length;
    walk[way] = { update: { mean: mean(F.map((f) => f[0])), longest: top(0) }, picture: { mean: mean(F.map((f) => f[1])), longest: top(1) }, lists: { pictures: set.length, set: F.reduce((n, f) => n + f[2], 0), kB: Math.round(F.reduce((n, f) => n + f[3], 0) / 1000), most: Math.round(Math.max(...F.map((f) => f[3])) / 1000) }, settingPictures: set.length ? mean(set.map((f) => f[1])) : 0, draws: mean(F.map((f) => f[4])), otherLists: other };
    walk[`${way}Frames`] = F.map((f) => f.map((v) => +v.toFixed(3)));
  }
  const F0 = walk.pictures;
  const show = (w) => `${w.draws.toFixed(1)} draws; a picture ${w.picture.mean.toFixed(2)} ms, the longest ${w.picture.longest.slice(0, 3).map((x) => `${x[0]} (picture ${x[1]}, ${x[2]} lists, ${x[3]} kB)`).join(', ')}; of it the batches ${w.update.mean.toFixed(3)} ms, longest ${w.update.longest[0][0]}; ${w.lists.set} lists in ${w.lists.pictures} pictures, ${w.lists.kB} kB, at most ${w.lists.most} kB in one; the pictures that set any ${w.settingPictures.toFixed(2)} ms${w.otherLists ? ` (in ${w.otherLists} of the ${F0} pictures the rounds didn't set the same lists: the middle one is taken)` : ''}`;
  console.log(`${id}, ${quality}, ${name}: ${walk.pictures} pictures, ${walk.metres} m, ${ROUNDS} rounds each way${SLOW > 1 ? `, processor slowed ${SLOW} times` : ''}\n  nine: ${show(walk.nine)}\n  one:  ${show(walk.one)}`);
  result.walks.push(walk);
}
for (const way of ['nine', 'one']) {
  const m = result.memory[way], sum = (k) => m.reduce((n, c) => n + c[k], 0), full = [...m].sort((a, b) => b.vertices - a.vertices)[0], mb = (n) => (n / 1e6).toFixed(2);
  console.log(`  ${way}: ${m.length} squares, ${sum('meshes')} meshes, ${sum('vertices')} vertices; on the card ${mb(sum('card'))} MB of vertices and ${mb(sum('list'))} MB of lists, in the page ${mb(sum('page'))} MB; the fullest (${full.key}): ${full.meshes} meshes, ${full.vertices} vertices, ${mb(full.card)} + ${mb(full.list)} MB, in the page ${mb(full.page)} MB [${full.kinds}]; all squares made in ${mid(result.made[way])} ms`);
}
result.errors = errors;
writeFileSync(out, JSON.stringify(result));
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s; page errors: ${errors.length ? errors.slice(0, 3).join(' | ') : 'none'}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
