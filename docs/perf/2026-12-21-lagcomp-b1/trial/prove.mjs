// The drill (drill.js) with a scripted shooter, on the two builds: its counts against the report's. The page's time is
// stepped a frame at a time (e2e/frameClock.mjs), as the report's were; REAL=1 leaves the page alone: its own clock,
// worker and frame cap, for the drill's working parts rather than its numbers.
//   TODAY=http://127.0.0.1:<port> B1=http://127.0.0.1:<port> CHROMIUM=<chrome> OUT=<dir> node …/trial/prove.mjs
// Optional: BUILDS=today,b1 FPS=30,60 SHOOTERS=1,2 ROUNDS=60 SEED=1
//   EDGE=<x>: shoot only from there on, on the way into cover (its edge is at 65.32): the rounds that come after cover.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('../../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const drill = readFileSync(new URL('drill.js', import.meta.url), 'utf8');
const { OUT = '.', REAL, ROUNDS = '60' } = process.env;
const list = (v, d) => (process.env[v] ?? d).split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let seed = Number(process.env.SEED ?? 1);
for (const fps of list('FPS', '30,60').map(Number)) for (const shooter of list('SHOOTERS', '1,2').map(Number)) for (const build of list('BUILDS', 'today,b1')) {
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  const page = await context.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  let posted = null;
  await page.route('http://127.0.0.1:5200/result', (r) => { posted = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'ok' }); });
  const asked = new Set();
  page.on('request', (r) => asked.add(new URL(r.url()).pathname));
  await page.addInitScript((b) => { window.__trialBuild = b; }, { name: build, sha: 'proof' });
  if (!REAL) {
    await page.addInitScript(installFrameClock);
    await page.addInitScript(() => localStorage.setItem('tiletrigger.sim', 'main'));
  }
  await page.addInitScript(drill);
  const t0 = Date.now();
  await page.goto(`${process.env[build.toUpperCase()]}/?offline=iron_compound&gamemode=core.deathmatch&seats=2&bots=2&drill=1&shooter=${shooter}&fps=${fps}&rounds=${ROUNDS}&seed=${++seed}`);
  await page.waitForFunction(() => window.__drill?.frame?.()?.at, null, { timeout: 300000, polling: 500 });
  await page.evaluate(() => window.__cs.input.setTouchEngaged?.(true));
  if (!REAL) await page.evaluate(() => window.__frameClock.freeze());
  // The scripted hand: it turns the crosshair onto the body as drawn (somewhere in the counted rectangle or just beside
  // it), sees that frame drawn, then pulls, about four times a second, only while the runner
  // runs and is still on this side of the cab's edge on the shooter's screen (65.32).
  const step = (a) => page.evaluate(([ms, i, a]) => {
    const f = window.__drill.frame(), key = i ? '__autoInput1' : '__autoInput', input = i ? window.__couch.seats[0].seat.input : window.__cs.input;
    window[key] = { forward: 0, buttons: a.fire ? 2 : 0 };
    if (a.aim && f?.at) {
      const lead = window.__was ? f.at[0] - window.__was : 0;
      const dx = f.at[0] + lead - f.cam[0], dz = f.at[2] - f.cam[2], h = Math.hypot(dx, dz);
      const x = dx + (dz / h) * a.aim[0], z = dz - (dx / h) * a.aim[0];
      Object.assign(input, { yaw: Math.atan2(x, z), pitch: Math.atan2(f.at[1] + a.aim[1] - f.cam[1], Math.hypot(x, z)) });
    }
    if (ms) window.__frameClock.step(ms);
    const answer = { moving: !!f?.moving && f.at[0] < 65.4 && f.at[0] > a.from && (!a.from || f.at[0] > (window.__was ?? 0)), done: window.__drill.done && window.__drill.sent !== undefined, n: window.__drill.rounds.length };
    window.__was = f?.at?.[0];
    return answer;
  }, [REAL ? 0 : 1000 / fps, shooter - 1, { from: Number(process.env.EDGE ?? 0), ...a }]);
  const wait = REAL ? 6 : Math.round(fps / (process.env.EDGE ? 7 : 4));
  let r = { moving: false, done: false, n: 0 };
  for (let i = 0, since = 0; !r.done && Date.now() - t0 < 5400000; i++, since++) {
    if (since >= wait && r.moving) { r = await step({ aim: [Math.random() * 0.9 - 0.45, 0.5 + Math.random() * 1.2] }); if (REAL) await page.evaluate(() => new Promise((s) => requestAnimationFrame(s))); r = await step({ fire: true }); since = 0; if (REAL) await page.evaluate(() => new Promise((s) => requestAnimationFrame(s))); }
    r = await step({});
    if (process.env.DEBUG && i % 200 === 0) console.log(i, Math.round((Date.now() - t0) / 1000), JSON.stringify(r), JSON.stringify(await page.evaluate(async () => ({ lost: window.__drill.lost, x: window.__drill.frame().at?.[0], shots: await window.__sim.eval('() => [globalThis.__drillShots.length, globalThis.__drillShots.at(-1)?.seq ?? null]') }))), errs.join('|'));
    if (REAL) await page.evaluate(() => new Promise((s) => requestAnimationFrame(s)));
    if (i === 30) await page.screenshot({ path: `${OUT}/drill-${build}-${shooter}-${fps}.png` });
  }
  await page.screenshot({ path: `${OUT}/drill-${build}-${shooter}-${fps}-end.png` });
  // (Cut short: what there is still counts, and its `fired` says how many.)
  if (!posted) { await page.keyboard.press('Backspace'); await page.waitForTimeout(3000); }
  const { rounds, ...sum } = posted ?? { rounds: [] };
  console.log(JSON.stringify({ ...sum, took: Math.round((Date.now() - t0) / 1000), errs }));
  writeFileSync(`${OUT}/drill-${build}-${shooter}-${fps}.json`, JSON.stringify({ ...sum, rounds }));
  writeFileSync(`${OUT}/files.json`, JSON.stringify([...asked].sort()));
  await context.close();
}
await browser.close();
