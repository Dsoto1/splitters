// shot.mjs <model.glb|-> <outdir> <preset>: the planted shield in a real offline match, from fixed cameras
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const [glb, out, g] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const jd = readFileSync(new URL('../river/jd-run.mjs', import.meta.url), 'utf8'); const fn = (n) => { const i = jd.indexOf('async function ' + n); return jd.slice(i, jd.indexOf('\n}\n', i) + 2); }; const F = Object.fromEntries(['pagePlace', 'pageSettle'].map((n) => [n, fn(n)]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
await ctx.addInitScript((g) => { for (const [k, v] of [['tiletrigger.graphics', g], ['tiletrigger.sim', 'main'], ['cs.mapVote', '0'], ['tiletrigger.frameCap', '0'], ['tiletrigger.renderScale', 'sharp'], ['tiletrigger.setup', '1']]) localStorage.setItem(k, v); }, g);
let served = 0; await ctx.route(/riot_shield_deployed.*\.glb/, (r) => { served++; return r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: readFileSync(glb) }); });
const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('pageerror', String(e).slice(0, 200)));
await page.goto(`http://127.0.0.1:4871/?test=1&seed=1&god=1&offline=${process.env.MAP ?? 'st_johns'}&gamemode=core.tdm&bots=3`, { timeout: 180000 });
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 500000, polling: 500 });
const sim = (f, arg) => page.evaluate(([s, x]) => window.__sim.eval(s, x), [f.toString(), arg]); const call = (n, arg) => page.evaluate(`(${F[n]})(${JSON.stringify(arg)})`);
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 500000, polling: 500 }).catch(() => console.log('warm-up not done'));
// One bot stays as the other fighter, still; the rest go.
const slot = await page.evaluate(() => window.__cs.slot);
const foe = await sim((m, _me, slot) => { let f = null; for (const c of m.slots) { if (!c || c.slot === slot) continue; if (f === null && c.alive) { f = c.slot; c.invulnerable = true; c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((i) => ({ ...i, forward: 0, right: 0, buttons: 0, yaw: c.__yaw ?? 0, pitch: 0 }))); } else Object.assign(c, { alive: false, respawnTick: 1e12 }); } return f; }, slot);
let P = JSON.parse(process.env.AT ?? '[-3,-14]'), H = +(process.env.YAW ?? 180) * Math.PI / 180;
const feet = await sim((m, _me, a) => { const h = m.physics.raycastWorld({ x: a[0], y: a[2], z: a[1] }, { x: 0, y: -1, z: 0 }, 60); return a[2] - (typeof h === 'number' ? h : h.dist) + 0.02; }, [P[0], P[1], 9]);
const at = (across, ahead, up = 0) => [P[0] + Math.sin(H) * ahead + Math.cos(H) * across, feet + up, P[1] + Math.cos(H) * ahead - Math.sin(H) * across];
await call('pagePlace', [0, { pos: at(0, 0), yaw: H, pitch: 0 }]); await sleep(1500);
const planted = await sim((m, _me, slot) => { const c = m.slots[slot]; m.give(c, 'core.pistol'); m.give(c, 'core.riot_shield'); c.raiseTicks = 0; const w = [...c.weapons.values()].find((w) => w.def.id === 'core.riot_shield'); return { has: !!w, ok: w ? m.plantShield(c, w) : null, covers: m.covers.map((v) => ({ ...v, bodies: undefined })) }; }, slot);
const cv = planted.covers[0]; H = cv.yaw; P = [cv.pos.x - Math.sin(H) * .8, cv.pos.z - Math.cos(H) * .8]; console.log(g, 'planted', JSON.stringify(planted)); await sleep(6000);
const info = await page.evaluate(() => { const v = window.__cs.view, s = v.scene; window.__shots = {}; const near = s.meshes.filter((m) => m.isEnabled() && m.isVisible && /cover/i.test(m.name + (m.parent?.name ?? '') + (m.parent?.parent?.name ?? '')));
  return { preset: v.atmosphere.quality, meshes: near.map((m) => { const b = m.getBoundingInfo().boundingBox; return [m.name, m.material?.name, m.getTotalIndices() / 3, b.extendSizeWorld.asArray().map((x) => +(2 * x).toFixed(3)), b.centerWorld.asArray().map((x) => +x.toFixed(2))]; }) }; });
console.log(JSON.stringify(info)); console.log('model asked for', served);
const views = [['x', 0, 0, 0, 0, 0], ['back', 0.5, -1.9, 0, 0.1, 1], ['back-side', -2.1, -1.1, 0, -.1, .95], ['front', 0.3, 3.2, 0, 0, .95], ['front-side', -2.1, 2.6, 0, 0, .95], ['edge', 2.5, .95, 0, 0, 1], ['foe-10m', 0.5, 11, 0, 0, 1], ['far-14m', 1, 15.5, 0, 0, 1]];
const bare = (on) => page.evaluate((on) => { const v = window.__cs.view; window.__st ??= document.head.appendChild(document.createElement('style')); window.__st.textContent = on ? 'body *{visibility:hidden!important} canvas{visibility:visible!important} #hud canvas{visibility:hidden!important}' : ''; window.__bare = on; window.__bo ??= v.scene.onBeforeCameraRenderObservable.add((cam) => { if (!window.__bare) return; const q = cam.globalPosition; for (const m of v.scene.meshes) { if (!m.isVisible || /cover/.test(m.name) || !m.getTotalVertices()) continue; const p = m.getAbsolutePosition(); if (m.isDescendantOf(cam) || (m.skeleton && Math.hypot(p.x - q.x, p.z - q.z) < 1)) { m.isVisible = false; (window.__hid ??= []).push(m); } } }); if (!on) { for (const m of window.__hid ?? []) m.isVisible = true; window.__hid = []; } }, on);
await call('pageSettle', false);
writeFileSync(`${out}/plain-${g}.png`, await page.screenshot());
await bare(true);
const aimAt = async (name, a, d, up, la, lu, ld = .8) => { const e = at(a, d), t = at(la, ld, lu), y = feet + up; await call('pagePlace', [0, { pos: [e[0], feet, e[2]], yaw: Math.atan2(t[0] - e[0], t[2] - e[2]), pitch: Math.atan2(t[1] - (feet + 1.6), Math.hypot(t[0] - e[0], t[2] - e[2])) }]); await sleep(1500); await call('pageSettle', false); await sleep(400); writeFileSync(`${out}/${name}-${g}.png`, await page.screenshot()); };
await bare(false); await call('pagePlace', [0, { pos: at(0, 0), yaw: H, pitch: -.12 }]); await sleep(2000); await call('pageSettle', false); await sleep(400); writeFileSync(`${out}/fp-${g}.png`, await page.screenshot()); await bare(true);
const pick = process.env.ONLY?.split(',');
for (const [n, a, d, , la, lu] of views.slice(1)) if (pick && !pick.includes(n)) continue; else if (Math.abs(d - .8) > .5 || Math.abs(a) > 1.5) await aimAt(n, a, d, 1.6, la, lu);
// The other fighter standing right behind it, seen from the front, and out of the way again.
await sim((m, _me, [f, p, yaw]) => { const c = m.slots[f]; c.__yaw = yaw; c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, grounded: true }; }, [foe, at(0, 0), H]); await sleep(2500);
await aimAt('someone-behind', .9, 3.4, 1.6, 0, 1); await aimAt('someone-behind-back', -1.7, -2.3, 1.6, 0, 1.1); 
// What planting costs: a further copy made while the file is at hand (the loaded shield is fetched ahead of the plant), and the file read anew.
const t = await page.evaluate(async () => { const M = window.__cs.view.models, s = window.__cs.view.scene, out = []; for (let i = 0; i < 9; i++) { const a = performance.now(); const m = await M.instantiate('guns/riot_shield_deployed.glb', 'probe' + i); const b = performance.now(); window.__cs.view.render(); const c = performance.now(); m.dispose(); window.__cs.view.render(); const d = performance.now(); out.push([b - a, c - b, d - c].map((x) => +x.toFixed(1))); } return out; }); console.log('copy ms / frame with it / frame after', JSON.stringify(t));
await browser.close();
