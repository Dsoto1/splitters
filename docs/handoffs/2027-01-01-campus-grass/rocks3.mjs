// shot.mjs <map> <out> <preset> <seats> x <tag> <views.json>: one page; the same views with each tuft size and edge, the clock frozen (env TOD, VARS, ROUNDS, TIME)
// run.mjs <map.json> <out> <high|low> <seats> <cost|fighter> : counts, or fighters before a wall and before leaves. One call is one page load.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { installFrameClock } from '../play/e2e/frameClock.mjs'; import { createRequire } from 'node:module';
// two.mjs: two fighters stand in each view
const { chromium } = createRequire(import.meta.url)('playwright'); const [file, out, g, seats, part, tag, looksArg, only] = process.argv.slice(2); const SEATS = +seats; mkdirSync(out, { recursive: true });
const jd = readFileSync(new URL('../river/jd-run.mjs', import.meta.url), 'utf8'); const fn = (n) => { const i = jd.indexOf('async function ' + n); return jd.slice(i, jd.indexOf('\n}\n', i) + 2); }; const F = Object.fromEntries(['pagePlace', 'pageSettle', 'pageDraws', 'pageCost'].map((n) => [n, fn(n)]));
const D0 = JSON.parse(readFileSync(file, 'utf8')); if (process.env.TOD) D0.timeOfDay = +process.env.TOD; const text = JSON.stringify(D0); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript((g) => { for (const [k, v] of [['tiletrigger.graphics', g], ['tiletrigger.sim', 'main'], ['cs.mapVote', '0'], ['tiletrigger.frameCap', '0'], ['tiletrigger.renderScale', 'sharp'], ['tiletrigger.setup', '1']]) localStorage.setItem(k, v); }, g);
await ctx.route(/\/maps\/st_johns\.json/, async (r) => { const res = await r.fetch(); return /javascript/.test(res.headers()['content-type'] ?? '') ? r.fulfill({ response: res, body: `export default ${text};` }) : r.fulfill({ response: res, body: text }); });
await ctx.addInitScript(() => { window.__rnow = performance.now.bind(performance); }); await ctx.addInitScript(installFrameClock); if (process.env.SCALE) await ctx.route(/\/src\/groundGrass\.ts/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace(/LAWN_SCALE = 2\.2/, 'LAWN_SCALE = ' + process.env.SCALE) }); }); const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:4871/?test=1&seed=1&god=1&offline=st_johns&gamemode=core.tdm&bots=3&seats=${SEATS}`, { timeout: 180000 });
await page.waitForFunction((n) => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && (n < 2 || window.__couch?.seats?.[0]?.seat?.local?.alive), SEATS, { timeout: 500000, polling: 500 });
const sim = (f, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [f.toString(), arg]); const call = (n, arg) => page.evaluate(`(${F[n]})(${JSON.stringify(arg)})`);
const keep = await page.evaluate(() => [window.__cs.slot, ...(window.__couch?.seats ?? []).map((s) => s.seat.slot)]);
for (let i = 0; i < 20; i++) { if (await sim((m, _me, keep) => m.slots.some((c) => c && !keep.includes(c.slot) && c.alive) && m.slots.filter((c) => c && !keep.includes(c.slot) && c.alive).length > 1, keep)) break; await sleep(1000); }
const f = await sim((m, _me, [keep, want]) => { const F = []; for (const c of m.slots) { if (!c) continue; if (keep.includes(c.slot)) { c.invulnerable = true; continue; } if (want && F.length < 2 && c.alive) { F.push(c.slot); c.invulnerable = true; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0, yaw: c.queue.yaw ?? 0, pitch: 0 }))); } else Object.assign(c, { alive: false, respawnTick: 1e12 }); } return F; }, [keep, part === 'fighter']);
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 500000, polling: 500 }).catch(() => console.log('warm-up not done'));
await page.evaluate((f) => { window.__fighter = f; }, f);
await page.evaluate(() => { const v = window.__cs.view; v.scene.onBeforeRenderObservable.add(() => { const avs = (window.__fighter ?? []).map((f) => v.avatars?.get?.(f)).filter(Boolean), own = new Set(avs.flatMap((av) => av.root.getChildMeshes(false))); for (const m of v.scene.meshes) if (m.skeleton && m.isVisible && !own.has(m)) m.isVisible = false; for (const av of avs) for (const n of [av.tag?.node, av.rankHalo, av.aura, av.crown]) n?.setEnabled?.(false); for (const c of v.scene.cameras) for (const m of c.getChildMeshes(false)) if (m.isVisible) m.isVisible = false; }); });
const EYE = 1.6; const aim = (pos, look) => { const dx = look[0] - pos[0], dy = look[1] - (pos[1] + EYE), dz = look[2] - pos[2]; return { pos, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
await page.evaluate((f) => { window.__fighter = f; }, f); console.log('fighters', JSON.stringify(f));
await sim((m, _me, f) => { f.forEach((s, i) => { const c = m.slots[s], look = ['core.commando', 'core.operative'][i]; m.swapLook ? m.swapLook(c, look) : (c.look = look); c.ownLook = look; }); return 1; }, f); await sleep(20000);


const VARS = { none: [.001, .001, .001, .001, 1], orig: [1, 1, 1, 1, 0], now: [.7, .6, .85, .95, 0], edge: [.7, .6, .85, .95, 1], s1: [.8, .75, .9, .97, 1], s2: [.9, .87, .95, 1, 1], ...(JSON.parse(process.env.MORE ?? '{}')) }; const names = (process.env.VARS ?? 'orig,now,edge,s1,s2').split(',');
const grow = (v) => page.evaluate(async (v) => { const V = window.__cs.view, f = V.foliage, G = await import('/src/groundGrass.ts'); window.__p0 ??= f.placed; window.__land ??= f.land; Object.assign(G.TUFTS.grass, { wide: v[0], high: v[1] }); Object.assign(G.TUFTS.tall, { wide: v[2], high: v[3] }); f.land = v[4] ? window.__land : null; f.placed = null; const p = window.__p0; await f.grow(p.t, p.boxes, p.seed, V.liquids.filter((l) => l.liquid === 'water' || l.liquid === 'swamp'), window.__paths); let n = 0; for (const c of f.chunks) for (const l of c.src.values()) n += l.length / 16; return [n, !!window.__land]; }, v);
await page.evaluate((p) => { window.__paths = p; }, D0.paths ?? []); const out2 = {};
console.log('preset', await page.evaluate(() => window.__cs.view.atmosphere.quality));

await sleep(3000);
// The match as it is, then another preset chosen in the middle of it and everything grown again, and back.
const state = () => page.evaluate(() => { const f = window.__cs.view.foliage, o = { plants: 0, past: 0, draws: f.sectors.length, drawnMeshes: 0, copies: 0, sum: 0 }; for (const c of f.chunks) for (const l of c.src.values()) for (let i = 0; i < l.length; i += 16) { o.plants++; if (Math.abs(l[i + 12]) > 200 || Math.abs(l[i + 14]) > 150) o.past++; o.sum += l[i] * 3 + l[i + 5] * 7 + l[i + 12] + l[i + 14] * 5; } const own = new Set(f.sectors.map((x) => x.mesh)); const names = new Set(f.bases.map((b) => b.name)); o.drawnMeshes = own.size; o.copies = window.__cs.view.scene.meshes.filter((m) => m.hasThinInstances && !own.has(m) && [...names].some((n) => m.name.startsWith(n + '_'))).length; o.sum = Math.round(o.sum); return o; });
console.log('as started', g, JSON.stringify(await state()));
for (const q of g === 'low' ? ['medium', 'low'] : ['low', g]) { await page.evaluate(async (q) => { const V = window.__cs.view, f = V.foliage; (await import('/src/game/graphicsSettings.ts')).saveGraphicsQuality(q); const p = f.placed; f.placed = null; await f.grow(p.t, p.boxes, p.seed, V.liquids.filter((l) => l.liquid === 'water' || l.liquid === 'swamp'), window.__paths); }, q); console.log('chosen', q, JSON.stringify(await state())); }
if (g === 'high') {
await page.evaluate(() => window.__frameClock.freeze()); 
const strip = {}; for (const [n, v] of [['before', [.7, .6, .85, .95, 0]], ['after', [.9, .87, .95, 1, 1]]]) { await grow(v); strip[n] = await page.evaluate(() => { const o = {}; for (const c of window.__cs.view.foliage.chunks) for (const l of c.src.values()) for (let i = 0; i < l.length; i += 16) { const d = Math.max(Math.abs(l[i + 12]) - 200, Math.abs(l[i + 14]) - 150); const q = d < -14 ? 'rest' : Math.floor(d / 2) * 2; o[q] = (o[q] ?? 0) + 1; } return o; }); } console.log('bands', JSON.stringify(strip));
console.log(JSON.stringify(await page.evaluate(async () => {
  const V = window.__cs.view, f = V.foliage, F = await import('/src/foliage.ts'), R = window.__cs.view.scene, Ray = R.activeCamera.getForwardRay(1).constructor, V3 = R.activeCamera.position.constructor;
  const t = window.__p0.t, hx = 0, moved = new Map(f.chunks.map((c, i) => [i, c.src]));
  const X = 200, Z = 150, pts = []; for (const [k, b] of moved) for (const l of b.values()) for (let i = 0; i < l.length; i += 16) if (Math.abs(l[i + 12]) > X || Math.abs(l[i + 14]) > Z) pts.push([l[i + 12], l[i + 13], l[i + 14]]);
  for (const m of R.meshes) if (m.hasThinInstances) m.thinInstanceEnablePicking = true;
  const own = new Set(f.chunks.flatMap((c) => c.meshes ?? [])), ok = (m) => m.isEnabled() && !own.has(m) && !/sky|cloud|fog|foliage|env\.grass|tuft|daisy|flower/i.test(m.name);
  const look = (list) => { const hits = {}, bad = []; for (const p of list) { const top = {}; for (const q of R.multiPickWithRay(new Ray(new V3(p[0], p[1] + 40, p[2]), new V3(0, -1, 0), 80), ok) ?? []) { const y = q.pickedPoint.y - p[1], n = q.pickedMesh.name; (top[n] ??= []).push(y); } for (const [n, ys] of Object.entries(top)) { hits[n] = (hits[n] ?? 0) + 1; if (ys.some((y) => y > 0.12 && y < 1.5)) bad.push([n, +p[0].toFixed(1), +p[2].toFixed(1), +Math.min(...ys.filter((y) => y > 0.12)).toFixed(2)]); } } return { n: list.length, hits, bad: bad.length, some: bad.slice(0, 60) }; };
  const ctl = []; for (let x = -238; x <= 238; x += 7) for (let z = -188; z <= 188; z += 7) if (Math.abs(x) > 212 || Math.abs(z) > 162) { const y = window.__land(x, z); if (y !== null) ctl.push([x, y, z]); }
  return { control: look(ctl), moved: look(pts) };
}))); 

}
await browser.close(); process.exit(0);
