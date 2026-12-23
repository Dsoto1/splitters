// The same blast on Low, Medium and High at the same moments of its own life (BLAST-DARK): is its smoke darker on Low, where the
// picture gets no last step (tone map and display curve)? BASE: a served build; OUT; CHROMIUM; MAP; LEVELS; HOUR (optional).
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const E = process.env, OUT = E.OUT, MAP = E.MAP ?? 'sandgate'; mkdirSync(OUT, { recursive: true });
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const TIMES = [0.12, 0.35, 0.7, 1.1, 1.6, 2.2];
const b = await chromium.launch({ executablePath: E.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'] });
let spot = null; const report = {};
for (const level of (E.LEVELS ?? 'low,medium,high').split(',')) {
  const ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), errors = [];
  await ctx.addInitScript((g) => localStorage.setItem('tiletrigger.graphics', g), level);
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.goto(`${E.BASE}/?test=1&god=1&name=Tester&offline=${MAP}&gamemode=core.tdm`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 240000, polling: 500 });
  await page.waitForFunction(() => window.__cs.view.prewarmed, null, { timeout: 240000, polling: 500 }).catch(() => say(level, 'no warm-up seen'));
  const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
  await sim((m) => { m.phaseEndTick = Infinity; for (const c of m.combatants()) if (c.kind === 'bot') m.remove(c.slot); });
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  // One place for every level: the longest free look of sixteen from the first start, the blast 9 m along it on the ground.
  spot ??= await sim((m, me) => { const p = me.move.pos, eye = { x: p.x, y: p.y + 1.6, z: p.z }; let best = null; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }, l = m.physics.moveRay(eye, d, 40) ?? 40; if (!best || l > best.l) best = { a, l }; }
    const far = Math.min(9, best.l - 1.5), x = p.x + Math.sin(best.a) * far, z = p.z + Math.cos(best.a) * far, g = m.physics.moveRay({ x, y: p.y + 1.5, z }, { x: 0, y: -1, z: 0 }, 6); return { stand: { ...p }, yaw: best.a, free: best.l, at: { x, y: p.y + 1.5 - (g ?? 1.5) + 0.1, z } }; });
  await sim((_m, me, s) => { me.move = { pos: { ...s.stand }, velY: 0, grounded: true }; }, spot);
  await page.evaluate((s) => { window.__cs.input.yaw = s.yaw; window.__cs.input.pitch = 0; }, spot);
  await page.evaluate(() => new Promise((r) => { let n = 12; const f = () => (--n ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }));
  const got = await page.evaluate(async ({ at, times }) => {
    const v = window.__cs.view, s = v.scene, canvas = s.getEngine().getRenderingCanvas(), out = [];
    out.push([-1, await new Promise((r) => s.onAfterRenderObservable.addOnce(() => r(canvas.toDataURL('image/png'))))]);
    v.explosion(at, 4.5, 'core.launcher'); const p = v.vfx.playing.at(-1); if (!p) return { out, none: true };
    await new Promise((done) => { let i = 0; const o = s.onAfterRenderObservable.add(() => { if (i < times.length && p.t >= times[i]) { out.push([p.t, canvas.toDataURL('image/png')]); while (i < times.length && p.t >= times[i]) i++; } if (i >= times.length || !v.vfx.playing.includes(p)) { s.onAfterRenderObservable.remove(o); done(); } }); });
    const l = v.sunLight, h = v.hemi; return { out, post: s.imageProcessingConfiguration.applyByPostProcess, sun: l && [l.intensity, l.diffuse.asArray()], sky: h && [h.intensity, h.diffuse.asArray()], reduce: document.documentElement.dataset.reduceFlashing ?? null };
  }, { at: spot.at, times: TIMES });
  got.out.forEach(([t, url], i) => writeFileSync(`${OUT}/${level}-${i}.png`, Buffer.from(url.split(',')[1], 'base64')));
  report[level] = { times: got.out.map(([t]) => Math.round(t * 100) / 100), post: got.post, sun: got.sun, sky: got.sky, none: got.none, errors }; say(level, JSON.stringify(report[level])); await ctx.close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify({ spot, report }, null, 1)); await b.close();
