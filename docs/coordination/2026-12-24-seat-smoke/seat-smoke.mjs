// By hand, not for main: a damaged tank's light smoke from its own seat, from outside, and with two players on one screen.
//   SS_DIST, SS_OUT, SS_JOBS=day,night[,split-day] SS_TIER=medium
import { spawn } from 'node:child_process'; import { setTimeout as sleep } from 'node:timers/promises'; import { mkdirSync, readFileSync } from 'node:fs'; import { chromium } from 'playwright';
const E = process.env, PORT = '4896', C = `http://127.0.0.1:${PORT}`, MAP = E.SS_MAP ?? 'frost_basin'; mkdirSync(E.SS_OUT, { recursive: true });
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', E.SS_DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} }); for (let i = 0; i < 240 && !(await fetch(C).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
for (const job of (E.SS_JOBS ?? 'day,night').split(',')) for (const tier of (E.SS_TIER ?? 'medium').split(',')) {
  const night = /night/.test(job), split = /split/.test(job);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  await ctx.addInitScript((t) => { localStorage.setItem('tiletrigger.graphics', t); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.sim', 'main'); }, tier);
  await ctx.route(new RegExp(`/assets/${MAP}-[^/]+\\.js$`), (r) => { const m = JSON.parse(readFileSync(new URL(`../../maps/${MAP}.json`, import.meta.url), 'utf8')); m.timeOfDay = night ? 22 : 12; m.dayCycle = 0; return r.fulfill({ status: 200, contentType: 'text/javascript', body: `export default ${JSON.stringify(m)};` }); });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('page error', e.message)); const sim = (fn, a) => p.evaluate(([s, x]) => window.__sim.eval(s, x), [fn.toString(), a]);
  await p.goto(`${C}/?offline=${MAP}&gamemode=core.tdm&bots=0&test=1&sim=main&god=1${split ? '&seats=2' : ''}`);
  await p.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 600000, polling: 500 }); await sleep(8000);
  const second = split ? await p.evaluate(() => window.__couch.seats[0].slot) : null;
  const got = await sim((m, me, [second]) => { m.phaseEndTick = Infinity; const t = m.mounts.find((x) => /tank/.test(x.def.id) && x.alive); if (!t) return m.mounts.map((x) => x.def.id);
    me.move = { ...me.move, pos: { x: t.pos.x + t.def.half[0] + 1.2, y: t.pos.y + 0.3, z: t.pos.z }, velY: 0, grounded: true }; me.yaw = -Math.PI / 2; const in1 = m.enterMount(me); globalThis.__t = t;
    if (second !== null) { const c = m.slots[second]; c.move = { ...c.move, pos: { x: t.pos.x + 7, y: t.pos.y + 3, z: t.pos.z + 7 }, velY: 0, grounded: false }; globalThis.__p2 = { x: t.pos.x + 7, y: t.pos.y + 3, z: t.pos.z + 7 }; }
    setInterval(() => { t.health = t.def.health * 0.5; if (second !== null) { const c = m.slots[second]; c.health = c.maxHealth; c.move = { ...c.move, pos: { ...globalThis.__p2 }, velY: 0, grounded: true }; } }, 30); t.health = t.def.health * 0.5; return { id: t.def.id, in1, seat: me.mount?.seat ?? null, health: t.health, pos: t.pos, yaw: t.yaw, half: t.def.half }; }, [second]);
  console.log(job, tier, JSON.stringify(got)); await sleep(5000);
  await p.addStyleTag({ content: '.noticed-cue,#hud,.hud{visibility:hidden!important}' });
  if (split) await p.evaluate(() => { const o = window.__couch.seats[0].seat; o.input.yaw = Math.atan2(-7, -7); o.input.pitch = 0.05; });
  // The smoke the game would have in the air after 3 s at 60 frames a second, its own calls, the same places each time.
  const smoke = (seed) => p.evaluate((seed) => { const v = window.__cs.view, im = v.impacts; const Z = (window.__zz ??= { up: im.update.bind(im), fx: v.mountDamageFx.bind(v) }); im.update = () => {}; const m = window.__zz.m; if (!m) return 'no tank'; Z.up(5); let a = seed * 7919 + 1; const rnd = Math.random; Math.random = () => ((a = (a * 48271) % 2147483647) / 2147483647);
    for (let k = 0; k < 180; k++) { if (k % 15 === 0) { v.mountFxAt.delete(m.index); Z.fx(m, 1); } Z.up(1 / 60); } Math.random = rnd; return im.puffs.length; }, seed);
  await p.evaluate(() => { const v = window.__cs.view, fx = v.mountDamageFx.bind(v); window.__zz = { up: v.impacts.update.bind(v.impacts), fx }; v.mountDamageFx = (m) => { if (/tank/.test(m.def.id) && m.alive && m.health < 60) window.__zz.m = m; }; }); await sleep(2500);
  // From the seat: ahead and a little up, four moments.
  for (const [name, pitch, dy] of [['seat', 0.12, 0], ['seat-up', 0.45, 0], ['seat-back', 0.15, Math.PI]]) {
    await p.evaluate(([y, pi]) => { window.__cs.input.yaw = y; window.__cs.input.pitch = pi; }, [(got.yaw ?? 0) + dy, pitch]); await sleep(3500);
    for (let i = 0; i < 3; i++) { const n = await smoke(i); if (i === 0) console.log(name, 'puffs', n); await sleep(900); await p.screenshot({ path: `${E.SS_OUT}/${job}-${tier}-${name}-${i}.png`, timeout: 200000 }); }
  }
  if (!split) {
    // From outside: the camera held 9 m off, the tank as it stands.
    await p.evaluate((t) => { const v = window.__cs.view, sc = v.scene, cam = v.camera, V = cam.position.constructor; const eye = new V(t.x + 7, t.y + 2.6, t.z + 7); window.__free = sc.onBeforeRenderObservable.add(() => { cam.parent = null; cam.position.copyFrom(eye); cam.setTarget(new V(t.x, t.y + 2.4, t.z)); }); document.body.classList.add('zz'); }, got.pos); await sleep(3000);
    for (let i = 0; i < 3; i++) { console.log('outside puffs', await smoke(i)); await sleep(900); await p.screenshot({ path: `${E.SS_OUT}/${job}-${tier}-outside-${i}.png`, timeout: 200000 }); }
  }
  console.log(JSON.stringify(await p.evaluate(() => ({ puffs: window.__cs.view.impacts.puffs?.length, draws: window.__cs.view.scene.getEngine()._drawCalls?.current ?? null }))));
  await ctx.close();
}
await b.close(); console.log('SS DONE'); process.exit(0);
