// Is the picture the same with our own kit's surfaces as nine materials and as one (KIT-ONE-MATERIAL, `?perfoff=kitone`)? In one page, the game's loop stopped and the clock held:
// at each place the picture with nine, with one, and with nine again (what differs by itself), compared point by point; then a break, a round's reset and a lost graphics context.
//   [SEATS=2] [SHOTS=<folder>] [SCALE=2] [ONLY='name;name'] node kit-same.mjs <built client (VITE_TEST_HOOKS=1)> <low|medium|high> <out.json> <map id>@<views.json>
// SEATS=2: two views, the second one looking from the place after. SHOTS keeps the pictures (nine and one). Software drawing: true for what is drawn, not for how long it takes.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const REPO = fileURLToPath(new URL('../../..', import.meta.url));
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');
const [dist, quality, out, arg] = process.argv.slice(2), [id, file] = arg.split('@'), SEATS = +(process.env.SEATS ?? 1), SHOTS = process.env.SHOTS;
const PORT = process.env.PORT ?? '5574', URL0 = `http://localhost:${PORT}`, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', PORT, '--strictPort', '--outDir', dist], { cwd: `${REPO}/packages/client`, stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let i = 0; i < 100 && !(await fetch(URL0).then((r) => r.ok, () => false)); i++) await sleep(200);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-component-update'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: +(process.env.SCALE ?? 1) });
await ctx.addInitScript((g) => {
  try { for (const [k, v] of Object.entries({ 'tiletrigger.graphics': g, 'cs.mapVote': '0', 'tiletrigger.frameCap': '0', 'tiletrigger.renderScale': 'sharp', 'tiletrigger.sim': 'main' })) localStorage.setItem(k, v); } catch {}
  window.__empty = false;
  const realNow = performance.now.bind(performance);
  window.__held = null;
  window.__now = realNow;
  performance.now = () => window.__held ?? realNow();
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.__empty) real.apply(this, a); }; }
}, quality);
const page = await ctx.newPage(), errors = [], t0 = Date.now();
page.on('pageerror', (e) => errors.push(e.message));
// (Deathmatch everywhere, so that every map begins the same way. Not every map has surroundings of its own, Runway Nine has none: nothing to wait for.)
await page.goto(`${URL0}/?offline=${id}&gamemode=core.deathmatch&test=1&god=1${SEATS > 1 ? `&seats=${SEATS}` : ''}`, { waitUntil: 'commit', timeout: 120000 });
await page.waitForFunction(() => window.__match && window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__cs.view.propBatches?.live, null, { timeout: 400000 });
await sleep(4000);
await page.evaluate(() => {
  const view = window.__cs.view, scene = view.scene, engine = scene.getEngine(), pb = view.propBatches, own = window.__cs.slot, m = window.__match;
  const S = (window.__same = {});
  let base = 0;
  const still = () => {
    for (const c of m.slots) if (c && c.slot !== own && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
    for (const [, a] of view.avatars ?? []) { a.root?.setEnabled(false); a.placeholder?.setEnabled(false); }
    for (const x of scene.meshes) if (x.isEnabled(false) && (x.renderingGroupId === 1 || /^(gv_|sc_flame)/.test(x.name))) x.setEnabled(false);
  };
  S.stop = () => {
    engine.stopRenderLoop();
    still();
    scene.particlesEnabled = false;
    window.__held = base ||= window.__now(); // (no leap ahead: the match would take it for a lost connection and end)
    for (const e of [view.eye, ...(view.seatEyes ?? [])]) if (e) e.enabled = false; // (no eye adapting: the brightness of the open everywhere)
    if (view.environment?.materials?.wind) Object.defineProperty(view.environment.materials.wind, 'time', { get: () => 0, set: () => {} });
  };
  S.look = (v) => {
    const at = (q) => { const [dx, dy, dz] = q.target.map((t, k) => t - q.eye[k]); return [{ x: q.eye[0], y: q.eye[1], z: q.eye[2] }, Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz)), q.fov ?? 1.35, 0]; };
    if (view.seats.length < 2) return view.setCamera(...at(v[0]));
    view.seats.forEach((s, i) => { const [e, yaw, pitch] = at(v[i % v.length]); s.camera.position.set(e.x, e.y, e.z); s.camera.rotation.set(-pitch, yaw, 0); s.camera.computeWorldMatrix(true); });
  };
  S.frame = (v) => { window.__held += 1000 / 60.1; S.look(v); engine.beginFrame(); view.render(); engine.endFrame(); };
  S.make = (one) => { pb.kitOne = one; for (const g of pb.groups.values()) g.stale = true; pb.lastX = Infinity; };
  S.settle = async (v) => {
    window.__empty = true;
    const t = window.__now();
    for (let i = 0; i < 400 && window.__now() - t < 60000 && !(i > 20 && scene.isReady()); i++) { S.frame(v); await new Promise((r) => setTimeout(r, 5)); }
    // From here the same moments for every picture (the last fade of a level ends 300 ms after it began).
    window.__held = base;
    // (The clock goes back here. A smoke's haze counts from its last picture and would come up by a time that runs backwards.)
    for (const q of view.seats) { q.smokeFogAt = base; q.smokeFog = 0; }
    pb.lastX = Infinity;
    for (let i = 0; i < 45; i++) { S.frame(v); await new Promise((r) => setTimeout(r, 1)); }
    window.__empty = false;
  };
  let drawn = 0;
  const calls = engine._drawCalls, add = calls.addCount.bind(calls);
  calls.addCount = (n, f) => { drawn += n; return add(n, f); };
  S.kit = () => [...pb.cells.values()].flatMap((c) => c.meshes).filter((x) => /_merged_\d+_kit_/.test(x.mesh.name));
  const canvas = engine.getRenderingCanvas(), flat = document.createElement('canvas');
  S.take = async (v, keep) => {
    await S.settle(v);
    S.frame(v);
    drawn = 0;
    S.frame(v);
    const draws = drawn;
    if (!draws || scene.isDisposed || pb.disposed) throw new Error('nothing was drawn: this picture proves nothing');
    flat.width = canvas.width; flat.height = canvas.height;
    const g = flat.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0);
    S.shots ??= {};
    S.shots[keep] = g.getImageData(0, 0, flat.width, flat.height).data;
    const air = `fog ${scene.fogMode} ${scene.fogDensity.toFixed(5)}, exposure ${scene.imageProcessingConfiguration.exposure.toFixed(3)}, sky light ${(view.hemi?.intensity ?? 0).toFixed(3)}`;
    return { meshes: S.kit().length, draws, air, png: flat.toDataURL('image/png') };
  };
  /** How far two pictures are apart: points with a channel more than 2 of 255 off, the largest step, the mean. */
  S.apart = (a, b, still) => {
    const [p, q] = [S.shots[a], S.shots[b]], r = still ? S.shots[still] : null; // (`still`: only the points that are the same in `a` and this one)
    let far = 0, most = 0, sum = 0, any = 0;
    for (let i = 0; i < p.length; i += 4) { if (r && (p[i] !== r[i] || p[i + 1] !== r[i + 1] || p[i + 2] !== r[i + 2])) continue; const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); if (d) any++; if (d > 2) far++; if (d > most) most = d; sum += d; }
    return { points: p.length / 4, any, far, most, mean: +(sum / (p.length / 4)).toFixed(4) };
  };
});
const views = JSON.parse(readFileSync(file, 'utf8')).filter((v) => !process.env.ONLY || process.env.ONLY.split(';').includes(v.name)), rows = [], after = {};
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const save = (name, png) => SHOTS && writeFileSync(`${SHOTS}/${id}-${quality}${SEATS > 1 ? `-${SEATS}views` : ''}-${name.replace(/[^a-z0-9]+/gi, '_')}.png`, Buffer.from(png.split(',')[1], 'base64'));
await page.evaluate(() => window.__same.stop());
// (One picture thrown away first: the match's first moments are still in it.)
const free = await page.evaluate(() => { const sc = window.__cs.view.scene; return `fog ${sc.fogMode} ${sc.fogDensity.toFixed(5)}, exposure ${sc.imageProcessingConfiguration.exposure.toFixed(3)}, sky light ${(window.__cs.view.hemi?.intensity ?? 0).toFixed(3)}`; });
await page.evaluate((v) => { window.__same.make(true); return window.__same.take([v], 'thrown away').then(() => 0); }, views[0]);
console.log(`the game's own air as it ran: ${free}`);
const say = (d) => `${d.any} of ${d.points} points differ at all, ${d.far} by more than 2 of 255, the largest step ${d.most}`;
for (const [i, v] of views.entries()) {
  const look = SEATS > 1 ? Array.from({ length: SEATS }, (_, k) => views[(i + k) % views.length]) : [v], got = {};
  // (The first of the four thrown away: pieces far off still hold the level of detail they had from the place before.)
  for (const [name, one] of [['before', true], ['nine', false], ['one', true], ['again', false]]) {
    got[name] = await page.evaluate(async ({ look, one, name }) => { window.__same.make(one); return window.__same.take(look, name); }, { look, one, name });
    if (name === 'nine' || name === 'one') save(`${v.name}-${name}`, got[name].png);
  }
  if (got.nine.air !== got.one.air || got.nine.air !== got.again.air) console.log(`${v.name}: the air isn't the same: ${got.nine.air} | ${got.one.air} | ${got.again.air}`);
  if (!got.nine.meshes || !got.one.meshes) throw new Error(`${v.name}: no kit meshes: nothing to compare`);
  const d = await page.evaluate(() => ({ change: window.__same.apart('nine', 'one', 'again'), itself: window.__same.apart('nine', 'again') }));
  rows.push({ name: v.name, meshes: [got.nine.meshes, got.one.meshes], draws: [got.nine.draws, got.one.draws], ...d });
  console.log(`${v.name} (${got.nine.air}): ${got.nine.draws} draws -> ${got.one.draws} (kit meshes on the map ${got.nine.meshes} -> ${got.one.meshes}); nine to one: ${say(d.change)}; ${d.itself.any ? `left out, moving by itself between nine and nine again: ${d.itself.any} points` : 'nine and nine again: the same to the point'}`);
}
const mid = (k) => (rows.reduce((n, r) => n + r.draws[k], 0) / rows.length).toFixed(1);
console.log(`${id}, ${quality}${SEATS > 1 ? `, ${SEATS} views` : ''}, ${rows.length} places: ${mid(0)} draws -> ${mid(1)}, more than before at ${rows.filter((r) => r.draws[1] > r.draws[0]).length}`);
/** What must hold afterwards too, at the first place that shows furniture which can break. */
const spot = await page.evaluate((views) => {
  const S = window.__same, view = window.__cs.view, pb = view.propBatches, copies = [...pb.byRoot.values()].map((x) => x.copy).filter((c) => c.merged && c.breakable && /^kit\//.test(c.group.model.path));
  for (const v of views) {
    const [dx, dy, dz] = v.target.map((t, k) => t - v.eye[k]), n = Math.hypot(dx, dy, dz);
    const near = copies.filter((c) => { const [x, y, z] = [c.x - v.eye[0], c.y - v.eye[1], c.z - v.eye[2]], d = Math.hypot(x, y, z); return d < 14 && (x * dx + y * dy + z * dz) / (d * n) > 0.8; });
    if (near.length >= 2) { S.roots = near.map((c) => c.root); return { name: v.name, pieces: near.length, of: copies.length }; }
  }
  return null;
}, views);
if (spot) {
  const v = views.find((x) => x.name === spot.name), look = SEATS > 1 ? [v, v] : [v];
  const run = (one) => page.evaluate(async ({ look, one }) => {
    const S = window.__same, view = window.__cs.view, pb = view.propBatches, key = one ? 'one' : 'nine', stand = (on) => { for (const r of S.roots) { r.setEnabled(on); pb.shown(r); } };
    S.make(one);
    const pngs = {};
    pngs.whole = (await S.take(look, `${key} whole`)).png;
    stand(false);
    pngs.broken = (await S.take(look, `${key} broken`)).png;
    stand(true);
    pngs.back = (await S.take(look, `${key} back`)).png;
    return { pngs, stats: pb.stats() };
  }, { look, one });
  const nine = await run(false), one = await run(true);
  for (const k of ['whole', 'broken', 'back']) { save(`${spot.name}-${k}-nine`, nine.pngs[k]); save(`${spot.name}-${k}-one`, one.pngs[k]); }
  after.broken = { spot, ...(await page.evaluate(() => { const S = window.__same; return { gone: S.apart('one whole', 'one broken'), change: S.apart('nine broken', 'one broken'), back: S.apart('one whole', 'one back') }; })) };
  console.log(`${spot.name}, ${spot.pieces} pieces broken: with one, they are gone (${after.broken.gone.far} points change); nine to one, broken: ${say(after.broken.change)}; back the next round against before: ${say(after.broken.back)}`);
  // The graphics context lost and back, the game's own way (its loop runs again meanwhile).
  after.lost = await page.evaluate(async ({ look }) => {
    const S = window.__same, view = window.__cs.view, engine = view.scene.getEngine(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f, ms) => { const t = window.__now(); while (!f() && window.__now() - t < ms) await wait(50); return f(); };
    S.make(true);
    const png0 = (await S.take(look, 'before loss')).png, mats = new Set(S.kit().map((x) => x.mesh.material));
    const ext = engine._gl.getExtension('WEBGL_lose_context');
    ext.loseContext();
    const went = await until(() => engine._contextWasLost, 10000);
    ext.restoreContext();
    const back = await until(() => !engine._contextWasLost, 20000);
    S.frame(look);
    const drawn = await until(() => { S.frame(look); view.checkRebuilt(); return !view.contextState().restoring; }, 60000); // (the match's own frame asks that every tenth picture; it stands here)
    S.stop();
    await S.take(look, 'after loss, thrown away');
    const png1 = (await S.take(look, 'after loss')).png;
    const meshes = S.kit().length, sameMaterial = S.kit().every((x) => mats.has(x.mesh.material));
    // (Against nine materials after the loss, which read no table: what the map's own weather did meanwhile is in both.)
    S.make(false);
    await S.take(look, 'nine after loss');
    return { went, back, drawn, meshes, sameMaterial, change: S.apart('before loss', 'after loss'), nine: S.apart('nine after loss', 'after loss'), png0, png1 };
  }, { look });
  save(`${spot.name}-lost-before`, after.lost.png0); save(`${spot.name}-lost-after`, after.lost.png1);
  delete after.lost.png0; delete after.lost.png1;
  console.log(`a lost graphics context (lost ${after.lost.went}, back ${after.lost.back}, drawn again ${after.lost.drawn}): ${after.lost.meshes} meshes, the same material ${after.lost.sameMaterial}; nine to one, both after it: ${say(after.lost.nine)}; one before to one after: ${say(after.lost.change)}`);
} else console.log('no furniture that can break stands before any of these places');
writeFileSync(out, JSON.stringify({ map: id, quality, seats: SEATS, rows, after, errors }));
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s; page errors: ${errors.length ? errors.slice(0, 3).join(' | ') : 'none'}`);
await browser.close();
process.exit(errors.length ? 1 : 0);
