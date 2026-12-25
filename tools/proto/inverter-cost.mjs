// PROTOTYPE, by hand (proto/inverter-cues): what the Gravity Inverter's own pieces add to a frame, one to six at once, in one and four views.
// The page's clock stands still at one moment (e2e/frameClock.mjs) and that frame is drawn by turns with the pieces shown and hidden:
// its time, its draws and its triangles. Between the moments the page draws at a tenth of its size, so that the machine gets on.
// IC_DIST IC_OUT IC_JOBS="quality:seats,…" [IC_TURNS=12] [IC_BUDGET=40 (seconds a moment, at least 4 turns)] [IC_LOOKS="today,today cue,today cue,circle"]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { installFrameClock } from '../../e2e/frameClock.mjs';
const E = process.env, PORT = E.IC_PORT ?? '4896', C = `http://127.0.0.1:${PORT}`, MAP = 'runway_nine', TURNS = +(E.IC_TURNS ?? 12), BUDGET = +(E.IC_BUDGET ?? 40);
if (await fetch(C).then(() => true, () => false)) { console.error('port taken'); process.exit(2); }
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', E.IC_DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(C).then((r) => r.ok, () => false)); i++) await sleep(250);
const q = (l, p) => { const x = [...l].sort((a, b) => a - b); return x[Math.floor((x.length - 1) * p)]; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const spec = JSON.parse(readFileSync(new URL('../../content/throwables.json', import.meta.url), 'utf8')).throwables.find((t) => t.kind === 'inverter').projectile;
for (const job of E.IC_JOBS.split(',')) {
  const [quality, seats] = job.split(':'), n = +seats, t0 = Date.now();
  const ctx = await browser.newContext({ viewport: n === 1 ? { width: 960, height: 540 } : { width: 1280, height: 720 } });
  try {
    await ctx.addInitScript(() => { window.__realNow = performance.now.bind(performance); });
    await ctx.addInitScript(installFrameClock);
    await ctx.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, quality);
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`  page error: ${e.message.slice(0, 200)}`));
    await page.goto(`${C}/?offline=${MAP}&gamemode=core.tdm&bots=6&test=1&sim=main&god=1${n > 1 ? `&seats=${n}` : ''}`);
    await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 }); await sleep(8000);
    await page.evaluate(([spec, X, Z]) => {
      const v = window.__cs.view, m = window.__match, sc = v.scene, V = sc.activeCamera.position.constructor; m.phaseEndTick = Infinity; window.__spec = spec;
      v.setViewmodel?.(undefined); v.setViewmodel = () => {};
      const h = v.raycastLevel({ x: X, y: 20, z: Z }, { x: 0, y: -1, z: 0 }, 40), y = h ? 20 - h.dist : 0;
      // Six bots in two rows, each on their own mark; the eyes 6.5 m off, all on the group.
      const at = [0, 1, 2, 3, 4, 5].map((i) => [X + ((i % 3) - 1) * 3.4, Z + (i < 3 ? 0 : 3.4)]), eyes = [[0, -6.5], [6.5, -1], [-6.5, -1], [0.5, 9.5]].map(([a, b]) => ({ x: X + a, y: y + 1.65, z: Z + 1.7 + b }));
      const look = { x: X, y: y + 1.4, z: Z + 1.7 }, aim = (s) => { const d = { x: look.x - s.x, y: look.y - s.y, z: look.z - s.z }; return [Math.atan2(d.x, d.z), Math.asin(d.y / Math.hypot(d.x, d.y, d.z))]; };
      const o = v.setCamera.bind(v); if (!sc.activeCameras?.length) v.setCamera = () => o(eyes[0], ...aim(eyes[0]), 0.95, 0);
      else sc.onBeforeRenderObservable.add(() => sc.activeCameras.forEach((c, i) => { const s = eyes[i % 4]; c.position.copyFromFloats(s.x, s.y, s.z); c.setTarget(new V(look.x, look.y, look.z)); }));
      const bots = m.combatants().filter((c) => c.kind === 'bot').slice(0, 6), step = m.step.bind(m);
      m.step = (...x) => { bots.forEach((c, i) => { if (!c.alive) m.spawn(c); c.invulnerable = true; if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }); const p = c.move.pos; if (window.__stand) { c.move = { pos: { x: at[i][0], y, z: at[i][1] }, velY: 0, grounded: true }; } else { p.x = at[i][0]; p.z = at[i][1]; } }); return step(...x); };
      window.__plant = (k, inMs) => { const me = m.combatants().find((c) => c.kind === 'human'); for (let i = 0; i < k; i++) m.projectiles.push({ id: m.nextProjectileId++, owner: me.slot, by: me, side: me.faction, spec: window.__spec, weapon: 'core.inverter', pos: { x: at[i][0], y: y + 0.06, z: at[i][1] }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 5400, age: 0, stuck: true, armAt: m.tick + Math.round((inMs / 1000) * 60) }); };
      window.__clear = () => { m.projectiles.length = 0; };
      const shown = () => sc.meshes.filter((x) => x.isEnabled() && x.visibility > 0.001 && (x.getTotalVertices() > 0 || x.sourceMesh));
      window.__mark = () => { window.__was = new Set(shown()); };
      // What is drawn now and wasn't at the mark, near the group: the device's own model is left out (every look has it), and so are the fighters.
      window.__pieces = () => { const skip = (x) => { for (let p = x; p; p = p.parent) if (/^(thrown_|avatar|corpse|bot|player|gun|weapon)/i.test(p.name)) return true; return false; };
        window.__list = shown().filter((x) => !window.__was.has(x) && !skip(x) && V.Distance(x.getBoundingInfo().boundingSphere.centerWorld, new V(X, y, Z + 1.7)) < 14); return window.__list.map((x) => x.name.replace(/\d+/g, '#')); };
      window.__time = (k, on) => { for (const x of window.__list) x.setEnabled(on); const gl = sc.getEngine()._gl, px = new Uint8Array(4), t = []; for (let i = 0; i < k; i++) { const s = window.__realNow(); sc.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(window.__realNow() - s); } for (const x of window.__list) x.setEnabled(true); return t; };
      // The same frame's draws and triangles, all views together.
      window.__count = (on) => { for (const x of window.__list) x.setEnabled(on); const c = sc.getEngine()._drawCalls; for (let f = 0; f < 2; f++) { c?.fetchNewFrame(); sc.render(); } c?.addCount(0, true); for (const x of window.__list) x.setEnabled(true); return { draws: c?.current ?? 0, tris: Math.round(sc.getActiveIndices() / 3) }; };
      const eng = sc.getEngine(), level = eng.getHardwareScalingLevel(); window.__small = (on) => eng.setHardwareScalingLevel(on ? level * 10 : level);
      window.__shot = () => { sc.render(); return sc.getEngine().getRenderingCanvas().toDataURL('image/png'); };
      window.__stand = true;
    }, [spec, 6, -80]);
    const small = (on) => page.evaluate((on) => window.__small(on), on);
    const step = (ms, f = 1000 / 30) => page.evaluate(([ms, f]) => { const bad = []; for (let t = 0; t < ms; t += f) bad.push(...window.__frameClock.step(f)); return bad; }, [ms, f]).then((b) => b.length && console.log('  step error', b[0]));
    await sleep(1500); await page.evaluate(() => window.__frameClock.freeze());
    for (const look of (E.IC_LOOKS ?? 'today,today cueglow,today cue,today cueglow,square').split(' ')) for (const [phase, k] of [['armed', 1], ['armed', 6], ['cue', 6], ['lift', 1], ['lift', 3], ['lift', 6]]) {
      // Lying armed for good, 0.3 s into the cue, or 0.35 s into the lift (ring and columns both drawn).
      await page.evaluate((s) => { window.__clear(); window.__inv.set(s); window.__inv.trial.still = null; window.__stand = true; }, look); await small(true); await step(2600, 50); await page.evaluate(() => window.__mark());
      if (phase === 'lift') { await page.evaluate((k) => { window.__lifts = window.__cs.view.floatLifts; window.__plant(k, 200); }, k); let i = 0; while (i++ < 60 && !(await page.evaluate(() => window.__cs.view.floatLifts - window.__lifts))) await step(33); await page.evaluate(() => (window.__stand = false)); await step(350); }
      else { await page.evaluate(([k, ms]) => { const m = window.__match, all = m.combatants; void all; window.__inv.trial.still = ms; window.__plant(k, 60000); }, [k, phase === 'cue' ? 300 : 4000]); await step(phase === 'cue' ? 600 : 2500, 50); }
      await small(false); await step(34);
      const names = await page.evaluate(() => window.__pieces()), on = [], off = [], d = [], lifted = await page.evaluate(() => window.__match.combatants().filter((c) => c.kind === 'bot' && c.move.pos.y > window.__match.combatants().find((h) => h.kind === 'human').move.pos.y + 0.3).length);
      const [shown, hidden] = await page.evaluate(() => { window.__time(2, true); window.__time(2, false); return [window.__count(true), window.__count(false)]; }), began = Date.now();
      for (let r = 0; r < TURNS && (r < 4 || Date.now() - began < BUDGET * 1000); r++) { const got = {}; for (const w of r % 2 ? [true, false] : [false, true]) got[w] = (await page.evaluate((w) => window.__time(4, w), w)).slice(1); got.true.forEach((a, i) => { on.push(a); off.push(got.false[i]); d.push(a - got.false[i]); }); }
      const count = {}; for (const x of names) count[x] = (count[x] ?? 0) + 1;
      console.log('COST', job, look, phase, k, `hidden ${q(off, 0.5).toFixed(1)} ms, shown ${q(on, 0.5).toFixed(1)} ms, ${d.length} pairs: median +${q(d, 0.5).toFixed(1)} ms (middle half ${q(d, 0.25).toFixed(1)} to ${q(d, 0.75).toFixed(1)}) = ${((100 * q(d, 0.5)) / q(off, 0.5)).toFixed(1)} %; draws ${hidden.draws} -> ${shown.draws}, triangles ${hidden.tris} -> ${shown.tris}; lifted ${lifted}; ${names.length} pieces`, JSON.stringify(count));
      if (E.IC_OUT && k === 6) writeFileSync(`${E.IC_OUT}/cost-${quality}-${n}-${look.replace(',', '-')}-${phase}.png`, Buffer.from((await page.evaluate(() => window.__shot())).split(',')[1], 'base64'));
    }
  } catch (e) { console.log(`  FAILED ${job}: ${e.message.slice(0, 500)}`); }
  await ctx.close(); console.log(`${job} ${Math.round((Date.now() - t0) / 1000)} s`);
}
await browser.close(); console.log('INVERTER COST DONE'); process.exit(0);
