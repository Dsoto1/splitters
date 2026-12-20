// SP01, stepped: the match on the page (?sim=main via storage) and the page's time stepped one frame at a time by the
// e2e frame clock (exact frame times: 60, 30, 20 Hz). The first player runs across the second's view in third person
// (tp) or first person (fp); the second keeps their aim on the first's drawn chest and fires single rounds.
// usage: node probe2.mjs <port> <tp|fp> <frameMs> [shots=8]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const WT = process.env.WT || process.cwd(); // the checkout whose e2e/ and built client are used
const require = createRequire(`${WT}/e2e/`);
const { chromium } = require('playwright');
const { installFrameClock } = await import(`${WT}/e2e/frameClock.mjs`);
const [port = '4397', mode = 'tp', frameMsArg = '16.6667', shotsArg = '8'] = process.argv.slice(2);
const FT = +frameMsArg;
const OFF = +(process.env.AIMOFF || 0);
const AIMY = +(process.env.AIMY || 1.15);
const src = readFileSync(`${WT}/e2e/run.mjs`, 'utf8');
const grab = (name) => { const s = src.indexOf(`async function ${name}(`); const e = src.indexOf('\nasync function ', s + 10); return src.slice(s, e); };
const CLIENT = `http://127.0.0.1:${port}`;
const T = (ms) => ms * 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sim = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
async function simWait(page, fn, arg, ms) { const until = Date.now() + ms; while (Date.now() < until) { if (await sim(page, fn, arg).catch(() => false)) return true; await sleep(100); } return false; }
const ride = grab('splitRide')
  .replace('gamemode=core.tdm', 'gamemode=core.deathmatch')
  .replace('width: 1280, height: 720', 'width: 480, height: 270')
  .replace('livePages.add(page);', "livePages.add(page); await page.addInitScript(installFrameClock); await page.addInitScript(() => localStorage.setItem('tiletrigger.sim', 'main'));");
const body = [ride, grab('holdBots'), grab('splitPlay'), grab('playWithoutMouse')].join('\n');
const { splitRide } = new Function('installFrameClock', 'CLIENT', 'T', 'livePages', 'sim', 'simWait', 'sleep', 'check', `${body}; return { splitRide };`)(installFrameClock, CLIENT, T, new Set(), sim, simWait, sleep, () => {});
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const out = { mode, FT };
try {
  const { page, second, look, put, errs } = await splitRide(browser, 'iron_compound', { assist: 'off' });
  out.simThread = await page.evaluate(() => localStorage.getItem('tiletrigger.sim'));
  const first = await page.evaluate(() => window.__cs.slot);
  const spot = { lane: [2, 0.2, 66], seat2: [12, 0.2, 57] }; // open level ground found by probe.mjs: 20 m clear along +x
  await sim(page, (m, me, who) => {
    m.slots[who].health = 1e6; me.health = 1e6;
    for (const c of m.combatants()) if (c.bot) { c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } }; }
    globalThis.__shots = [];
    if (!m.__wrapped) {
      m.__wrapped = true;
      const orig = m.fireBullets;
      m.fireBullets = function (shooter, def, gp, eye, aim, spread, viewTick, targets) {
        if (shooter.slot === who) {
          const t = targets.find((x) => x.slot === me.slot);
          globalThis.__shots.push({ tick: m.tick, viewTick, eye: [eye.x, eye.y, eye.z], aim: [aim.x, aim.y, aim.z], spread, judged: t ? [t.feet.x, t.feet.y, t.feet.z] : null, radius: t?.radius ?? null, now: [me.move.pos.x, me.move.pos.y, me.move.pos.z] });
        }
        return orig.apply(this, arguments);
      };
      globalThis.__ends = [];
      for (const fn of ['bulletSegment', 'flyTick']) {
        const o2 = m[fn];
        m[fn] = function (b) {
          const r = o2.apply(this, arguments);
          if (r && b.owner === who) globalThis.__ends.push({ fn, tick: m.tick, born: b.born, victim: r.victim ? r.victim.slot : null, zone: r.zone, gone: !!r.gone, at: [r.at.x, r.at.y, r.at.z] });
          return r;
        };
      }
    }
    globalThis.__hist = new Map();
    const step = m.step?.bind(m);
  }, second);
  if (mode === 'tp') { await page.keyboard.press('KeyH'); await page.waitForFunction(() => window.__cs.thirdPerson(), null, { timeout: 5000 }).catch(() => {}); }
  out.thirdPerson = await page.evaluate(() => window.__cs.thirdPerson());
  const frames = [];
  const results = [];
  for (let run = 0; run < Math.ceil(+shotsArg / 4); run++) {
    await page.evaluate(() => { window.__autoInput = { forward: 0 }; window.__autoInput1 = { forward: 0 }; });
    await page.evaluate(() => window.__frameClock.frozen || window.__frameClock.freeze());
    await page.evaluate((FT) => { for (let i = 0; i < 30; i++) window.__frameClock.step(FT); }, FT);
    await put(null, spot.lane); await put(second, spot.seat2);
    await look(0, Math.PI / 2, 0); await look(1, -0.6, 0);
    out.settled = await page.evaluate(([at, FT]) => { for (let i = 0; i < 90; i++) window.__frameClock.step(FT); const r = window.__cs.view.avatars.get(window.__cs.slot)?.root.position; const l = window.__cs.local.state.pos; return [+(Math.hypot(l.x - at[0], l.z - at[2])).toFixed(2), r ? +(Math.hypot(r.x - at[0], r.z - at[2])).toFixed(2) : null]; }, [spot.lane, FT]);
    await page.evaluate(() => { window.__autoInput = { forward: 1 }; });
    // one frame: step the clock, then (as a player would before the next frame) aim at the first player's drawn chest
    const frame = (fire) => page.evaluate(([first, FT, fire, OFF, AIMY]) => {
      const errs = window.__frameClock.step(FT);
      const cs = window.__cs;
      const av = cs.view.avatars.get(first)?.root.position;
      const cam = window.__couch.seats[0].seat.camera ?? cs.view.seats?.[1]?.camera;
      let rec = null;
      if (av && cam) {
        const e = cam.globalPosition; const dx = av.x + OFF - e.x, dy = av.y + AIMY - e.y, dz = av.z - e.z;
        Object.assign(window.__couch.seats[0].seat.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
        const p = cs.local.state.pos;
        rec = { vt: cs.viewTick(), drawn: [av.x, av.y, av.z], pred: [p.x, p.y, p.z], eye: [e.x, e.y, e.z] };
      }
      window.__autoInput1 = { forward: 0, right: 0, buttons: fire ? 2 : 0 };
      return { rec, errs: errs?.length ?? 0 };
    }, [first, FT, fire, OFF, AIMY]);
    const total = Math.round(2600 / FT); // 2.6 s of running
    const fireAt = new Set([0.9, 1.3, 1.7, 2.1].map((s) => Math.round((s * 1000) / FT)));
    for (let i = 0; i < total; i++) {
      const r = await frame(fireAt.has(i));
      if (r.rec) frames.push({ run, i, ...r.rec });
      if (i % 4 === 0) await sim(page, (m, me) => { for (const e of m.history) if (e && e.at?.get(me.slot)) { const p = e.at.get(me.slot); globalThis.__hist.set(e.tick, [p.x, p.y, p.z]); } });
    }
    await page.evaluate(() => { window.__autoInput = { forward: 0 }; window.__autoInput1 = { forward: 0, buttons: 0 }; });
  }
  out.frames = frames;
  out.shots = await sim(page, () => globalThis.__shots);
  out.hist = await sim(page, () => [...globalThis.__hist.entries()]);
  out.ends = await sim(page, () => globalThis.__ends);
  out.runner = first;
  out.hits = await sim(page, (m, me) => ({ hp: me.health, lastHitBy: me.lastHitBy }));
  out.errs = errs.slice(0, 3);
} catch (e) { out.error = String(e.stack).slice(0, 800); }
const name = `${process.env.OUT || '.'}/step-${mode}-${Math.round(1000 / FT)}hz${OFF ? `-off${OFF}` : ''}${AIMY !== 1.15 ? `-y${AIMY}` : ''}.json`;
out.off = OFF;
writeFileSync(name, JSON.stringify(out));
console.log(JSON.stringify({ mode, FT, error: out.error, sim: out.simThread, tp: out.thirdPerson, frames: out.frames?.length, shots: out.shots?.length, ends: out.ends?.map((e) => e.victim === first ? 'HIT' : e.gone ? 'gone' : 'wall').join(' ') }));
await browser.close();
