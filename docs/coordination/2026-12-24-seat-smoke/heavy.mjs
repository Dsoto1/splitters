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
    globalThis.__iv = setInterval(() => { t.health = t.def.health * 0.5; if (second !== null) { const c = m.slots[second]; c.health = c.maxHealth; c.move = { ...c.move, pos: { ...globalThis.__p2 }, velY: 0, grounded: true }; } }, 30); t.health = t.def.health * 0.5; return { id: t.def.id, in1, seat: me.mount?.seat ?? null, health: t.health, pos: t.pos, yaw: t.yaw, half: t.def.half }; }, [second]);
  console.log(job, tier, JSON.stringify(got)); await sleep(5000);
  await p.addStyleTag({ content: '.noticed-cue,#hud,.hud{visibility:hidden!important}' });
  // Heavy (25 %), burning (10 %), and burning with a second burning vehicle 7 m off: is the pack's smoke drawn, or the plain black balls?
  for (const [name, share, two] of [['heavy', 0.25, 0], ['burning', 0.1, 0], ['burning-two', 0.1, 1]]) {
    const put = await sim((m, me, [share, two]) => { const t = globalThis.__t; clearInterval(globalThis.__iv); const o = m.mounts.find((x) => x !== t && x.def.vehicle && x.alive); globalThis.__iv = setInterval(() => { t.health = t.def.health * share; if (two && o) { o.health = o.def.health * share; o.pos = { x: t.pos.x + 4, y: t.pos.y + 0.5, z: t.pos.z + 5 }; } }, 50); return o?.def.id; }, [share, two]);
    await p.evaluate(([y, pi]) => { window.__cs.input.yaw = y; window.__cs.input.pitch = pi; }, [got.yaw ?? 0, 0.35]); await sleep(9000);
    const seen = await p.evaluate(() => new Promise((done) => { const v = window.__cs.view, L = v.lasting, out = { frames: 0, smoke: 0, fire: 0, black: 0, room: null, wants: [] }; const puff = v.impacts.puff.bind(v.impacts); v.impacts.puff = (at, hex, ...r) => { if (/^#2|^#1/.test(hex)) out.black++; return puff(at, hex, ...r); }; const ids = () => [...L.wants.keys()].filter((k) => /^mount/.test(k));
      const o = v.scene.onAfterRenderObservable.add(() => { out.frames++; const s = ids(); for (const k of s) if (L.drawn(k)) k.startsWith('mountSmoke') ? out.smoke++ : out.fire++; out.room = L.vfx.loopRoom + L.live.size; out.wants = s.map((k) => k + ' ' + L.drawn(k)); if (out.frames >= 25) { v.scene.onAfterRenderObservable.remove(o); v.impacts.puff = puff; done(out); } }); }));
    console.log(tier, name, put, JSON.stringify(seen)); for (let i = 0; i < 2; i++) { await p.screenshot({ path: `${E.SS_OUT}/${job}-${tier}-${name}-${i}.png`, timeout: 200000 }); await sleep(700); }
  }
  await ctx.close();
}
await b.close(); console.log('SS DONE'); process.exit(0);
