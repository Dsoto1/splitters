// By hand, not for main: BZ_DIST BZ_OUT(prefix) BZ_JOBS="map:time:quality,…" BZ_VIEWS=file (made if a map is missing: run the after build first)
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const PORT = process.env.BZ_PORT ?? '4897', CLIENT = `http://127.0.0.1:${PORT}`, OUT = process.env.BZ_OUT, VF = process.env.BZ_VIEWS;
if (await fetch(CLIENT).then(() => true, () => false)) { console.error('port taken'); process.exit(2); }
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', process.env.BZ_DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
const frames = (page, n) => page.evaluate((n) => new Promise((res) => { const sc = window.__cs.view.scene; let k = 0; const o = sc.onAfterRenderObservable.add(() => { if (++k >= n) { sc.onAfterRenderObservable.remove(o); res(); } }); }), n);
const pickViews = () => {
  const scene = window.__cs.view.scene, V = scene.activeCamera.position.constructor;
  let bd = null; const seenO = new Set(); const hunt = (o, d) => { if (bd || !o || typeof o !== 'object' || d > 3 || seenO.has(o)) return; seenO.add(o); if (o.scatters && o.profile) { bd = o; return; } for (const k of Object.keys(o)) { if (k === 'scene' || k.startsWith('_')) continue; let v; try { v = o[k]; } catch { continue; } hunt(v, d + 1); } };
  hunt(window.__cs.view, 0); hunt(window.__cs, 0); if (!bd) throw new Error('no backdrop');
  const rocks = [];
  for (const s of bd.scatters) for (const g of s.env?.groups ?? []) if (/rock\.|deadwood/.test(g.file)) for (const c of g.copies) { const m = c.matrix.m ?? c.matrix; const sc = Math.hypot(m[0], m[1], m[2]); const kind = /rock\.(\w+)|deadwood/.exec(g.file)[1] ?? 'log'; const h = { boulder_round: 1.4, boulder_angular: 1.5, outcrop: 2.4, slab: 0.4, boulder_shard: 1.85, sandstone: 1.2, sandstone_spires: 7.9, pebbles: 0.3 }[kind] ?? 0.6; const w = { outcrop: 4, slab: 3.6, sandstone_spires: 9, boulder_shard: 1.2, pebbles: 1.1 }[kind] ?? 2; rocks.push({ x: c.x, y: c.y + 0.6 * h * sc, z: c.z, h: h * sc, w: w * sc, kind, look: g.file }); }
  const solid = scene.meshes.filter((m) => m.isEnabled() && m.isVisible && m.getTotalVertices() && !/^(backdrop_(?!ground)|sky|cloud|weather|fx_|player|actor|border_glow)/.test(m.name)); for (const m of solid) m.computeWorldMatrix(true);
  const Ray = scene.createPickingRay(0, 0, null, scene.activeCamera).constructor;
  const sees = (e, r) => { const d = new V(r.x - e.x, r.y - e.y, r.z - e.z), len = d.length(); d.normalize(); const hit = scene.pickWithRay(new Ray(new V(e.x, e.y, e.z), d, len - Math.max(r.w, r.h) * 0.6), (m) => solid.includes(m), true); return !hit?.hit; };
  let eyes = window.__match.map.entities.filter((e) => ['spawn', 'flag', 'objective'].includes(e.kind)).map((e) => ({ x: e.position[0], y: e.position[1] + 1.7, z: e.position[2] }));
  const step = Math.max(1, Math.ceil(eyes.length / 30)); eyes = eyes.filter((_, i) => i % step === 0);
  const cands = []; const close = {};
  for (const e of eyes) {
    const near = rocks.map((r) => { const d = Math.hypot(r.x - e.x, r.z - e.z); return { r, d, yaw: Math.atan2(r.x - e.x, r.z - e.z), area: (r.w * r.h) / (d * d) }; }).sort((a, b) => b.area - a.area).slice(0, 45);
    for (const n of near) { n.see = sees(e, n.r); if (n.see) { const k = n.r.look; if (!close[k] || close[k].area < n.area) close[k] = { ...e, yaw: n.yaw, pitch: Math.atan2(n.r.y - e.y, n.d), fov: Math.min(1.1, Math.max(0.12, (2.6 * Math.max(n.r.h, n.r.w * 0.6)) / n.d)), area: n.area, d: n.d, h: n.r.h }; } }
    for (let k = 0; k < 24; k++) { const yaw = (k * Math.PI) / 12; let score = 0; for (const n of near) if (n.see && Math.abs(Math.atan2(Math.sin(n.yaw - yaw), Math.cos(n.yaw - yaw))) < 0.75) score += Math.min(n.area, 0.08); cands.push({ ...e, yaw, pitch: 0.03, fov: 1.1, score }); }
  }
  cands.sort((a, b) => b.score - a.score); const a = cands[0]; const b = cands.find((c) => Math.hypot(c.x - a.x, c.z - a.z) > 25 || Math.abs(Math.atan2(Math.sin(c.yaw - a.yaw), Math.cos(c.yaw - a.yaw))) > 1.5);
  if (!rocks.length) throw new Error("no rocks: run the after build first"); return { rocks: rocks.length, a, b, close };
};
const cost = () => { const sc = window.__cs.view.scene, en = sc.getEngine(), c = en._drawCalls; c.fetchNewFrame(); sc.render(); c.addCount(0, true); const act = sc.getActiveMeshes(); let tris = 0, belt = 0, beltTris = 0;
  for (let i = 0; i < act.length; i++) { const m = act.data[i]; const lod = m.isAnInstance ? m.getLOD(sc.activeCamera) : m; if (!lod) continue; const t = ((m.thinInstanceCount || 1) * (lod.getTotalIndices?.() ?? 0)) / 3; tris += t; let bd = false; for (let n = m; n; n = n.parent) if (/^backdrop_/.test(n.name ?? '')) bd = true; if (bd) { belt++; beltTris += t; } }
  let tex = 0, geo = 0; const seen = new Set(); for (const t of en.getLoadedTexturesCache()) { const px = (t.width || 0) * (t.height || 0) * (t.depth || 1) * (t.isCube ? 6 : 1); tex += px * (/KHR|ktx|basis/i.test(String(t.url)) || t.format > 30000 ? 1 : 4) * (t.generateMipMaps ? 4 / 3 : 1); }
  for (const m of sc.meshes) { const g = m.geometry; if (!g || seen.has(g)) continue; seen.add(g); for (const b of Object.values(g._vertexBuffers ?? {})) { const buf = b._buffer ?? b; if (seen.has(buf)) continue; seen.add(buf); geo += buf._data?.byteLength ?? (buf._data?.length ?? 0) * 4 ?? 0; } geo += (g._indices?.length ?? 0) * 2; }
  return { draws: c.current, active: act.length, tris: Math.round(tris), backdropMeshes: belt, backdropTris: Math.round(beltTris), texMB: +(tex / 1048576).toFixed(1), geoMB: +(geo / 1048576).toFixed(2), textures: en.getLoadedTexturesCache().length }; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
for (const job of process.env.BZ_JOBS.split(',')) {
  const [MAP, time, quality, split] = job.split(':'); const t0 = Date.now();
  const ctx = await browser.newContext({ viewport: { width: 320, height: 180 } });
  try {
    await ctx.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, quality);
    if (time === 'night') await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (r) => { const m = JSON.parse(readFileSync(new URL(`../../maps/${MAP}.json`, import.meta.url), 'utf8')); m.timeOfDay = 22; m.dayCycle = 0; return r.fulfill({ status: 200, contentType: 'text/javascript', body: `export default ${JSON.stringify(m)};` }); });
    if (MAP === 'sandsweep') await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (r) => { const m = JSON.parse(readFileSync('/home/user/wt/belt/maps/sandsweep.json', 'utf8')); [[-46, 2.1], [-37, 3.15], [-26, 4]].forEach(([x, k], i) => m.entities.push({ id: `zz_${i}`, position: [x, -0.15, 32], kind: 'prop', model: 'env.rock.boulder_shard', yaw: 0.6, scale: k, solid: true, tint: null })); return r.fulfill({ status: 200, contentType: 'text/javascript', body: `export default ${JSON.stringify(m)};` }); });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
    await ctx.route(new RegExp(process.env.WATER_CHUNK), (r) => { let t = readFileSync(`${process.env.BZ_DIST}/assets/${process.env.WATER_CHUNK}`, 'utf8'); const x = /( *float near = 1\.0 - [^;]+;)/; if (!x.test(t)) throw new Error('no line'); t = t.replace(x, (l) => `#ifdef OLD_FOAM\n  float near = 1.0;\n#else\n${l}\n#endif`); console.log('chunk patched'); return r.fulfill({ status: 200, contentType: 'text/javascript', body: t }); });
    await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main${split ? '&seats=2' : ''}`);
    await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
    await page.addStyleTag({ content: '#hud, .hud, #crosshair, #viewmodel { visibility: hidden !important; }' });
    await page.evaluate(() => { const v = window.__cs.view, orig = v.setCamera.bind(v); window.__s = null; v.setViewmodel(undefined); v.setViewmodel = () => {}; v.setCamera = (e, y, p, f, r) => { const s = window.__s; if (s) orig({ x: s.x, y: s.y, z: s.z }, s.yaw, s.pitch, s.fov, 0); else orig(e, y, p, f, r); }; });
    await sleep(15000);

    await page.setViewportSize({ width: 960, height: 540 }); await frames(page, 2);
    const spots = JSON.parse(readFileSync(process.env.BZ_SPOTS, 'utf8'))[MAP];
    for (const [name, v] of Object.entries(spots)) { if (process.env.BZ_ONLY && !new RegExp(process.env.BZ_ONLY).test(name)) continue; await page.evaluate((v) => (window.__s = v), v); await frames(page, 5); await sleep(name.startsWith('walk') ? 300 : 2500); await frames(page, 2); { const r = await page.evaluate((n) => { const sc = window.__cs.view.scene, gl = sc.getEngine()._gl, px = new Uint8Array(4), ms = sc.materials.filter((m) => /^liquid_/.test(m.name)); const T = { old: [], now: [] }; const one = (k) => { for (const m of ms) m.setDefine('OLD_FOAM', k === 'old'); const s = performance.now(); sc.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - s; }; for (let i = 0; i < 3; i++) { one('old'); one('now'); } for (let i = 0; i < n; i++) for (const k of i % 2 ? ['now', 'old'] : ['old', 'now']) T[k].push(one(k)); const q = (l, p) => [...l].sort((a, b) => a - b)[Math.round((l.length - 1) * p)], d = T.now.map((x, i) => x - T.old[i]); return { mats: ms.length, old: q(T.old, 0.5), now: q(T.now, 0.5), diff: q(d, 0.5), half: [q(d, 0.25), q(d, 0.75)] }; }, 40); console.log('PAIRED', MAP, quality, split ? 'split' : '', name, JSON.stringify(r)); }
      if (process.env.COST) console.log(`COST ${job} ${name} ` + JSON.stringify(await page.evaluate(() => { const sc = window.__cs.view.scene, en = sc.getEngine(), gl = en._gl, px = new Uint8Array(4), t = []; for (let i = 0; i < 21; i++) { const a = performance.now(); sc.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); } t.sort((a, b) => a - b); const c = en._drawCalls; c.fetchNewFrame(); sc.render(); c.addCount(0, true); return { draws: c.current, programs: Object.keys(en._compiledEffects).length, median: Math.round(t[10]), low: Math.round(t[2]), high: Math.round(t[18]) }; }))); }
  } catch (e) { console.log(`  FAILED ${job}: ${e.message.slice(0, 400)}`); }
  console.log(`${job} ${Math.round((Date.now() - t0) / 1000)} s`); await ctx.close();
}
await browser.close(); process.exit(0);
