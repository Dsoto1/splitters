// PROTOTYPE (LAMP-FADE): pairs of characters, a dark and a light one, stand 1, 3 and 6 m from a lamp and past its reach, and the same moment is drawn twice:
// with today's lamp fade on characters and props, and with the ground's (window.__lampFade, packages/client/src/game/lampFade.ts).
//   LF_DIST=<build> LF_OUT=<dir> LF_MAPS=diamond_park,… LF_Q=low,medium,high LF_SPOTS=3 node tools/proto/lamp-fade-shots.mjs
// LF_PLACES=<json> keeps the places chosen, so that every quality is taken from the same ones.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const E = process.env, P = 4899, U = `http://127.0.0.1:${P}`, OUT = E.LF_OUT, SPOTS = Number(E.LF_SPOTS ?? 3);
mkdirSync(OUT, { recursive: true });
const srv = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', E.LF_DIST, '--port', String(P), '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-srv.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(U).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: E.CHROMIUM });
const file = E.LF_PLACES, kept = file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const frames = (page, n) => page.evaluate((n) => new Promise((res) => { const sc = window.__cs.view.scene; let k = 0; const o = sc.onAfterRenderObservable.add(() => { if (++k >= n) { sc.onAfterRenderObservable.remove(o); res(); } }); }), n);

async function one(map, q) {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  await ctx.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, q);
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('  page error', e.message));
  await page.goto(`${U}/?offline=${map}&gamemode=core.tdm&bots=15&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__match.slots.filter((c) => c).length >= 14, null, { timeout: 900000, polling: 1000 });
  // Nobody thinks or can be hurt; eight enemies are dressed dark and light in turn.
  await page.evaluate(() => { const m = window.__match, me = m.slots[window.__cs.slot]; m.runBots = () => {}; const foes = m.slots.filter((c) => c && c !== me && c.faction !== me.faction).slice(0, 8), look = (k) => (k % 2 ? 'core.basile' : 'core.chimp_ninja'); window.__them = foes.map((c) => c.slot); const was = m.botLook.bind(m); m.botLook = (s) => { const k = window.__them.indexOf(s); return k < 0 ? was(s) : look(k); }; foes.forEach((c, k) => { c.look = look(k); m.applyBodySize(c); }); const seen = new Set(), find = (o, d) => { if (!o || typeof o !== 'object' || seen.has(o) || d > 3) return null; seen.add(o); if (o.inThread?.announce) return o.inThread; for (const k of Object.keys(o)) { const f = /view|scene|hud/.test(k) ? null : find(o[k], d + 1); if (f) return f; } return null; }; const host = find(window.__cs, 0); if (!host) throw new Error('no host'); host.announce({ t: 'roster', players: m.roster() }); for (const c of m.slots) if (c) c.invulnerable = true; });
  await sleep(12000);
  if (!kept[map]) {
    kept[map] = await page.evaluate((SPOTS) => {
      const m = window.__match, sc = window.__cs.view.scene, V = sc.activeCamera.position.constructor, Ray = sc.createPickingRay(0, 0, null, sc.activeCamera).constructor;
      const solid = sc.meshes.filter((x) => x.isEnabled() && x.isVisible && x.getTotalVertices() && !/^(backdrop_|sky|cloud|weather|fx_|player|actor|glow|border_)/.test(x.name));
      const hit = (a, b) => { const d = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); d.normalize(); const r = new Ray(new V(...a), d, len); let best = null; for (const x of solid) { const h = r.intersectsMesh(x, false); if (h.hit && (best === null || h.distance < best)) best = h.distance; } return best; };
      const ground = (x, z, y) => { const h = hit([x, y, z], [x, y - 8, z]); return h === null ? null : y - h; };
      const lamps = m.map.entities.filter((e) => e.kind === 'light' && !e.off && !e.blink && (e.range ?? 8) >= 8), props = m.map.entities.filter((e) => e.kind === 'prop'), out = [];
      const step = Math.max(1, Math.floor(lamps.length / 40));
      for (let i = 0; i < lamps.length; i += step) { const l = lamps[i], L = l.position, y0 = L[1] - 0.2; let best = null; const g0 = ground(L[0] + 0.6, L[2] + 0.6, y0); if (g0 === null || L[1] - g0 > 7 || L[1] - g0 < 1.6) continue;
        for (let k = 0; k < 16; k++) for (const side of [1, -1]) { const a = (k * Math.PI) / 8, at = (r, s) => [L[0] + Math.sin(a) * r + Math.cos(a) * s, L[2] + Math.cos(a) * r - Math.sin(a) * s];
          // The line runs away from the lamp; you look at its middle from the side, 7 m off (less where a wall is nearer).
          for (const back of [7, 5.5]) { const [cx, cz] = at(4.5, side * back), yc = ground(cx, cz, g0 + 2.2); if (yc === null || Math.abs(yc - g0) > 0.35) continue; const eye = [cx, yc + 1.6, cz], pairs = [];
            for (const d of [1, 3, 6, (l.range ?? 8) + 1]) { const two = []; for (const o of [-0.45, 0.45]) { const [x, z] = at(d + o, 0), y = ground(x, z, g0 + 2.2); if (y === null || Math.abs(y - g0) > 0.35 || hit(eye, [x, y + 1, z]) !== null || hit([x - 0.35, y + 0.9, z], [x + 0.35, y + 0.9, z]) !== null || hit([x, y + 0.9, z - 0.35], [x, y + 0.9, z + 0.35]) !== null) break; two.push([x, y, z]); } pairs.push(two.length === 2 ? two : null); }
            const n = pairs.filter(Boolean).length; if (!pairs[1] || n < 2) continue; const score = n * 10 + (back === 7 ? 1 : 0) + Math.min(3, l.intensity ?? 1) * 6 + ((l.range ?? 8) <= 10 ? 6 : 0) + Math.min(4, props.filter((p) => Math.hypot(p.position[0] - L[0], p.position[2] - L[2]) < 5).length); if (!best || score > best.score) best = { open: hit([L[0] + 1.2, L[1] - 0.3, L[2] + 1.2], [L[0] + 1.2, L[1] + 40, L[2] + 1.2]) === null, lamp: l.id, range: l.range ?? 8, power: l.intensity, high: L[1] - g0, score, pairs, mid: [...at(4.5, 0)], me: [cx, yc, cz] }; } }
        if (best) out.push(best); }
      out.sort((p, q) => q.score - p.score); const apart = (list, o) => list.every((f) => Math.hypot(f.me[0] - o.me[0], f.me[2] - o.me[2]) > 12), far = [];
      // One lamp under the open sky and one under a roof before the next best.
      for (const want of [(o) => o.open, (o) => !o.open, () => true, () => true]) { const o = out.find((o) => want(o) && !far.includes(o) && apart(far, o)); if (o) far.push(o); }
      return far.slice(0, SPOTS);
    }, SPOTS);
    if (file) writeFileSync(file, JSON.stringify(kept, null, 1));
    console.log(map, 'places', kept[map].map((p) => `${p.lamp} ${p.open ? 'open' : 'roofed'} range ${p.range} power ${p.power} ${p.high.toFixed(1)} m up, pairs at ${[1, 3, 6, p.range + 1].filter((_, k) => p.pairs[k])}`).join('; '));
  }
  await page.setViewportSize({ width: 1280, height: 720 }); await page.addStyleTag({ content: '#click-hint, .click-hint { display: none !important }' }); await page.evaluate(() => { for (const e of document.querySelectorAll('div,p,span')) if (e.childElementCount === 0 && /^Click to fight$/.test(e.textContent.trim())) e.style.visibility = 'hidden'; });
  const stats = [];
  for (const [i, p] of kept[map].entries()) {
    await page.evaluate((p) => { const m = window.__match, me = m.slots[window.__cs.slot]; clearInterval(window.__hold); const spots = p.pairs.flatMap((q) => q ?? [null, null]); const put = () => { me.move = { ...me.move, pos: { x: p.me[0], y: p.me[1] + 0.02, z: p.me[2] }, velY: 0, grounded: true }; window.__them.forEach((s, k) => { const c = m.slots[s], a = spots[k] ?? [p.me[0] - 200, 60, p.me[2]]; c.move = { ...c.move, pos: { x: a[0], y: a[1] + 0.02, z: a[2] }, velY: 0, grounded: true }; c.yaw = Math.atan2(p.me[0] - a[0], p.me[2] - a[2]) + 0.4; }); }; put(); window.__hold = setInterval(put, 5); window.__cs.input.yaw = Math.atan2(p.mid[0] - p.me[0], p.mid[1] - p.me[2]); window.__cs.input.pitch = -0.04; }, p);
    await sleep(4000); await frames(page, 8);
    const boxes = await page.evaluate((p) => { const sc = window.__cs.view.scene, V = sc.activeCamera.position.constructor, M = sc.getTransformMatrix(); const at = (x, y, z) => { const q = V.TransformCoordinates(new V(x, y, z), M); return [Math.round((q.x + 1) * 640), Math.round((1 - q.y) * 360)]; }; return p.pairs.map((two, k) => two && two.map((a, j) => [k, j, at(a[0], a[1] + 1.8, a[2]), at(a[0], a[1], a[2])])); }, p); writeFileSync(`${OUT}/${map}-${q}-${i}.json`, JSON.stringify({ p, boxes: boxes.filter(Boolean).flat() }));
    const looks = await page.evaluate(() => window.__them.map((s) => window.__match.slots[s]?.look));
    for (const [name, on] of [['today', false], ['even', true]]) { await page.evaluate((on) => { const sc = window.__cs.view.scene; window.__lampFade(sc, on); for (const m of sc.materials) { m.unfreeze?.(); m.markAsDirty(127); } }, on); await frames(page, 3); await page.waitForFunction((on) => { const sc = window.__cs.view.scene, a = sc.getActiveMeshes(); let bad = 0, all = 0; const who = new Set(); for (let i = 0; i < a.length; i++) for (const s of a.data[i].subMeshes ?? []) { const mat = s.getMaterial(), e = s.effect; if (!mat || !('_lightFalloff' in mat) || !e || !/CLUSTLIGHT/.test(String(e.defines))) continue; all++; if (/USEPHYSICALLIGHTFALLOFF/.test(String(e.defines)) === on || !e.isReady()) { bad++; who.add(`${a.data[i].name}/${mat.name}/${mat.isFrozen}/${sc.materials.includes(mat)}`); mat.unfreeze?.(); mat.markAsDirty(127); } } window.__sw = [all, bad, [...who].slice(0, 6)]; return bad === 0; }, on, { timeout: 90000, polling: 500 }).catch(async () => console.log('  not all switched', on, await page.evaluate(() => window.__sw).then(JSON.stringify))); await frames(page, 6); await page.screenshot({ path: `${OUT}/${map}-${q}-${i}-${name}.png`, timeout: 300000 });
      if (i === 0) stats.push([name, await page.evaluate(() => { const sc = window.__cs.view.scene, t = []; for (let k = 0; k < 24; k++) { const a = performance.now(); sc.render(); sc.getEngine()._gl?.finish?.(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return Math.round(t[12] * 10) / 10; })]); }
    // The same with every lamp out (their glass still glows: only the light they throw is off).
    await page.evaluate(() => { const c = window.__cs.view.scene.lights.find((l) => l.name === 'map_lights'); window.__lit = c.lights.map((l) => l.intensity); for (const l of c.lights) l.intensity = 0; }); await frames(page, 6); await page.screenshot({ path: `${OUT}/${map}-${q}-${i}-off.png`, timeout: 300000 });
    await page.evaluate(() => { const c = window.__cs.view.scene.lights.find((l) => l.name === 'map_lights'); c.lights.forEach((l, k) => (l.intensity = window.__lit[k])); }); await frames(page, 3);
    // The same without the two, to know which pixels are theirs.
    await page.evaluate(() => { const v = window.__cs.view; window.__off = window.__them.flatMap((s) => v.avatars.get(s)?.root?.getChildMeshes?.() ?? []).filter((x) => x.isVisible); for (const x of window.__off) x.isVisible = false; }); await frames(page, 4); await page.screenshot({ path: `${OUT}/${map}-${q}-${i}-none.png`, timeout: 300000 }); await page.evaluate(() => { for (const x of window.__off) x.isVisible = true; });
    console.log(`${map} ${q} ${i} ${looks.join(' ')}`);
  }
  console.log(`${map} ${q} a frame, median ms (software): ${JSON.stringify(stats)}; materials ${await page.evaluate(() => window.__lampFade(window.__cs.view.scene, true))}`);
  await ctx.close();
}
for (const map of E.LF_MAPS.split(',')) for (const q of (E.LF_Q ?? 'medium').split(',')) await one(map, q).catch((e) => console.log(map, q, 'failed', e.message.slice(0, 400)));
await browser.close(); process.exit(0);
