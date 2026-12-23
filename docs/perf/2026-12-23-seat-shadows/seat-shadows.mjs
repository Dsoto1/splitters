// TRIM-SUN-SLIT's cost as drawn: 30 s of play at 60 frames a second by a made clock (the page's time moves 16.67 ms a frame,
// however long a frame takes here), walking and turning with the day cycle running; every shadow-map draw counted, none
// carried out (counts only). node shadow-walk.mjs <map> <quality> <on|off> <seats>
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const [MAP, Q, MODE, SEATS] = process.argv.slice(2);
const PORT = String(4600 + Math.floor(Math.random() * 90));
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', process.env.SITE ?? 'dist', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${PORT}`).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: process.env.CHROMIUM });
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
await ctx.addInitScript((q) => { localStorage.setItem('tiletrigger.graphics', q); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.frameCap', '0'); }, Q);
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
await page.goto(`http://127.0.0.1:${PORT}/?offline=${MAP}&gamemode=core.deathmatch&bots=1&test=1&seed=1&god=1&daycycle=24${SEATS === '2' ? '&seats=2' : ''}${MODE === 'off' ? '&perfoff=seatcasters' : ''}`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 600000, polling: 500 });
await sleep(5000);
const out = await page.evaluate(async (swap) => {
  const v = window.__cs.view, at = v.atmosphere, sc = v.scene, gl = sc.getEngine()._gl;
  let inShadow = 0, tris = 0, draws = 0, frame = { tris: 0, draws: 0 };
  const hooked = new Set();
  // By kind: what each shadow map draws, the mesh known as Babylon draws it.
  const kinds = {}; let who = null, phase = 'stand'; const seen = new Map();
  // Every caster drawn, by group: its name without numbers, and the clause of shadowCache.ts `stillable` that refuses it.
  const owner = new Map(); const own = () => { for (const [tag, list] of [['border', v.border?.scatters], ['backdrop', v.backdropVisuals?.scatters]]) for (const s of list ?? []) for (const b of s.env?.batches?.values?.() ?? []) for (const m of b.meshes) owner.set(m, `${tag} ${s.options?.prefix ?? ''}`); };
  const src = (m) => (m.isAnInstance ? m.sourceMesh : m);
  const why = (m) => { const md = m.metadata ?? {}, s = src(m), sm = s.metadata ?? {}; if (md.shadowProxy || md.staticCaster) return 'kept: static'; if (m.isAnInstance && typeof sm.instancesVersion !== 'function') return 'refused: an instance whose source gives no version'; if (m.isAnInstance) return at.cache.isStatic(m) ? 'kept: instance' : 'waiting: its instances move'; if (m.skeleton) return 'refused: skeleton'; if (m.morphTargetManager) return 'refused: morphs'; if (m.hasInstances && typeof md.instancesVersion !== 'function') return 'refused: a source of instances without a version'; if (m.hasThinInstances && typeof md.thinVersion !== 'number') return 'refused: copies without a version'; if (md.smallCaster) return 'refused: small caster'; for (let n = m; n; n = n.parent) if (n.metadata?.neverStill) return 'refused: never still'; return at.cache.isStatic(m) ? 'kept: stood still' : 'waiting: moved or changed in the last 60 frames'; };
  const group = (m) => { const n = src(m).name; if (/^env_/.test(n) && !owner.has(src(m))) own(); return (owner.has(src(m)) ? `[${owner.get(src(m))}] ` : '') + (m.isAnInstance ? 'instance of ' : '') + n.replace(/-?\d+,-?\d+/g, '#').replace(/\d+/g, '#').slice(0, 60); };
  const memo = new Map(); let memoAt = -1, frameNo = 0;
  const kindOf = (m) => { if (memoAt !== frameNo) { memo.clear(); memoAt = frameNo; } let k = memo.get(m); if (!k) { k = `${group(m)} | ${why(m)}`; memo.set(m, k); if (!seen.has(m)) seen.set(m, { k, changes: { stand: 0, walk: 0 }, hash: null }); } return k; };
  const hash = (m) => { const s = src(m); let h = s.getWorldMatrix().updateFlag | 0; if (m.isAnInstance) h = m.getWorldMatrix().updateFlag | 0; const b = s._thinInstanceDataStorage?.matrixData; if (b) { h = (h * 31 + s.thinInstanceCount) | 0; for (let i = 0; i < s.thinInstanceCount * 16; i += 4) h = (Math.imul(h, 31) + Math.round(b[i] * 1000)) | 0; } return h; };
  const hook = () => { for (const gen of [at.shadows, ...(at.seatShadows?.values() ?? [])]) { const m = gen?.getShadowMap(); if (!m || hooked.has(m)) continue; hooked.add(m); { const seat = hooked.size, g0 = gen, was = gen._renderSubMeshForShadowMap; gen._renderSubMeshForShadowMap = function (sm, ...a) { who = `${phase} | P${seat} | ${kindOf(sm.getMesh())} | ${cut(g0, sm) ?? 'needed'}`; try { return was.call(this, sm, ...a); } finally { who = null; } }; } m.onBeforeRenderObservable.add(() => inShadow++); m.onAfterRenderObservable.add(() => inShadow--); } };
  hook();
  const cut = (gen, sm) => { const m = sm.getRenderingMesh(), L = gen._currentLayer ?? 0; if (m.hasInstances || m._masterMesh?.hasInstances) return null; const mask = m.metadata?.shadowLayers; if (mask !== undefined && !(mask & (1 << L))) return 'another cascade\'s set'; const lo = gen.getCascadeMinExtents(L), hi = gen.getCascadeMaxExtents(L), to = gen.getCascadeTransformMatrix(L); if (!lo || !hi || !to || !(hi.x > lo.x)) return null; const kx = 2 / (hi.x - lo.x), ky = 2 / (hi.y - lo.y), b = m.getBoundingInfo().boundingSphere, r = b.radiusWorld, c = b.centerWorld, t = to.m; if (r < 6 / (kx * gen.getShadowMap().getSize().width) && !m.hasThinInstances) return "a speck"; const x = c.x * t[0] + c.y * t[4] + c.z * t[8] + t[12], y = c.x * t[1] + c.y * t[5] + c.z * t[9] + t[13]; return Math.abs(x) - r * kx > 1 || Math.abs(y) - r * ky > 1 ? 'outside the square' : byDepth(gen, m, L); };
  // Still scenery whose shadow can only land nearer than where cascade L starts being read (castsAtDepth, without the 16 m limit: from the caster's top down to the lowest ground).
  let low = null, lowAt = -1; const lowest = () => { if (low === null || frameNo - lowAt > 600) { lowAt = frameNo; low = 1e9; for (const m of at.shadows.getShadowMap().renderList) { const y = m.getBoundingInfo().boundingBox.minimumWorld.y; if (y > -500) low = Math.min(low, y); } } return low; };
  const byDepth = (gen, m, L) => { if (!L || !at.cache.isStatic(m)) return null; const far = gen._viewSpaceFrustumsZ[L - 1], len = gen._frustumLengths[L - 1], cam = gen.camera, f = cam.getDirection(new (cam.position.constructor)(0, 0, 1)), e = cam.globalPosition, b = m.getBoundingInfo(), c = b.boundingSphere.centerWorld, r = b.boundingSphere.radiusWorld, d = (at.shadowDir ?? at.sun.direction).clone().normalize(), drop = Math.max(0, b.boundingBox.maximumWorld.y - lowest()), down = Math.max(1e-3, -d.y), reach = drop * Math.hypot(d.x, d.z) / down; const depth = (c.x - e.x) * f.x + (c.y - e.y) * f.y + (c.z - e.z) * f.z, starts = far - len * gen.cascadeBlendPercentage - 1; if (depth + r + reach < starts) return 'too near for its cascade, whichever way the light'; const along = Math.max(0, (d.x * f.x + d.y * f.y + d.z * f.z) * drop / down); return depth + r + along < starts ? 'too near for its cascade, along the light only' : null; };
  const count = (n, mode, inst) => { if (inShadow > 0 && mode === gl.TRIANGLES) { tris += (n / 3) * inst; draws++; const k = (kinds[who ?? 'unknown'] ??= [0, 0]); k[0] += (n / 3) * inst; k[1]++; } };
  gl.drawElements = (mode, n) => count(n, mode, 1); gl.drawArrays = (mode, _f, n) => count(n, mode, 1);
  gl.drawElementsInstanced = (mode, n, _t, _o, i) => count(n, mode, i); gl.drawArraysInstanced = (mode, _f, n, i) => count(n, mode, i);
  let now = performance.now(); const d0 = Date.now() - now; performance.now = () => now; Date.now = () => Math.round(d0 + now);
  let queue = []; window.requestAnimationFrame = (f) => (queue.push(f), queue.length); window.cancelAnimationFrame = () => {};
  await new Promise((r) => setTimeout(r, 300)); // the frame already asked for joins the made clock
  const start = { ...window.__cs.local.state.pos }, sun0 = at.sun.direction.asArray(), rows = []; let walked = 0, last = { ...start };
  const T = 40 * 60, y0 = window.__cs.input.yaw;
  for (let f = 0; f < T; f++) {
    frameNo = f; phase = f < 600 ? 'stand' : 'walk'; window.__autoInput = { forward: f < 600 ? 0 : 1 }; window.__autoInput1 = { forward: f < 600 ? 0 : 1 };
    const pa = y0 + Math.sin(f / 240) * 1.6 + f / 900, pb = -f / 700 + Math.cos(f / 200); if (f >= 600) window.__cs.input.yaw = swap ? pb : pa; const s1 = window.__couch?.seats?.[0]?.seat; if (f >= 600 && s1?.input) s1.input.yaw = swap ? pa : pb;
    now += 1000 / 60; hook(); tris = draws = 0; const q = queue; queue = []; for (const fn of q) fn(now);
    if (f % 6 === 0) for (const [m, r] of seen) { if (m.isDisposed()) continue; const h = hash(m); if (r.hash !== null && r.hash !== h) r.changes[phase]++; r.hash = h; }
    rows.push([tris, draws]); const p = window.__cs.local.state.pos; walked += Math.min(1, Math.hypot(p.x - last.x, p.z - last.z)); last = { ...p };
    if (f % 2 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  const t = rows.slice(60).map((r) => r[0]), sorted = [...t].sort((a, b) => a - b);
  const out = {}, sums = {}; window.__low = lowest(); for (const [k, [n, d]] of Object.entries(kinds)) { const [ph, p, g, w, c] = k === 'unknown' ? ['walk', 'P?', 'unknown', 'unknown', 'unknown'] : k.split(' | '); const N = ph === 'stand' ? 600 : T - 600; { const z = (sums[`${ph} ${p} | ${w.startsWith('kept') ? 'scenery the cache keeps' : 'the rest'} | ${c}`] ??= [0, 0]); z[0] += n / N; z[1] += d / N; } const r = (out[`${g} | ${w}`] ??= { meshes: 0, changed: { stand: 0, walk: 0 } }); { const e = (r[`${ph} ${p}`] ??= [0, 0]); e[0] += Math.round(n / N); e[1] += +(d / N).toFixed(1); }; }
  for (const r of seen.values()) { const o = out[r.k]; if (!o) continue; o.meshes++; o.changed.stand += r.changes.stand; o.changed.walk += r.changes.walk; }
  // Can a border tree's shadow fall in the map? Its foot moved along the light by its height.
  const d = at.sun.direction.asArray(), reach = {}; const B = sc.metadata?.bounds ?? null;
  for (const [m, r] of seen) { const s = src(m); if (!s.hasThinInstances) continue; const bb = m.getBoundingInfo().boundingBox; const q = (reach[r.k] ??= { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9, copies: 0 }); q.minX = Math.min(q.minX, bb.minimumWorld.x); q.maxX = Math.max(q.maxX, bb.maximumWorld.x); q.minZ = Math.min(q.minZ, bb.minimumWorld.z); q.maxZ = Math.max(q.maxZ, bb.maximumWorld.z); q.copies += s.thinInstanceCount; }
  return { sums: Object.fromEntries(Object.entries(sums).map(([k, z]) => [k, z.map((x) => Math.round(x))])), groups: Object.entries(out).sort((a, b) => ((b[1]['walk P1']?.[0] ?? 0) + (b[1]['walk P2']?.[0] ?? 0)) - ((a[1]['walk P1']?.[0] ?? 0) + (a[1]['walk P2']?.[0] ?? 0))), light: d, lowest: window.__low, reach, p50: sorted[t.length >> 1], heaviest: sorted.at(-1), walked: +walked.toFixed(0) };
}, !!process.env.SWAP);
import { writeFileSync } from 'node:fs'; writeFileSync(`seat-${MAP}-${Q}-x${SEATS}-${MODE}${process.env.SWAP ? '-swap' : ''}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.sums, null, 1)); console.log(`${MAP} ${Q} x${SEATS} ${MODE}: ${out.groups.length} groups, typical ${out.p50}, heaviest ${out.heaviest}`);
await browser.close(); process.exit(0);
