// LAGCOMP-ROUND diagnostic (report-only; GPT MASTER "LAGCOMP-ROUND", 2026-12-21): matched shot traces on a shared
// screen. It never runs in CI and gates nothing; run it by hand against a served build:
//   CLIENT=http://127.0.0.1:<port> CHROMIUM=<chrome> OUT=<dir> node docs/perf/2026-12-21-lagcomp-b1/trace.mjs
// Optional: FPS=30,60  DELAY=0,120  ORDERS=second,first  PHASE=0,11 (ms the frozen clock is stepped before the run, so
// frames fall at different points between ticks)  RUN=run,hop (the target runs, or runs and jumps every 0.6 s)
// E2E_THROTTLE=<n> (CDP CPU throttling). LAGB1=0: the control (the build's old stamp, ?lagb1=0; proto/lagcomp-b1).
//
// Per shot: what the shooter's view last displayed of the target (the frame the aim was set on), the frame the shot's
// input was read on, the view tick the input carried, where the match's history had the target at that tick, and the
// zone the round struck. The run-direction gap between the displayed target and the judged one is split into:
//   frameLag   the target's drawn movement between the displayed frame and the frame the input was read on;
//   extrap     drawn at the read frame vs the history at that frame's fractional render tick (the view drawing past it);
//   rounding   history at the fractional render tick vs at the whole tick the input carried.
// The same parts across the run (side: z, toward the shooter; up: y) are kept as frameLag3, extrap3, rounding3 and
// total3 ([x, y, z]). The shooter's side: the camera the aim was set from against the eye the match fires from (eyeOff),
// the look the match used (yaw, pitch) against the one set, and missBy: how far the match's own aim line (before spread)
// passes from the judged target's aim point; a miss with a small missBy is the spread or the hit shape, not the timing.
// Shots alternate two aims: `drawn` at the last displayed frame (what a player sees), and `led` a frame ahead (what the
// compensated SP01 check does, e2e splitpose). Seat orders: the second player shooting the first, and the reverse.
// Snapshots on time, or one in 15 held back DELAY ms (and those behind it), as late packets do.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const here = new URL('../../../e2e/', import.meta.url);
const { chromium } = createRequire(here)('playwright');
const { installFrameClock } = await import(new URL('frameClock.mjs', here).href);
const { CLIENT, OUT = '.' } = process.env;
const FPS = (process.env.FPS ?? '30,60').split(',').map(Number);
const DELAYS = (process.env.DELAY ?? '0,120').split(',').map(Number);
const ORDERS = (process.env.ORDERS ?? 'second,first').split(',');
const PHASES = (process.env.PHASE ?? '0,11').split(',').map(Number);
const RUNS = (process.env.RUN ?? 'run').split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const run of RUNS) for (const shooterSeat of ORDERS) for (const fps of FPS) for (const delay of DELAYS) for (const phase of PHASES) rows.push(...(await one(shooterSeat, fps, delay, phase, run)));
writeFileSync(`${OUT}/lagcomp-trace.json`, JSON.stringify(rows, null, 1));
// The summary: per condition and aim, heads struck, and the mean of each part of the gap (metres, along the run).
const groups = new Map();
for (const r of rows) {
  const k = `${r.run} · ${r.shooter} shoots · ${r.fps} fps · delay ${r.delay} ms · phase ${r.phase} ms · aim ${r.aim}`;
  (groups.get(k) ?? groups.set(k, []).get(k)).push(r);
}
const mean = (a) => +(a.reduce((s, x) => s + x, 0) / Math.max(1, a.length)).toFixed(3);
for (const [k, g] of groups) console.log(`${k}: heads ${g.filter((r) => r.zone === 'head').length}/${g.length} · frameLag ${mean(g.map((r) => r.frameLag))} · extrap ${mean(g.map((r) => r.extrap))} · rounding ${mean(g.map((r) => r.rounding))} · total ${mean(g.map((r) => r.total))} · aim off ${mean(g.map((r) => r.aimOff))} · extrapolated frames ${g.filter((r) => r.extrapolating).length} · |total3| ${mean(g.map((r) => Math.hypot(...(r.total3 ?? [0, 0, 0]))))} · missBy ${mean(g.map((r) => r.missBy ?? 0))} · eyeOff ${mean(g.map((r) => Math.hypot(...(r.eyeOff ?? [0, 0, 0]))))}`);
await browser.close();

async function one(shooterSeat, fps, delay, phase, run) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  if (process.env.E2E_THROTTLE) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.E2E_THROTTLE });
  await page.addInitScript(() => { const pad = { id: 'e2e pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; navigator.getGamepads = () => [pad, null, null, null]; localStorage.setItem('tiletrigger.aimAssist.seat2', 'off'); localStorage.setItem('tiletrigger.sim', 'main'); });
  await page.addInitScript(installFrameClock);
  await page.goto(`${CLIENT}/?test=1&god=1&name=Tester&offline=iron_compound&gamemode=core.deathmatch&seats=2${process.env.LAGB1 === '0' ? '&lagb1=0' : ''}`);
  await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat.local?.alive, null, { timeout: 300000 });
  await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
  const sim = (fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
  const first = await page.evaluate(() => window.__cs.slot);
  const second = await page.evaluate(() => window.__couch.seats[0].slot);
  const [shooter, target] = shooterSeat === 'second' ? [second, first] : [first, second];
  const [sCam, tSeat] = shooterSeat === 'second' ? [1, 0] : [0, 1];
  await sim((m, me, [shooter, slots]) => {
    for (const c of m.combatants()) {
      if (slots.includes(c.slot)) { c.health = 1e6; continue; }
      if (!c.bot) continue;
      c.move = { ...c.move, pos: { x: -200, y: 50, z: -200 } };
      if (!c.queue.held) { c.queue.push = (...i) => Array.prototype.push.apply(c.queue, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 }))); c.queue.held = true; }
    }
    globalThis.__fires = [];
    globalThis.__rounds = [];
    const fire = m.fire;
    globalThis.__hist = {};
    const target = slots.find((s) => s !== shooter);
    // (The match keeps only the last ~20 ticks of history: copy the target's out as each round is fired.)
    m.fire = function (c, def, viewTick) {
      if (c.slot === shooter) {
        // The eye the round leaves from and the match's own aim line (no spread) at that view tick.
        const eye = this.eyeOf(c);
        const aim = this.aimOf(c, c.thirdPerson ? this.targetsFor(c, viewTick, true) : undefined);
        globalThis.__fires.push({ tick: this.tick, viewTick, rewind: this.tick - viewTick, tStance: this.slots[target].move.stance ?? 0, tFeetY: this.slots[target].move.pos.y, tGrounded: this.slots[target].move.grounded, eye: [eye.x, eye.y, eye.z], aim: [aim.x, aim.y, aim.z], yaw: c.yaw, pitch: c.pitch, kick: [c.gun.ry, c.gun.rp], third: !!c.thirdPerson });
        for (const e of this.history) { const p = e?.at?.get(target); if (p) globalThis.__hist[e.tick] = [p.x, p.y, p.z]; }
      }
      return fire.apply(this, arguments);
    };
    for (const fn of ['bulletSegment', 'flyTick']) {
      const inner = m[fn];
      m[fn] = function (b) { const r = inner.apply(this, arguments); if (r && b.owner === shooter) globalThis.__rounds.push({ born: b.born, victim: r.victim ? r.victim.slot : null, zone: r.zone }); return r; };
    }
  }, [shooter, [first, second]]);
  // Late snapshots: the page's transport hands snapshots on through a queue the script releases by the page's clock.
  await page.evaluate(([delay]) => {
    const tr = window.__cs.transport;
    const inner = tr.onMessage;
    const q = [];
    let n = 0;
    tr.onMessage = (m) => {
      if (m.t === 'snapshot' && delay > 0) {
        n++;
        if (q.length || n % 15 === 0) return void q.push({ m, at: q.length ? q[q.length - 1].at : performance.now() + delay });
      }
      inner(m);
    };
    window.__lagRelease = () => { while (q.length && q[0].at <= performance.now()) inner(q.shift().m); };
  }, [delay]);
  await page.evaluate(([sCam, target]) => {
    const v = window.__cs.view;
    window.__drawn = null;
    v.scene.onBeforeCameraRenderObservable.add((cam) => { if (v.seats.findIndex((s) => s.camera === cam) === sCam) { const a = v.avatars.get(target); if (a) window.__drawn = a.root.getAbsolutePosition().asArray(); } });
  }, [sCam, target]);
  await page.evaluate((phase) => { window.__frameClock.freeze(); if (phase) window.__frameClock.step(phase); }, phase);
  const FT = 1000 / fps;
  const frames = (s) => Math.round((s * 1000) / FT);
  const put = (who, at) => sim((m, me, [who, at]) => void (m.slots[who].move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: false }), [who, at]);
  const steps = (n) => page.evaluate(([FT, n]) => { for (let i = 0; i < n; i++) { window.__lagRelease(); window.__frameClock.step(FT); } }, [FT, n]);
  await steps(frames(0.5));
  // The target runs along +x on Iron Compound's open lane; the shooter stands 9 m to the side.
  await put(target, [2, 0.2, 66]);
  await put(shooter, [12, 0.2, 57]);
  await page.evaluate(([tSeat, sCam]) => {
    const inputOf = (i) => (i ? window.__couch.seats[0].seat.input : window.__cs.input);
    Object.assign(inputOf(tSeat), { yaw: Math.PI / 2, pitch: 0 });
    Object.assign(inputOf(sCam), { yaw: -0.6, pitch: 0 });
  }, [tSeat, sCam]);
  await steps(frames(1.5));
  await page.evaluate((tSeat) => { window[tSeat ? '__autoInput1' : '__autoInput'] = { forward: 1, buttons: 0 }; }, tSeat);
  const shots = new Map([0.6, 0.85, 1.1, 1.35, 1.6, 1.85].map((s, i) => [frames(s), i % 2 ? 'led' : 'drawn']));
  const out = [];
  let pending = null;
  for (let i = 0; i < frames(2.3); i++) {
    const f = await page.evaluate(([FT, sCam, tSeat, aim, y, hop]) => {
      window[tSeat ? '__autoInput1' : '__autoInput'] = { forward: 1, buttons: hop ? 1 : 0 };
      window.__lagRelease();
      window.__frameClock.step(FT);
      const drawn = window.__drawn && [...window.__drawn];
      const renderTick = window.__cs.viewTick();
      const key = sCam ? '__autoInput1' : '__autoInput';
      const fwd = sCam === tSeat ? 1 : 0;
      window[key] = { forward: fwd, buttons: 0 };
      if (aim && drawn && window.__wasDrawn) {
        const at = aim === 'led' ? drawn.map((v, k) => v + (v - window.__wasDrawn[k])) : drawn;
        const cam = window.__cs.view.seats[sCam].camera.globalPosition;
        const dx = at[0] - cam.x, dy = at[1] + y - cam.y, dz = at[2] - cam.z;
        Object.assign(sCam ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) });
        window[key] = { forward: fwd, buttons: 2 };
        window.__aimed = at;
        window.__aimFrom = [cam.x, cam.y, cam.z];
        window.__aimLook = [Math.atan2(dx, dz), Math.atan2(dy, Math.hypot(dx, dz))];
      }
      window.__wasDrawn = drawn;
      const aimed = window.__aimed;
      window.__aimed = null;
      const aimFrom = window.__aimFrom, aimLook = window.__aimLook;
      window.__aimFrom = window.__aimLook = null;
      return { drawn, renderTick, aimed, aimFrom, aimLook };
    }, [FT, sCam, tSeat, shots.get(i) ?? null, 1.65, run === 'hop' && i % frames(0.6) < 2]);
    if (pending) Object.assign(pending, { readDrawn: f.drawn, readRender: f.renderTick });
    pending = shots.has(i) ? { aim: shots.get(i), shownDrawn: f.drawn, shownRender: f.renderTick, aimed: f.aimed, aimFrom: f.aimFrom, aimLook: f.aimLook } : null;
    if (pending) out.push(pending);
  }
  await page.evaluate((tSeat) => { window.__autoInput = { forward: 0, buttons: 0 }; window.__autoInput1 = { forward: 0, buttons: 0 }; }, tSeat);
  await steps(frames(0.5));
  const { fires, rounds, hist } = await sim(() => ({ fires: globalThis.__fires, rounds: globalThis.__rounds, hist: globalThis.__hist }));
  const at = (t) => { const a = hist[Math.floor(t)], b = hist[Math.ceil(t)]; if (!a || !b) return null; const u = t - Math.floor(t); return a.map((v, k) => v + (b[k] - v) * u); };
  const zones = new Map();
  for (const r of rounds) if (!zones.has(r.born) || r.victim === target) zones.set(r.born, r.victim === target ? ['torso', 'head', 'legs', 'arms', 'shield'][r.zone] : 'miss');
  const struck = [...zones.values()];
  const rowsOut = out.map((s, k) => {
    const fire = fires[k];
    const judged = fire ? hist[fire.viewTick] : null;
    const atRead = s.readRender !== undefined ? at(s.readRender) : null;
    const x = (p) => (p ? +p[0].toFixed(3) : null);
    const d = (a, b) => (a === null || b === null ? null : +(a - b).toFixed(3));
    const d3 = (a, b) => (a && b ? a.map((v, k) => +(v - b[k]).toFixed(3)) : null);
    // How far the line from `o` along `dir` passes from `p` (metres).
    const missBy = (o, dir, p) => {
      const n = Math.hypot(...dir), u = dir.map((v) => v / n), w = p.map((v, k) => v - o[k]);
      const t = w.reduce((a, v, k) => a + v * u[k], 0);
      return +Math.hypot(...w.map((v, k) => v - t * u[k])).toFixed(3);
    };
    return {
      shooter: shooterSeat, fps, delay, phase, aim: s.aim, zone: struck[k] ?? 'none',
      shownX: x(s.shownDrawn), aimedX: x(s.aimed), readX: x(s.readDrawn), viewTick: fire?.viewTick ?? null, firedAtTick: fire?.tick ?? null,
      shownRender: s.shownRender, readRender: s.readRender, judgedX: x(judged),
      frameLag: d(x(s.readDrawn), x(s.shownDrawn)), extrap: d(x(s.readDrawn), x(atRead)), rounding: d(x(atRead), x(judged)), total: d(x(s.shownDrawn), x(judged)), aimOff: d(x(s.aimed), x(judged)),
      extrapolating: atRead && s.readDrawn ? Math.abs(s.readDrawn[0] - atRead[0]) > 0.01 : null,
      run,
      frameLag3: d3(s.readDrawn, s.shownDrawn), extrap3: d3(s.readDrawn, atRead), rounding3: d3(atRead, judged), total3: d3(s.shownDrawn, judged),
      eyeOff: fire && s.aimFrom ? d3(s.aimFrom, fire.eye) : null,
      lookOff: fire && s.aimLook ? [+(fire.yaw - s.aimLook[0]).toFixed(4), +(fire.pitch - s.aimLook[1]).toFixed(4)] : null,
      third: fire?.third ?? null, rewind: fire?.rewind ?? null, tStance: fire?.tStance ?? null, tFeetY: fire ? +fire.tFeetY.toFixed(3) : null, tGrounded: fire?.tGrounded ?? null, judgedY: judged ? +judged[1].toFixed(3) : null, kick: fire ? fire.kick.map((v) => +v.toFixed(4)) : null,
      missBy: fire && judged ? missBy(fire.eye, fire.aim, [judged[0], judged[1] + 1.65, judged[2]]) : null,
    };
  });
  for (const r of rowsOut) console.log(JSON.stringify(r));
  await context.close();
  return rowsOut;
}
