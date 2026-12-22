// LAGCOMP-ROUND diagnostic, two machines (report-only; GPT MASTER "LAGCOMP-ROUND", 2026-12-21): the same shot trace
// as trace.mjs, with the shooter on a remote client. A host page holds the match (as a player's machine does) and a
// friend joins it through a local hub, in its own browser context (the hub brokers, the two link peer to peer). It
// never runs in CI and gates nothing; run it by hand against a served build, from the repository:
//   CLIENT=http://127.0.0.1:<port> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/trace-remote.mjs
// Optional: FPS=30,60  LINK=0,50 (every snapshot reaches the friend LINK ms of page time late, a one-way wire)
// DELAY=0,120 (and one in 15 held back DELAY ms more, with those behind it)  RUNS=<n> per condition (1)
// HUB_PORT=<port> (9179). The friend shoots the host's player.
//
// Both pages run on the e2e frame clock (e2e/frameClock.mjs): once both are in, each is frozen and the script steps
// them in turn, a frame each, with a short real pause after each step for the link to carry what it sent. In real time
// two software-drawn pages managed about one frame a second and a shot judged 500 ticks behind, nothing like a player.
// Stepped, the link itself is about instant (what one page sends in a step reaches the other before its next step):
// the wire's length is LINK, laid on the snapshots in page time; the friend's inputs travel without it (a shot is
// judged at the view tick it carries, so their travel time doesn't move the judged target). The friend's page
// schedules its own shots, every 0.25 s, alternating `drawn` (the target where its view last drew it) and `led` (a
// frame ahead), in its render loop. Per shot, as in trace.mjs: total3 (drawn against judged, [x, y, z]), aimOff, how
// many ticks the shot's view tick was behind the match when the round was fired, and missBy (the match's own aim line,
// before spread, from the judged aim point); `zone` is what the round struck.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const repo = new URL('../../../', import.meta.url).pathname;
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
// (Old/new: CLIENT_HOST and CLIENT_FRIEND serve each page its own build; LAGB1_HOST=0 / LAGB1_FRIEND=0 the control stamp.)
const CLIENT_HOST = process.env.CLIENT_HOST ?? CLIENT, CLIENT_FRIEND = process.env.CLIENT_FRIEND ?? CLIENT;
const b1 = (who) => (process.env[`LAGB1_${who}`] === '0' ? '&lagb1=0' : '');
const ORDERS = ['friend'];
const FPS = (process.env.FPS ?? '30,60').split(',').map(Number);
const LINKS = (process.env.LINK ?? '0,50').split(',').map(Number);
const DELAYS = (process.env.DELAY ?? '0,120').split(',').map(Number);
const RUNS = Number(process.env.RUNS ?? 1);
const PAUSE = Number(process.env.PAUSE ?? 30);
const HUB_PORT = Number(process.env.HUB_PORT ?? 9179);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hub = spawn('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { cwd: repo, env: { ...process.env, PORT: String(HUB_PORT), HOST: '127.0.0.1' }, stdio: 'ignore', detached: true });
const stopHub = () => { try { process.kill(-hub.pid); } catch {} };
process.on('exit', stopHub);
// (Until the hub answers: it takes a while to start.)
for (let i = 0; i < 120; i++) { if (await fetch(`http://127.0.0.1:${HUB_PORT}/`).then((r) => r.ok, () => false)) break; await sleep(1000); }
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
try {
  for (const order of ORDERS) for (const fps of FPS) for (const link of LINKS) for (const delay of DELAYS) for (let n = 0; n < RUNS; n++) rows.push(...(await one(order, delay, fps, link)));
} finally {
  writeFileSync(`${OUT}/lagcomp-trace-remote.json`, JSON.stringify(rows, null, 1));
  await browser.close();
  stopHub();
}
const groups = new Map();
for (const r of rows) {
  const k = `${r.shooter} shoots · ${r.fps} fps · link ${r.link} ms · delay ${r.delay} ms · aim ${r.aim}`;
  (groups.get(k) ?? groups.set(k, []).get(k)).push(r);
}
const mean = (a) => +(a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(3);
for (const [k, g] of groups) console.log(`${k}: heads ${g.filter((r) => r.zone === 'head').length}/${g.length} · total ${mean(g.map((r) => r.total3?.[0] ?? 0))} · |total3| ${mean(g.map((r) => Math.hypot(...(r.total3 ?? [0, 0, 0]))))} · aim off ${mean(g.map((r) => r.aimOff ?? 0))} · missBy ${mean(g.map((r) => r.missBy ?? 0))} · behind ${mean(g.map((r) => r.behind ?? 0))} ticks`);

async function one(order, delay, fps, link) {
  const open = async (url, name) => {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 } });
    const page = await context.newPage();
    await page.addInitScript((name) => { localStorage.setItem('cs.name', name); localStorage.setItem('tiletrigger.sim', 'main'); }, name);
    await page.addInitScript(installFrameClock);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    return { context, page };
  };
  const peer = `hub=127.0.0.1:${HUB_PORT}`;
  const H = await open(`${CLIENT_HOST}/?offline=iron_compound&gamemode=core.deathmatch&${peer}${b1('HOST')}`, 'Host');
  const host = H.page;
  await host.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
  const sim = (fn, arg) => host.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
  let code = '';
  for (let i = 0; i < 3 && !code; i++) {
    await host.evaluate(() => document.getElementById('host-game').click());
    code = await host.waitForFunction(() => document.querySelector('#host-info .host-code b')?.textContent.match(/^[A-Z0-9]{6}$/)?.[0], null, { timeout: 60000 }).then((h) => h.jsonValue(), () => '');
  }
  if (!code) throw new Error('no join code');
  const F = await open(`${CLIENT_FRIEND}/?join=${code}&${peer}${b1('FRIEND')}`, 'Friend');
  const friend = F.page;
  await friend.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 300000 });
  for (const p of [host, friend]) await p.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged?.(true); });
  const hostSlot = await host.evaluate(() => window.__cs.slot);
  const friendSlot = await sim((m) => m.combatants().find((c) => c.kind === 'human' && c.name === 'Friend')?.slot ?? null);
  if (friendSlot === null) throw new Error('the friend never reached the host');
  const [shooter, target] = order === 'friend' ? [friendSlot, hostSlot] : [hostSlot, friendSlot];
  const [sPage, tPage] = order === 'friend' ? [friend, host] : [host, friend];
  // The bots parked out of the way and held still; both players kept alive; the shooter's rounds and fires recorded.
  await sim((m, me, [shooter, target]) => {
    for (const c of m.combatants()) {
      if (c.slot === shooter || c.slot === target) { setInterval(() => (c.health = 1e6), 50); continue; }
      if (!c.bot) continue;
      c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } };
      if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; }
    }
    globalThis.__fires = [];
    globalThis.__rounds = [];
    globalThis.__hist = {};
    const fire = m.fire;
    m.fire = function (c, def, viewTick) {
      if (c.slot === shooter) {
        const eye = this.eyeOf(c);
        const aim = this.aimOf(c, c.thirdPerson ? this.targetsFor(c, viewTick, true) : undefined);
        globalThis.__fires.push({ tick: this.tick, viewTick, eye: [eye.x, eye.y, eye.z], aim: [aim.x, aim.y, aim.z] });
        for (const e of this.history) { const p = e?.at?.get(target); if (p) globalThis.__hist[e.tick] = [p.x, p.y, p.z]; }
      }
      return fire.apply(this, arguments);
    };
    for (const fn of ['bulletSegment', 'flyTick']) {
      const inner = m[fn];
      m[fn] = function (b) { const r = inner.apply(this, arguments); if (r && b.owner === shooter) globalThis.__rounds.push({ born: b.born, victim: r.victim ? r.victim.slot : null, zone: r.zone }); return r; };
    }
  }, [shooter, target]);
  // The wire to the shooter, in page time: every snapshot LINK ms late, and one in 15 DELAY ms more (those behind it
  // wait their turn); released by __lagRelease before each of the shooter's frames.
  await sPage.evaluate(([link, delay]) => {
    const tr = window.__cs.transport;
    // (A joined player's transport hands each decoded snapshot to its coalescer; the host's own has the handler. Until
    // 2026-12-22 only `onMessage` was set, which a joined player's lacks: LINK and DELAY did nothing online.)
    const [at0, key] = typeof tr.onMessage === 'function' ? [tr, 'onMessage'] : [tr.snapshots, 'push'];
    if (typeof at0?.[key] !== 'function') throw new Error('no way to hold this transport\'s snapshots back');
    const inner = at0[key].bind(at0);
    const q = [];
    let n = 0;
    at0[key] = (m) => {
      if (m.t !== 'snapshot') return inner(m);
      const at = performance.now() + link + (delay && ++n % 15 === 0 ? delay : 0);
      q.push({ m, at: Math.max(at, q.length ? q[q.length - 1].at : 0) });
    };
    window.__lagRelease = () => { while (q.length && q[0].at <= performance.now()) inner(q.shift().m); };
  }, [link, delay]);
  // Places, as in trace.mjs: the target runs along +x on the open lane, the shooter 9 m to the side.
  await sim((m, me, [shooter, target]) => {
    m.slots[target].move = { pos: { x: 2, y: 0.2, z: 66 }, velY: 0, grounded: false };
    m.slots[shooter].move = { pos: { x: 12, y: 0.2, z: 57 }, velY: 0, grounded: false };
  }, [shooter, target]);
  await tPage.evaluate(() => Object.assign(window.__cs.input, { yaw: Math.PI / 2, pitch: 0 }));
  await sPage.evaluate(() => Object.assign(window.__cs.input, { yaw: -0.6, pitch: 0 }));
  await sleep(2500);
  await tPage.evaluate(() => { window.__autoInput = { forward: 1, buttons: 0 }; });
  // (Both clocks frozen first: nothing below may run on real time.)
  for (const p of [host, friend]) await p.evaluate(() => window.__frameClock.freeze());
  // The shooter's page: after each drawn frame, what it showed of the target; on a shot's frame, the aim set on it and
  // the trigger pressed for one frame.
  await sPage.evaluate(([target]) => {
    const v = window.__cs.view;
    const cam = () => (v.seats?.[0]?.camera ?? v.scene.activeCamera);
    const out = (window.__shotsOut = []);
    let was = null, lastShot = performance.now() + 400, k = 0, release = false;
    const obs = v.scene.onAfterRenderObservable.add(() => {
      const now = performance.now();
      const a = v.avatars.get(target);
      const drawn = a ? a.root.getAbsolutePosition().asArray() : null;
      if (release) { window.__autoInput = { forward: 0, buttons: 0 }; release = false; }
      if (drawn && was && now - lastShot >= 250 && k < 6) {
        const aim = k % 2 ? 'led' : 'drawn';
        const at = aim === 'led' ? drawn.map((x, i) => x + (x - was[i])) : drawn;
        const c = cam().globalPosition;
        const dx = at[0] - c.x, dy = at[1] + 1.65 - c.y, dz = at[2] - c.z;
        Object.assign(window.__cs.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
        window.__autoInput = { forward: 0, buttons: 2 };
        release = true;
        out.push({ aim, shown: drawn, aimed: at, renderTick: window.__cs.viewTick() });
        lastShot = now;
        k++;
      }
      was = drawn;
      if (k >= 6 && !release) { v.scene.onAfterRenderObservable.remove(obs); window.__shotsDone = true; }
    });
  }, [target]);
  // Both clocks frozen, then stepped in turn: the host a frame (its match's ticks, its player running), a pause for
  // the link, the shooter a frame (its wire released first), a pause.
  const FT = 1000 / fps;
  const both = async (n, done) => {
    for (let i = 0; i < n; i++) {
      await host.evaluate((FT) => window.__frameClock.step(FT), FT);
      await sleep(PAUSE);
      const over = await sPage.evaluate((FT) => { window.__lagRelease(); window.__frameClock.step(FT); return !!window.__shotsDone; }, FT);
      await sleep(PAUSE);
      if (process.env.DEBUG && i % 10 === 0) console.log('step', i, 'host tick', await sim((m) => m.tick), 'friend view', await sPage.evaluate(() => [+window.__cs.viewTick().toFixed(1), window.__frameClock.frozen, Math.round(performance.now()), window.__shotsOut.length]), 'real', Date.now() % 100000);
      if (done && over) return;
    }
  };
  await both(Math.round(4000 / FT), true);
  await tPage.evaluate(() => { window.__autoInput = { forward: 0, buttons: 0 }; });
  await both(Math.round(500 / FT));
  const shots = await sPage.evaluate(() => window.__shotsOut);
  const { fires, rounds, hist } = await sim(() => ({ fires: globalThis.__fires, rounds: globalThis.__rounds, hist: globalThis.__hist }));
  const zones = new Map();
  for (const r of rounds) if (!zones.has(r.born) || r.victim === target) zones.set(r.born, r.victim === target ? ['torso', 'head', 'legs', 'arms', 'shield'][r.zone] : 'miss');
  const struck = [...zones.values()];
  const d3 = (a, b) => (a && b ? a.map((v, k) => +(v - b[k]).toFixed(3)) : null);
  const missBy = (o, dir, p) => {
    const n = Math.hypot(...dir), u = dir.map((v) => v / n), w = p.map((v, k) => v - o[k]);
    const t = w.reduce((a, v, k) => a + v * u[k], 0);
    return +Math.hypot(...w.map((v, k) => v - t * u[k])).toFixed(3);
  };
  const out = shots.map((s, k) => {
    const fire = fires[k];
    const judged = fire ? hist[fire.viewTick] : null;
    return {
      shooter: order, fps, link, delay, aim: s.aim, zone: struck[k] ?? 'none', renderTick: +s.renderTick.toFixed(2),
      viewTick: fire?.viewTick ?? null, firedAtTick: fire?.tick ?? null, behind: fire ? fire.tick - fire.viewTick : null,
      total3: d3(s.shown, judged), aimOff: judged ? +(s.aimed[0] - judged[0]).toFixed(3) : null,
      missBy: fire && judged ? missBy(fire.eye, fire.aim, [judged[0], judged[1] + 1.65, judged[2]]) : null,
      fires: fires.length,
    };
  });
  for (const r of out) console.log(JSON.stringify(r));
  await F.context.close();
  await H.context.close();
  return out;
}
