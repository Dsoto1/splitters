// PROTOTYPE (LAMP-FADE): two characters stand by a lamp, a dark and a light one, and the same moment is drawn twice:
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
  await page.goto(`${U}/?offline=${map}&gamemode=core.tdm&bots=3&test=1&sim=main`);
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__match.slots.filter((c) => c).length >= 4, null, { timeout: 900000, polling: 1000 });
  // Nobody thinks; two enemies are dressed dark and light, everybody can't be hurt.
  await page.evaluate(() => { const m = window.__match, me = m.slots[window.__cs.slot]; m.runBots = () => {}; const foes = m.slots.filter((c) => c && c !== me && c.faction !== me.faction); window.__two = foes.slice(0, 2).map((c) => c.slot); m.botLook = (s) => (s === window.__two[0] ? 'core.operative' : 'core.frost'); foes[0].look = 'core.operative'; if (foes[1]) foes[1].look = 'core.frost'; for (const c of m.slots) if (c) c.invulnerable = true; });
  await sleep(12000);
  if (!kept[map]) {
    kept[map] = await page.evaluate((SPOTS) => {
      const m = window.__match, sc = window.__cs.view.scene, V = sc.activeCamera.position.constructor, Ray = sc.createPickingRay(0, 0, null, sc.activeCamera).constructor;
      const solid = sc.meshes.filter((x) => x.isEnabled() && x.isVisible && x.getTotalVertices() && !/^(backdrop_|sky|cloud|weather|fx_|player|actor|glow|border_)/.test(x.name));
      const hit = (a, b) => { const d = new V(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); d.normalize(); const r = new Ray(new V(...a), d, len); let best = null; for (const x of solid) { const h = r.intersectsMesh(x, false); if (h.hit && (best === null || h.distance < best)) best = h.distance; } return best; };
      const ground = (x, z, y) => { const h = hit([x, y, z], [x, y - 8, z]); return h === null ? null : y - h; };
      const lamps = m.map.entities.filter((e) => e.kind === 'light' && !e.off && !e.blink && (e.range ?? 8) >= 8), props = m.map.entities.filter((e) => e.kind === 'prop'), out = [];
      const step = Math.max(1, Math.floor(lamps.length / 24));
      for (let i = 0; i < lamps.length; i += step) { const l = lamps[i], L = l.position; let best = null;
        for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6, at = (r, s) => [L[0] + Math.sin(a) * r + Math.cos(a) * s, L[2] + Math.cos(a) * r - Math.sin(a) * s];
          // Two people 1.4 m apart, 3.4 m from the lamp; you look past them from the side, 6 m off.
          const [ax, az] = at(3.4, -0.7), [bx, bz] = at(3.4, 0.7), [cx, cz] = at(9, 0); const y0 = L[1] - 0.2; const ya = ground(ax, az, y0), yb = ground(bx, bz, y0), yc = ground(cx, cz, y0); if (ya === null || yb === null || yc === null || Math.max(Math.abs(ya - yb), Math.abs(ya - yc)) > 0.3) continue; if (L[1] - ya > 7 || L[1] - ya < 1.6) continue;
          if (hit([cx, yc + 1.6, cz], [ax, ya + 1, az]) !== null || hit([cx, yc + 1.6, cz], [bx, yb + 1, bz]) !== null || hit([ax, ya + 1.5, az], [L[0], L[1] - 0.3, L[2]]) !== null || hit([ax, ya + 0.9, az], [bx, yb + 0.9, bz]) !== null) continue;
          const near = props.filter((p) => { const d = Math.hypot(p.position[0] - L[0], p.position[2] - L[2]); return d < 5; }).length; const score = near + Math.min(l.range, 14) / 7; if (!best || score > best.score) best = { lamp: l.id, range: l.range, power: l.intensity, high: L[1] - ya, score, dark: [ax, ya, az], light: [bx, yb, bz], me: [cx, yc, cz] }; }
        if (best) out.push(best); }
      out.sort((p, q) => q.score - p.score); const far = []; for (const o of out) if (far.every((f) => Math.hypot(f.me[0] - o.me[0], f.me[2] - o.me[2]) > 12)) far.push(o); return far.slice(0, SPOTS);
    }, SPOTS);
    if (file) writeFileSync(file, JSON.stringify(kept, null, 1));
    console.log(map, 'places', kept[map].map((p) => `${p.lamp} range ${p.range} power ${p.power} ${p.high.toFixed(1)} m up`).join('; '));
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  const stats = [];
  for (const [i, p] of kept[map].entries()) {
    await page.evaluate((p) => { const m = window.__match, me = m.slots[window.__cs.slot], [d, l] = window.__two.map((s) => m.slots[s]); clearInterval(window.__hold); const toMe = (a) => Math.atan2(p.me[0] - a[0], p.me[2] - a[2]); const put = () => { for (const [c, a] of [[d, p.dark], [l, p.light], [me, p.me]]) if (c) c.move = { ...c.move, pos: { x: a[0], y: a[1] + 0.02, z: a[2] }, velY: 0, grounded: true }; d.yaw = toMe(p.dark) + 0.5; if (l) l.yaw = toMe(p.light) - 0.5; }; put(); window.__hold = setInterval(put, 5); const mid = [(p.dark[0] + p.light[0]) / 2, 0, (p.dark[2] + p.light[2]) / 2]; window.__cs.input.yaw = Math.atan2(mid[0] - p.me[0], mid[2] - p.me[2]); window.__cs.input.pitch = -0.05; }, p);
    await sleep(4000); await frames(page, 8);
    const looks = await page.evaluate(() => window.__two.map((s) => window.__match.slots[s]?.look));
    for (const [name, on] of [['today', false], ['even', true]]) { await page.evaluate((on) => window.__lampFade(window.__cs.view.scene, on), on); await sleep(1500); await frames(page, 6); await page.screenshot({ path: `${OUT}/${map}-${q}-${i}-${name}.png`, timeout: 300000 });
      if (i === 0) stats.push([name, await page.evaluate(() => { const sc = window.__cs.view.scene, t = []; for (let k = 0; k < 24; k++) { const a = performance.now(); sc.render(); sc.getEngine()._gl?.finish?.(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return Math.round(t[12] * 10) / 10; })]); }
    // The same without the two, to know which pixels are theirs.
    await page.evaluate(() => { const v = window.__cs.view; window.__off = window.__two.flatMap((s) => v.avatars.get(s)?.root?.getChildMeshes?.() ?? []).filter((x) => x.isVisible); for (const x of window.__off) x.isVisible = false; }); await frames(page, 4); await page.screenshot({ path: `${OUT}/${map}-${q}-${i}-none.png`, timeout: 300000 }); await page.evaluate(() => { for (const x of window.__off) x.isVisible = true; });
    console.log(`${map} ${q} ${i} ${looks.join(' ')}`);
  }
  console.log(`${map} ${q} a frame, median ms (software): ${JSON.stringify(stats)}; materials ${await page.evaluate(() => window.__lampFade(window.__cs.view.scene, true))}`);
  await ctx.close();
}
for (const map of E.LF_MAPS.split(',')) for (const q of (E.LF_Q ?? 'medium').split(',')) await one(map, q).catch((e) => console.log(map, q, 'failed', e.message.slice(0, 400)));
await browser.close(); process.exit(0);
